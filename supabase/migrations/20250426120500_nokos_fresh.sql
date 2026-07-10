-- Drop existing nokos tables if any (clean start)
DROP TABLE IF EXISTS public.nokos_orders CASCADE;
DROP TABLE IF EXISTS public.nokos_catalog CASCADE;

-- Order table
CREATE TABLE public.nokos_orders (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  service             text NOT NULL,         -- e.g. 'whatsapp'
  country             text NOT NULL,         -- e.g. 'indonesia'
  operator            text NOT NULL,         -- e.g. 'any', 'telkomsel'
  phone               text,                  -- phone number from 5SIM
  upstream_id         bigint,               -- order ID from 5SIM
  status              text NOT NULL DEFAULT 'PENDING',
    -- PENDING | RECEIVED | CANCELED | TIMEOUT | FINISHED | BANNED
  otp                 text,                  -- extracted OTP code
  sms_text            text,                  -- full SMS text
  price_idr           integer NOT NULL,      -- what user paid (IDR)
  price_usd           numeric,              -- original 5SIM cost (USD)
  expires_at          timestamptz,
  created_at          timestamptz DEFAULT now(),
  updated_at          timestamptz DEFAULT now()
);

-- Catalog cache (synced from 5SIM guest prices endpoint)
CREATE TABLE public.nokos_catalog (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country      text NOT NULL,   -- 5SIM country key e.g. 'indonesia'
  product      text NOT NULL,   -- 5SIM product key e.g. 'whatsapp'
  operator     text NOT NULL,   -- 5SIM operator key e.g. 'any'
  cost_usd     numeric NOT NULL, -- raw cost from 5SIM prices API
  price_idr    integer NOT NULL, -- after markup, what user pays
  stock        integer DEFAULT 0,
  rate         numeric,          -- delivery rate % from 5SIM
  is_active    boolean DEFAULT true,
  synced_at    timestamptz DEFAULT now(),
  UNIQUE(country, product, operator)
);

-- RLS
ALTER TABLE public.nokos_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nokos_catalog ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user_own_orders" ON public.nokos_orders
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "catalog_public_read" ON public.nokos_catalog
  FOR SELECT USING (true);

-- Indexes
CREATE INDEX idx_nokos_orders_user ON public.nokos_orders(user_id);
CREATE INDEX idx_nokos_orders_status ON public.nokos_orders(status);
CREATE INDEX idx_nokos_orders_upstream ON public.nokos_orders(upstream_id);
CREATE INDEX idx_nokos_catalog_lookup ON public.nokos_catalog(country, product, operator);
CREATE INDEX idx_nokos_catalog_product ON public.nokos_catalog(product);

-- Auto updated_at
CREATE OR REPLACE FUNCTION trigger_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_nokos_orders_updated_at
  BEFORE UPDATE ON public.nokos_orders
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
