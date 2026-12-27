import { useClinic } from '@/lib/useClinic';

export function useSubscriptionCheck() {
  const { clinic } = useClinic();

  const isSubscriptionActive = () => {
    if (!clinic) return false;
    if (clinic.subscription_status === 'active') return true;
    if (clinic.subscription_status === 'trial') {
      return !!clinic.trial_ends_at && Date.parse(clinic.trial_ends_at) > Date.now();
    }
    return false;
  };

  const isExpired = () => {
    if (!clinic) return false;
    if (clinic.subscription_status === 'expired' || clinic.subscription_status === 'suspended') return true;
    if (clinic.subscription_status === 'trial') {
      return !clinic.trial_ends_at || Date.parse(clinic.trial_ends_at) <= Date.now();
    }
    return false;
  };

  return { isSubscriptionActive, isExpired, clinic };
}