-- One-time activation links are issued only after an address is checked against
-- an official roster. Raw tokens are never stored in the database.
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS email_verified boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.account_activation_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS account_activation_tokens_user_id_idx
  ON public.account_activation_tokens(user_id, expires_at DESC);

ALTER TABLE public.account_activation_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.account_activation_tokens FROM anon, authenticated;
