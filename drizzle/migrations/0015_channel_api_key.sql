-- Chave Bearer do webhook Guatá (Descubra MS → reservas). Só servidor + admin Guatá.
ALTER TABLE public.platform_ai_policy
  ADD COLUMN IF NOT EXISTS channel_api_key text;

COMMENT ON COLUMN public.platform_ai_policy.channel_api_key IS
  'Bearer secreto para POST /api/webhooks/reservation-notification. Preferência sobre env GUATA_CHANNEL_API_KEY.';
