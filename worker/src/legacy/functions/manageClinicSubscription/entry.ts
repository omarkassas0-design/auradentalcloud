/**
 * Super Admin-only clinic subscription lifecycle management.
 * Trial state belongs to the clinic, never to an individual user or CRA.
 */
import { requireSuperAdmin } from '../../shared/clinicAuth.ts';
import { enforceRateLimit } from '../../shared/rateLimiter.ts';

export default async function(req) {
  try {
    const { error, user, base44 } = await requireSuperAdmin(req);
    if (error) return error;
    const limited = enforceRateLimit(user.id, 'manageClinicSubscription');
    if (limited) return limited;

    const body = await req.json();
    const clinicId = typeof body.clinic_id === 'string' ? body.clinic_id.trim() : '';
    const action = body.action;
    if (!clinicId || !['start_trial', 'end_trial', 'activate'].includes(action)) {
      return Response.json({ error: 'Invalid clinic subscription request.' }, { status: 400 });
    }

    const svc = base44.asServiceRole;
    const clinic = await svc.entities.Clinic.get(clinicId);
    if (!clinic || clinic.is_deleted || clinic.deletion_status === 'soft_deleted') {
      return Response.json({ error: 'Clinic not found or deleted.' }, { status: 404 });
    }

    const now = new Date();
    let patch;
    if (action === 'start_trial') {
      if (clinic.trial_started_at) {
        return Response.json({ error: 'This clinic has already used its free trial. A trial cannot be restarted.' }, { status: 409 });
      }
      patch = {
        subscription_status: 'trial',
        trial_started_at: now.toISOString(),
        trial_ends_at: new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString(),
        trial_ended_at: null,
        subscription_started_at: null,
      };
    } else if (action === 'end_trial') {
      if (clinic.subscription_status !== 'trial') {
        return Response.json({ error: 'Only a clinic currently in trial can have its trial ended.' }, { status: 409 });
      }
      patch = {
        subscription_status: 'expired',
        trial_ended_at: now.toISOString(),
      };
    } else {
      patch = {
        subscription_status: 'active',
        subscription_started_at: now.toISOString(),
      };
    }

    const updated = await svc.entities.Clinic.update(clinicId, patch);
    const verified = await svc.entities.Clinic.get(clinicId);
    if (!verified || verified.subscription_status !== patch.subscription_status) {
      return Response.json({ error: 'Subscription update could not be verified.' }, { status: 500 });
    }
    console.log('Clinic subscription changed by Super Admin', {
      clinic_id: clinicId, action, actor_id: user.id,
    });
    return Response.json({
      success: true,
      clinic_id: clinicId,
      subscription_status: verified.subscription_status,
      trial_started_at: verified.trial_started_at || null,
      trial_ends_at: verified.trial_ends_at || null,
      trial_ended_at: verified.trial_ended_at || null,
    });
  } catch (error) {
    console.error('manageClinicSubscription failed:', error?.message || error);
    return Response.json({ error: 'Failed to update clinic subscription.' }, { status: 500 });
  }
}
