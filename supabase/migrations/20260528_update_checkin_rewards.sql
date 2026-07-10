-- ============================================
-- Update Daily Check-in Rewards (Progressive)
-- Hari 1-3: 50, Hari 4-5: 75, Hari 6: 100, Hari 7: 200 + 500 bonus
-- Total per minggu: 1.050 coin
-- Date: 2026-05-28
-- ============================================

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

  -- Calculate day in week cycle (1-7)
  v_day_in_week := ((v_streak - 1) % 7) + 1;

  -- Progressive rewards based on day in week
  v_coins := CASE v_day_in_week
    WHEN 1 THEN 50
    WHEN 2 THEN 50
    WHEN 3 THEN 50
    WHEN 4 THEN 75
    WHEN 5 THEN 75
    WHEN 6 THEN 100
    WHEN 7 THEN 200
    ELSE 50
  END;

  -- Bonus for milestones
  v_bonus := CASE
    WHEN v_day_in_week = 7 THEN 'streak_7'
    WHEN v_streak = 30 THEN 'streak_30'
    WHEN v_streak = 100 THEN 'streak_100'
    ELSE NULL
  END;

  -- Add bonus coins for milestones
  IF v_bonus = 'streak_7' THEN v_coins := v_coins + 500;
  ELSIF v_bonus = 'streak_30' THEN v_coins := v_coins + 2000;
  ELSIF v_bonus = 'streak_100' THEN v_coins := v_coins + 10000;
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
