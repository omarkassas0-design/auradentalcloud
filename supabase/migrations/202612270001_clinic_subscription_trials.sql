-- Clinic-level 14-day free trial lifecycle.
-- Existing clinics remain active; only clinics created after this migration
-- receive a trial automatically through the INSERT trigger.
ALTER TABLE public.clinics
  ADD COLUMN IF NOT EXISTS subscription_status text NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS trial_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS trial_ends_at timestamptz,
  ADD COLUMN IF NOT EXISTS trial_ended_at timestamptz,
  ADD COLUMN IF NOT EXISTS subscription_started_at timestamptz;

UPDATE public.clinics
SET subscription_status = 'active'
WHERE subscription_status IS NULL OR subscription_status NOT IN ('active','trial','expired');

ALTER TABLE public.clinics
  DROP CONSTRAINT IF EXISTS clinics_subscription_status_check;
ALTER TABLE public.clinics
  ADD CONSTRAINT clinics_subscription_status_check
  CHECK (subscription_status IN ('active','trial','expired'));

CREATE OR REPLACE FUNCTION public.initialize_clinic_free_trial()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  NEW.subscription_status := 'trial';
  NEW.trial_started_at := COALESCE(NEW.trial_started_at, now());
  NEW.trial_ends_at := COALESCE(NEW.trial_ends_at, NEW.trial_started_at + interval '14 days');
  NEW.trial_ended_at := NULL;
  NEW.subscription_started_at := NULL;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.initialize_clinic_free_trial() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS clinics_initialize_free_trial ON public.clinics;
CREATE TRIGGER clinics_initialize_free_trial
BEFORE INSERT ON public.clinics
FOR EACH ROW
EXECUTE FUNCTION public.initialize_clinic_free_trial();

CREATE INDEX IF NOT EXISTS clinics_subscription_status_trial_ends_idx
ON public.clinics (subscription_status, trial_ends_at);
