-- Guatá Shield: opt-in por agência + status de validação (sem ler conversas).
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS shield_enabled_at timestamptz;

COMMENT ON COLUMN public.organizations.shield_enabled_at IS
  'Quando preenchido, a agência participa da lista colaborativa Guatá Shield.';

ALTER TABLE public.fraud_flags
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pendente',
  ADD COLUMN IF NOT EXISTS validated_by uuid,
  ADD COLUMN IF NOT EXISTS validated_at timestamptz,
  ADD COLUMN IF NOT EXISTS admin_notes text;

COMMENT ON COLUMN public.fraud_flags.status IS
  'pendente | validado_guata | rejeitado — rejeitado não entra em match.';

CREATE INDEX IF NOT EXISTS fraud_flags_status_idx
  ON public.fraud_flags (status, created_at DESC)
  WHERE revoked_at IS NULL;
