ALTER TABLE public.instagram_settings
  ADD COLUMN IF NOT EXISTS trigger_mode text NOT NULL DEFAULT 'keywords',
  ADD COLUMN IF NOT EXISTS public_reply_mode text NOT NULL DEFAULT 'fixed',
  ADD COLUMN IF NOT EXISTS dm_mode text NOT NULL DEFAULT 'ai',
  ADD COLUMN IF NOT EXISTS dm_template text;