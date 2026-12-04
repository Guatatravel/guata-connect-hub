CREATE TABLE public.fraud_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  session_id uuid REFERENCES public.sessions(id) ON DELETE SET NULL,
  phone_hash text,
  cpf_hash text,
  card_hash text,
  card_masked text,
  document_hash text,
  reason text NOT NULL,
  notes text,
  evidence jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
GRANT ALL ON public.fraud_flags TO service_role;
ALTER TABLE public.fraud_flags ENABLE ROW LEVEL SECURITY;
CREATE INDEX fraud_flags_phone_idx ON public.fraud_flags (phone_hash) WHERE revoked_at IS NULL;
CREATE INDEX fraud_flags_cpf_idx ON public.fraud_flags (cpf_hash) WHERE revoked_at IS NULL;
CREATE INDEX fraud_flags_card_idx ON public.fraud_flags (card_hash) WHERE revoked_at IS NULL;
CREATE INDEX fraud_flags_doc_idx ON public.fraud_flags (document_hash) WHERE revoked_at IS NULL;
CREATE INDEX fraud_flags_org_idx ON public.fraud_flags (organization_id, created_at DESC);
CREATE INDEX fraud_flags_session_idx ON public.fraud_flags (session_id);