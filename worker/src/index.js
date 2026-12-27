import { bindEnvironment } from './compat/environment.js';
import { createClientFromRequest, uploadForAuthenticatedUser } from './compat/platform-sdk.js';
import { handlers } from './handler-map.js';
import { resolveRole, getActiveClinicRole } from './legacy/shared/clinicRoleAssignment.ts';

function jsonError(message, status = 500) {
  return Response.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function enforceClinicSubscription(request) {
  const base44 = createClientFromRequest(request);
  const user = await base44.auth.me();
  if (!user?.id) return null;

  const svc = base44.asServiceRole;
  const role = await resolveRole(svc, user);
  if (!role || role === 'super_admin') return null;

  const assignment = await getActiveClinicRole(svc, user.id);
  if (!assignment?.clinic_id) {
    return jsonError('No active clinic assignment.', 403);
  }

  const clinic = await svc.entities.Clinic.get(assignment.clinic_id);
  if (!clinic || clinic.is_deleted || clinic.deletion_status === 'soft_deleted') {
    return jsonError('Clinic is unavailable.', 403);
  }

  const status = clinic.subscription_status || 'active';
  const trialEnded = status === 'trial' &&
    (!clinic.trial_ends_at || Date.parse(clinic.trial_ends_at) <= Date.now());
  if (status === 'expired' || trialEnded || !['active', 'trial'].includes(status)) {
    return Response.json({
      error: 'Clinic access is unavailable because its free trial has ended or its subscription is inactive.',
      code: 'clinic_subscription_inactive',
    }, { status: 403, headers: { 'Cache-Control': 'no-store' } });
  }
  return null;
}

async function dispatchFunction(request, env) {
  const url = new URL(request.url);
  const name = decodeURIComponent(url.pathname.slice('/api/functions/'.length));
  const handler = handlers[name];
  if (!handler) return jsonError('Function not found.', 404);
  bindEnvironment(request, env);
  try {
    const auth = await createClientFromRequest(request).auth.me();
    if (auth?.mfa_required) {
      return Response.json({ error: 'Complete multi-factor authentication before continuing.', code: 'mfa_required' }, { status: 403, headers: { 'Cache-Control': 'no-store' } });
    }
    // Central entitlement gate protects every authenticated clinic API,
    // including handlers that do not call getAuthenticatedClinicUser().
    // Keep role resolution available so the frontend can show the expired-trial screen.
    if (name !== 'getCurrentUserRole') {
      const subscriptionError = await enforceClinicSubscription(request);
      if (subscriptionError) return subscriptionError;
    }
    const response = await handler(request);
    if (!(response instanceof Response)) return jsonError('Backend function returned an invalid response.');
    return response;
  } catch (error) {
    console.error(`Worker function ${name} failed:`, error?.stack || error?.message || error);
    return jsonError(error?.message || 'Internal server error.', 500);
  }
}

async function dispatchUpload(request, env) {
  bindEnvironment(request, env);
  let form;
  try {
    form = await request.formData();
  } catch {
    return jsonError('A multipart file upload is required.', 400);
  }
  const file = form.get('file');
  const kind = String(form.get('kind') || 'patient-file');
  const clinicId = form.get('clinic_id') ? String(form.get('clinic_id')) : undefined;
  const patientId = form.get('patient_id') ? String(form.get('patient_id')) : undefined;
  return uploadForAuthenticatedUser(request, { file, kind, clinicId, patientId });
}

async function invokeScheduledFunction(name, payload, env) {
  const request = new Request(`https://internal.invalid/api/functions/${name}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Worker-Schedule-Secret': env.BACKUP_WORKFLOW_SECRET ? `Bearer ${env.BACKUP_WORKFLOW_SECRET}` : '',
    },
    body: JSON.stringify(payload || {}),
  });
  return dispatchFunction(request, env);
}

async function processExpiredDeletions(env) {
  if (!env.BACKUP_WORKFLOW_SECRET) {
    console.error('Deletion countdowns are not configured; BACKUP_WORKFLOW_SECRET is missing.');
    return;
  }
  const request = new Request('https://internal.invalid/api/functions/scheduled-deletion-scan', { method: 'POST' });
  bindEnvironment(request, env);
  const service = createClientFromRequest(request).asServiceRole;
  const now = Date.now();
  for (const [entity, functionName] of [
    ['PendingClinicDeletion', 'executeClinicDeletion'],
    ['PendingPermanentDeletion', 'executePermanentDeletion'],
  ]) {
    const due = await service.entities[entity].filter({ status: 'pending' }, 'expires_at', 1000);
    for (const record of due) {
      if (!record.expires_at || Date.parse(record.expires_at) > now) continue;
      try {
        const response = await invokeScheduledFunction(functionName, { pending_deletion_id: record.id }, env);
        if (!response.ok) console.error(`${functionName} returned ${response.status} for ${record.id}.`);
      } catch (error) {
        console.error(`${functionName} failed for ${record.id}:`, error?.message || error);
      }
    }
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204 });
    if (url.pathname === '/api/storage/upload' && request.method === 'POST') return dispatchUpload(request, env);
    if (url.pathname.startsWith('/api/functions/') && request.method === 'POST') return dispatchFunction(request, env);
    if (url.pathname.startsWith('/api/')) return jsonError('Not found.', 404);
    return env.ASSETS.fetch(request);
  },

  async scheduled(controller, env, ctx) {
    const cron = controller.cron;
    const jobs = {
      '*/30 22,23,0,1,2 * * *': 'runAutomaticBackups',
      '0 * * * *': 'generateNotifications',
      '0 0 * * *': 'purgeRecycleBin',
      '0 5 * * *': 'sendScheduledReports',
    };
    if (cron === '* * * * *') {
      ctx.waitUntil(processExpiredDeletions(env));
      return;
    }
    const functionName = jobs[cron];
    if (!functionName) return;
    ctx.waitUntil(invokeScheduledFunction(functionName, {}, env).then(async (response) => {
      if (!response.ok) console.error(`Scheduled ${functionName} returned ${response.status}: ${await response.text()}`);
    }).catch((error) => console.error(`Scheduled ${functionName} failed:`, error?.message || error)));
  },
};
