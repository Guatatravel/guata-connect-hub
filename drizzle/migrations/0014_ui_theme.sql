-- Tema do menu: padrão Guatá (platform) + override por agência (NULL = herda o ideal).
ALTER TABLE public.platform_ai_policy
  ADD COLUMN IF NOT EXISTS sidebar_preset text NOT NULL DEFAULT 'black';

COMMENT ON COLUMN public.platform_ai_policy.sidebar_preset IS
  'Preset ideal do menu para todas as agências sem override (black|blue|teal|green|indigo).';

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS sidebar_preset text;

COMMENT ON COLUMN public.organizations.sidebar_preset IS
  'Override do menu da agência. NULL = usar o padrão Guatá.';
