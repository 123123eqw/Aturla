-- ============================================
-- UPDATE FINANCIAL OVERVIEW WITH COGS (COST OF GOODS SOLD)
-- Menambahkan perhitungan harga modal (cost_price) ke net profit
-- ============================================

-- Update get_financial_overview function to include COGS calculation
CREATE OR REPLACE FUNCTION get_financial_overview(
  p_start_date DATE DEFAULT NULL,
  p_end_date DATE DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_start TIMESTAMP WITH TIME ZONE;
  v_end TIMESTAMP WITH TIME ZONE;
  v_total_revenue NUMERIC;
  v_total_cashback BIGINT;
  v_total_coin_expired BIGINT;
  v_total_affiliate_commission NUMERIC;
  v_total_cogs NUMERIC;  -- Cost of Goods Sold
  v_gross_profit NUMERIC;
  v_net_profit NUMERIC;
BEGIN
  -- Default to last 30 days
  v_start := COALESCE(p_start_date, CURRENT_DATE - INTERVAL '30 days')::TIMESTAMP WITH TIME ZONE;
  v_end := COALESCE(p_end_date, CURRENT_DATE + INTERVAL '1 day')::TIMESTAMP WITH TIME ZONE;
  
  -- Total revenue
  SELECT COALESCE(SUM(final_amount), 0) INTO v_total_revenue
  FROM orders
  WHERE status IN ('paid', 'completed')
    AND paid_at BETWEEN v_start AND v_end;
  
  -- Total cashback (coins given)
  SELECT COALESCE(SUM(amount), 0) INTO v_total_cashback
  FROM coin_transactions
  WHERE type = 'earn'
    AND created_at BETWEEN v_start AND v_end;
  
  -- Total expired coins
  SELECT COALESCE(SUM(amount), 0) INTO v_total_coin_expired
  FROM coin_transactions
  WHERE type = 'expire'
    AND created_at BETWEEN v_start AND v_end;
  
  -- Total affiliate commission
  SELECT COALESCE(SUM(amount), 0) INTO v_total_affiliate_commission
  FROM affiliate_earnings
  WHERE status IN ('approved', 'paid')
    AND created_at BETWEEN v_start AND v_end;
  
  -- Calculate COGS (Cost of Goods Sold) from variant cost_price
  SELECT COALESCE(SUM(
    COALESCE(pv.cost_price, 0) * COALESCE((item->>'quantity')::INT, 1)
  ), 0) INTO v_total_cogs
  FROM orders o
  CROSS JOIN LATERAL jsonb_array_elements(o.items) AS item
  LEFT JOIN product_variants pv ON pv.id = (item->>'variant_id')::UUID
  WHERE o.status IN ('paid', 'completed')
    AND o.paid_at BETWEEN v_start AND v_end;
  
  -- Calculate gross profit (revenue - COGS)
  v_gross_profit := v_total_revenue - v_total_cogs;
  
  -- Calculate net profit (gross profit - operational costs)
  v_net_profit := v_gross_profit - v_total_cashback - v_total_affiliate_commission;
  
  RETURN jsonb_build_object(
    'period', jsonb_build_object('start', v_start, 'end', v_end),
    'total_revenue', v_total_revenue,
    'total_cogs', v_total_cogs,
    'gross_profit', v_gross_profit,
    'total_cashback_coins', v_total_cashback,
    'total_coin_expired', v_total_coin_expired,
    'total_affiliate_commission', v_total_affiliate_commission,
    'net_profit', v_net_profit,
    'gross_margin', CASE WHEN v_total_revenue > 0 
      THEN ROUND((v_gross_profit / v_total_revenue * 100), 2)
      ELSE 0 END,
    'profit_margin', CASE WHEN v_total_revenue > 0 
      THEN ROUND((v_net_profit / v_total_revenue * 100), 2)
      ELSE 0 END
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- DONE
-- ============================================
