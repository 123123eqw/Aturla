-- ============================================
-- ZUXOP NEW FEATURES: Daily Check-in, Loyalty Tiers, Bundle Deals, Gift Cards
-- Date: 2026-05-13
-- ============================================

-- ============================================
-- 1. DAILY CHECK-IN TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.daily_checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  checkin_date DATE NOT NULL DEFAULT CURRENT_DATE,
  streak_count INTEGER NOT NULL DEFAULT 1,
  coins_earned INTEGER NOT NULL DEFAULT 5,
  bonus_type TEXT, -- 'streak_5', 'streak_7', 'streak_30'
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, checkin_date)
);

CREATE INDEX idx_daily_checkins_user ON public.daily_checkins(user_id);
CREATE INDEX idx_daily_checkins_date ON public.daily_checkins(checkin_date);
CREATE INDEX idx_daily_checkins_user_date ON public.daily_checkins(user_id, checkin_date DESC);

-- ============================================
-- 2. LOYALTY TIERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.loyalty_tiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE, -- 'bronze', 'silver', 'gold', 'platinum'
  display_name TEXT NOT NULL,
  min_coins INTEGER NOT NULL DEFAULT 0,
  cashback_percent NUMERIC(4,2) NOT NULL DEFAULT 1.00,
  benefits JSONB DEFAULT '[]',
  icon TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default tiers
INSERT INTO public.loyalty_tiers (name, display_name, min_coins, cashback_percent, benefits, icon, sort_order) VALUES
  ('bronze', 'Bronze', 0, 1.00, '["Cashback 1%", "Akses flash sale"]', '🥉', 1),
  ('silver', 'Silver', 1000, 2.00, '["Cashback 2%", "Priority support", "Early access sale"]', '🥈', 2),
  ('gold', 'Gold', 5000, 3.00, '["Cashback 3%", "Free delivery", "Exclusive deals", "Birthday bonus"]', '🥇', 3),
  ('platinum', 'Platinum', 20000, 5.00, '["Cashback 5%", "VIP support 24/7", "All Gold benefits", "Monthly bonus coins", "Reseller pricing"]', '💎', 4)
ON CONFLICT (name) DO NOTHING;

-- ============================================
-- 3. USER LOYALTY STATUS
-- ============================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS loyalty_tier TEXT DEFAULT 'bronze',
  ADD COLUMN IF NOT EXISTS total_coins_earned BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS current_streak INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_checkin_date DATE;

-- ============================================
-- 4. BUNDLE DEALS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.bundle_deals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  items JSONB NOT NULL DEFAULT '[]', -- Array of product variant IDs with names
  original_price INTEGER NOT NULL,
  bundle_price INTEGER NOT NULL,
  savings INTEGER GENERATED ALWAYS AS (original_price - bundle_price) STORED,
  discount_percent NUMERIC(4,1) GENERATED ALWAYS AS (ROUND((1 - bundle_price::NUMERIC / NULLIF(original_price, 0)) * 100, 1)) STORED,
  icon TEXT,
  color TEXT, -- gradient class
  category TEXT, -- 'entertainment', 'productivity', 'gaming', etc.
  is_active BOOLEAN DEFAULT true,
  is_popular BOOLEAN DEFAULT false,
  stock INTEGER DEFAULT -1, -- -1 = unlimited
  sold_count INTEGER DEFAULT 0,
  rating NUMERIC(2,1) DEFAULT 0,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_bundle_deals_active ON public.bundle_deals(is_active) WHERE is_active = true;
CREATE INDEX idx_bundle_deals_category ON public.bundle_deals(category);
CREATE INDEX idx_bundle_deals_slug ON public.bundle_deals(slug);

-- ============================================
-- 5. GIFT CARDS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.gift_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE, -- Redemption code
  sender_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  recipient_email TEXT NOT NULL,
  recipient_name TEXT,
  sender_name TEXT,
  message TEXT,
  theme TEXT DEFAULT 'birthday', -- 'birthday', 'thankyou', 'congrats', etc.
  amount INTEGER NOT NULL CHECK (amount >= 25000),
  balance INTEGER NOT NULL, -- Remaining balance
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'sent', 'redeemed', 'expired', 'cancelled')),
  redeemed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  redeemed_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '365 days'),
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_gift_cards_code ON public.gift_cards(code);
CREATE INDEX idx_gift_cards_sender ON public.gift_cards(sender_id);
CREATE INDEX idx_gift_cards_recipient ON public.gift_cards(recipient_email);
CREATE INDEX idx_gift_cards_status ON public.gift_cards(status);

-- ============================================
-- 6. ACHIEVEMENTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  reward_coins INTEGER DEFAULT 0,
  condition_type TEXT NOT NULL, -- 'purchase_count', 'streak', 'total_spent', 'review_count', 'referral_count'
  condition_value INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default achievements
INSERT INTO public.achievements (key, name, description, icon, reward_coins, condition_type, condition_value, sort_order) VALUES
  ('first-purchase', 'Pembeli Pertama', 'Lakukan pembelian pertama', '🛒', 50, 'purchase_count', 1, 1),
  ('streak-7', 'Streak 7 Hari', 'Check-in 7 hari berturut-turut', '🔥', 100, 'streak', 7, 2),
  ('streak-30', 'Streak 30 Hari', 'Check-in 30 hari berturut-turut', '⚡', 500, 'streak', 30, 3),
  ('big-spender', 'Big Spender', 'Total belanja Rp 1.000.000', '💰', 200, 'total_spent', 1000000, 4),
  ('reviewer', 'Reviewer', 'Tulis 5 review produk', '⭐', 100, 'review_count', 5, 5),
  ('referral-master', 'Referral Master', 'Ajak 10 teman bergabung', '👥', 300, 'referral_count', 10, 6),
  ('collector', 'Kolektor', 'Beli 20 produk berbeda', '🏅', 250, 'purchase_count', 20, 7),
  ('loyal-member', 'Member Setia', 'Bergabung selama 6 bulan', '💎', 500, 'membership_days', 180, 8)
ON CONFLICT (key) DO NOTHING;

-- ============================================
-- 7. USER ACHIEVEMENTS (Junction Table)
-- ============================================
CREATE TABLE IF NOT EXISTS public.user_achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  achievement_id UUID NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
  unlocked_at TIMESTAMPTZ DEFAULT NOW(),
  coins_claimed BOOLEAN DEFAULT false,
  UNIQUE(user_id, achievement_id)
);

CREATE INDEX idx_user_achievements_user ON public.user_achievements(user_id);

-- ============================================
-- 8. PPOB TRANSACTIONS TABLE (for E-Money, Pascabayar, Internet, TV)
-- ============================================
CREATE TABLE IF NOT EXISTS public.ppob_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('pulsa', 'paket_data', 'pln', 'pdam', 'bpjs', 'emoney', 'pascabayar', 'internet', 'tv')),
  provider TEXT NOT NULL, -- 'gopay', 'ovo', 'telkomsel-halo', 'indihome', etc.
  customer_id TEXT NOT NULL, -- Phone number or customer ID
  product_name TEXT,
  amount INTEGER NOT NULL,
  admin_fee INTEGER DEFAULT 0,
  total_amount INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'success', 'failed', 'refunded')),
  reference_id TEXT, -- External provider reference
  payment_method TEXT,
  coins_earned INTEGER DEFAULT 0,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_ppob_transactions_user ON public.ppob_transactions(user_id);
CREATE INDEX idx_ppob_transactions_type ON public.ppob_transactions(type);
CREATE INDEX idx_ppob_transactions_status ON public.ppob_transactions(status);
CREATE INDEX idx_ppob_transactions_created ON public.ppob_transactions(created_at DESC);

-- ============================================
-- 9. RLS POLICIES
-- ============================================
ALTER TABLE public.daily_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bundle_deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gift_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ppob_transactions ENABLE ROW LEVEL SECURITY;

-- Daily checkins: users can read/insert their own
CREATE POLICY "users_own_checkins" ON public.daily_checkins FOR ALL USING (auth.uid() = user_id);

-- Loyalty tiers: public read
CREATE POLICY "loyalty_tiers_public_read" ON public.loyalty_tiers FOR SELECT USING (true);

-- Bundle deals: public read active bundles
CREATE POLICY "bundle_deals_public_read" ON public.bundle_deals FOR SELECT USING (is_active = true);

-- Gift cards: sender can see their sent cards, recipient can see received
CREATE POLICY "gift_cards_sender_read" ON public.gift_cards FOR SELECT USING (auth.uid() = sender_id);
CREATE POLICY "gift_cards_redeemer_read" ON public.gift_cards FOR SELECT USING (auth.uid() = redeemed_by);

-- Achievements: public read
CREATE POLICY "achievements_public_read" ON public.achievements FOR SELECT USING (true);

-- User achievements: users can read their own
CREATE POLICY "user_achievements_own" ON public.user_achievements FOR SELECT USING (auth.uid() = user_id);

-- PPOB transactions: users can read their own
CREATE POLICY "ppob_transactions_own" ON public.ppob_transactions FOR ALL USING (auth.uid() = user_id);

-- ============================================
-- 10. FUNCTIONS
-- ============================================

-- Daily check-in function
CREATE OR REPLACE FUNCTION public.perform_daily_checkin(p_user_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_last_checkin DATE;
  v_streak INTEGER;
  v_coins INTEGER;
  v_bonus TEXT;
  v_day_in_week INTEGER;
BEGIN
  -- Get last checkin info
  SELECT last_checkin_date, current_streak INTO v_last_checkin, v_streak
  FROM public.profiles WHERE id = p_user_id;

  -- Check if already checked in today
  IF v_last_checkin = CURRENT_DATE THEN
    RETURN jsonb_build_object('success', false, 'message', 'Already checked in today');
  END IF;

  -- Calculate streak
  IF v_last_checkin = CURRENT_DATE - 1 THEN
    v_streak := COALESCE(v_streak, 0) + 1;
  ELSE
    v_streak := 1;
  END IF;

  -- Calculate coins based on day in week cycle
  v_day_in_week := ((v_streak - 1) % 7) + 1;
  v_coins := CASE v_day_in_week
    WHEN 1 THEN 5
    WHEN 2 THEN 10
    WHEN 3 THEN 15
    WHEN 4 THEN 20
    WHEN 5 THEN 30
    WHEN 6 THEN 35
    WHEN 7 THEN 50
    ELSE 5
  END;

  -- Bonus for milestones
  v_bonus := CASE
    WHEN v_streak = 7 THEN 'streak_7'
    WHEN v_streak = 30 THEN 'streak_30'
    WHEN v_streak = 100 THEN 'streak_100'
    ELSE NULL
  END;

  -- Add bonus coins for milestones
  IF v_bonus = 'streak_7' THEN v_coins := v_coins + 100;
  ELSIF v_bonus = 'streak_30' THEN v_coins := v_coins + 500;
  ELSIF v_bonus = 'streak_100' THEN v_coins := v_coins + 2000;
  END IF;

  -- Insert checkin record
  INSERT INTO public.daily_checkins (user_id, checkin_date, streak_count, coins_earned, bonus_type)
  VALUES (p_user_id, CURRENT_DATE, v_streak, v_coins, v_bonus);

  -- Update profile
  UPDATE public.profiles SET
    current_streak = v_streak,
    last_checkin_date = CURRENT_DATE,
    total_coins_earned = COALESCE(total_coins_earned, 0) + v_coins
  WHERE id = p_user_id;

  -- Add coins to user_coins balance
  UPDATE public.user_coins SET
    balance = balance + v_coins,
    total_earned = total_earned + v_coins,
    updated_at = NOW()
  WHERE user_id = p_user_id;

  -- If user_coins doesn't exist, create it
  IF NOT FOUND THEN
    INSERT INTO public.user_coins (user_id, balance, total_earned)
    VALUES (p_user_id, v_coins, v_coins)
    ON CONFLICT (user_id) DO UPDATE SET
      balance = public.user_coins.balance + v_coins,
      total_earned = public.user_coins.total_earned + v_coins;
  END IF;

  -- Record coin transaction
  INSERT INTO public.coin_transactions (user_id, type, amount, description, reference_type)
  VALUES (p_user_id, 'bonus', v_coins, 'Daily check-in day ' || v_streak, 'checkin');

  RETURN jsonb_build_object(
    'success', true,
    'streak', v_streak,
    'coins_earned', v_coins,
    'bonus', v_bonus,
    'day_in_week', v_day_in_week
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Generate gift card code
CREATE OR REPLACE FUNCTION public.generate_gift_card_code()
RETURNS TEXT AS $$
DECLARE
  v_code TEXT;
  v_exists BOOLEAN;
BEGIN
  LOOP
    v_code := 'ZGC-' || upper(substr(md5(random()::text), 1, 4)) || '-' || upper(substr(md5(random()::text), 1, 4));
    SELECT EXISTS(SELECT 1 FROM public.gift_cards WHERE code = v_code) INTO v_exists;
    EXIT WHEN NOT v_exists;
  END LOOP;
  RETURN v_code;
END;
$$ LANGUAGE plpgsql;

-- Auto-update trigger
CREATE TRIGGER set_bundle_deals_updated_at
  BEFORE UPDATE ON public.bundle_deals
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TRIGGER set_gift_cards_updated_at
  BEFORE UPDATE ON public.gift_cards
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TRIGGER set_ppob_transactions_updated_at
  BEFORE UPDATE ON public.ppob_transactions
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
