-- =============================================
-- Warranty Management System - April 27, 2026
-- =============================================

-- =============================================
-- 1. Add duration_days to products
-- =============================================
ALTER TABLE products 
ADD COLUMN IF NOT EXISTS duration_days INTEGER DEFAULT 30;

-- Update existing products with default durations based on category name
UPDATE products SET duration_days = 30 WHERE duration_days IS NULL AND (
  category ILIKE '%streaming%' OR category ILIKE '%netflix%' OR category ILIKE '%spotify%'
);
UPDATE products SET duration_days = 60 WHERE duration_days IS NULL AND (
  category ILIKE '%premium%' OR category ILIKE '%family%'
);
UPDATE products SET duration_days = 30 WHERE duration_days IS NULL;

-- =============================================
-- 2. Create warranties table
-- =============================================
CREATE TABLE IF NOT EXISTS warranties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id),
  
  -- Customer Info (denormalized for quick access)
  customer_name TEXT NOT NULL,
  whatsapp_number TEXT NOT NULL,
  
  -- Purchase Details
  purchase_date TIMESTAMPTZ DEFAULT NOW(),
  duration_days INTEGER NOT NULL DEFAULT 30,
  warranty_expiry_date TIMESTAMPTZ NOT NULL,
  
  -- Warranty Tracking
  warranty_claims_count INTEGER DEFAULT 0,
  max_warranty_claims INTEGER DEFAULT 2,
  
  -- Account Change Tracking
  account_changes_count INTEGER DEFAULT 0,
  max_account_changes INTEGER DEFAULT 1,
  
  -- Status: active, expired, claimed
  status TEXT CHECK (status IN ('active', 'expired', 'claimed')) DEFAULT 'active',
  
  -- Notes/History (JSONB for flexibility)
  claim_history JSONB DEFAULT '[]'::jsonb,
  account_change_history JSONB DEFAULT '[]'::jsonb,
  notes TEXT,
  
  -- Timestamps
  last_claimed_at TIMESTAMPTZ,
  last_account_change_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_warranties_user_id ON warranties(user_id);
CREATE INDEX IF NOT EXISTS idx_warranties_order_id ON warranties(order_id);
CREATE INDEX IF NOT EXISTS idx_warranties_status ON warranties(status);
CREATE INDEX IF NOT EXISTS idx_warranties_expiry ON warranties(warranty_expiry_date);
CREATE INDEX IF NOT EXISTS idx_warranties_whatsapp ON warranties(whatsapp_number);

-- Enable RLS
ALTER TABLE warranties ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view own warranties" ON warranties
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Admin can manage all warranties" ON warranties
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE warranties;

-- =============================================
-- 3. Function to auto-create warranty on payment
-- =============================================
CREATE OR REPLACE FUNCTION create_warranty_on_payment()
RETURNS TRIGGER AS $$
DECLARE
  v_product_id UUID;
  v_product_name TEXT;
  v_duration_days INTEGER;
  v_customer_name TEXT;
  v_whatsapp TEXT;
BEGIN
  -- Only create warranty when status changes to 'paid' or 'completed'
  IF (NEW.status = 'paid' OR NEW.status = 'completed') AND 
     (OLD.status IS NULL OR OLD.status NOT IN ('paid', 'completed')) THEN
    
    -- Extract data from order metadata
    v_product_id := (NEW.metadata->>'product_id')::UUID;
    v_customer_name := COALESCE(NEW.metadata->>'customer_name', NEW.customer_name, 'Customer');
    v_whatsapp := COALESCE(NEW.metadata->>'whatsapp', NEW.whatsapp_number, '');
    
    -- Get product duration
    IF v_product_id IS NOT NULL THEN
      SELECT duration_days INTO v_duration_days 
      FROM products WHERE id = v_product_id;
    END IF;
    
    -- Default to 30 days if not found
    v_duration_days := COALESCE(v_duration_days, 30);
    
    -- Create warranty record
    INSERT INTO warranties (
      order_id, user_id, product_id,
      customer_name, whatsapp_number,
      purchase_date, duration_days, warranty_expiry_date,
      status
    ) VALUES (
      NEW.id, NEW.user_id, v_product_id,
      v_customer_name, v_whatsapp,
      NEW.created_at, v_duration_days, 
      NEW.created_at + INTERVAL '1 day' * v_duration_days,
      'active'
    );
    
    -- Create notification for user
    INSERT INTO notifications (user_id, type, title, body, link, metadata)
    VALUES (
      NEW.user_id,
      'WARRANTY_CREATED',
      'Garansi Aktif',
      format('Garansi untuk pesanan %s telah aktif selama %s hari', NEW.invoice_code, v_duration_days),
      '/dashboard/warranties',
      jsonb_build_object(
        'warranty_id', (SELECT id FROM warranties WHERE order_id = NEW.id),
        'order_id', NEW.id,
        'duration_days', v_duration_days
      )
    );
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop existing trigger if exists
DROP TRIGGER IF EXISTS tr_create_warranty_on_payment ON orders;

-- Create trigger
CREATE TRIGGER tr_create_warranty_on_payment
  AFTER UPDATE OF status ON orders
  FOR EACH ROW
  EXECUTE FUNCTION create_warranty_on_payment();

-- =============================================
-- 4. Function to update warranty status (expired check)
-- =============================================
CREATE OR REPLACE FUNCTION update_expired_warranties()
RETURNS INTEGER AS $$
DECLARE
  v_count INTEGER;
BEGIN
  UPDATE warranties
  SET status = 'expired',
      updated_at = NOW()
  WHERE status = 'active'
    AND warranty_expiry_date < NOW();
    
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- 5. Function to claim warranty
-- =============================================
CREATE OR REPLACE FUNCTION claim_warranty(
  p_warranty_id UUID,
  p_reason TEXT DEFAULT 'Garansi claim'
)
RETURNS JSONB AS $$
DECLARE
  v_warranty RECORD;
  v_new_count INTEGER;
BEGIN
  -- Get warranty
  SELECT * INTO v_warranty FROM warranties WHERE id = p_warranty_id;
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Warranty not found');
  END IF;
  
  -- Check if expired
  IF v_warranty.status = 'expired' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Warranty has expired');
  END IF;
  
  -- Check max claims
  IF v_warranty.warranty_claims_count >= v_warranty.max_warranty_claims THEN
    RETURN jsonb_build_object('success', false, 'error', 'Maximum warranty claims reached');
  END IF;
  
  -- Update warranty
  v_new_count := v_warranty.warranty_claims_count + 1;
  
  UPDATE warranties SET
    warranty_claims_count = v_new_count,
    last_claimed_at = NOW(),
    claim_history = claim_history || jsonb_build_object(
      'claimed_at', NOW(),
      'reason', p_reason,
      'claim_number', v_new_count
    ),
    status = CASE WHEN v_new_count >= max_warranty_claims THEN 'claimed' ELSE status END,
    updated_at = NOW()
  WHERE id = p_warranty_id;
  
  RETURN jsonb_build_object(
    'success', true,
    'claims_count', v_new_count,
    'remaining_claims', v_warranty.max_warranty_claims - v_new_count
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- 6. Function to change account
-- =============================================
CREATE OR REPLACE FUNCTION change_warranty_account(
  p_warranty_id UUID,
  p_new_account TEXT
)
RETURNS JSONB AS $$
DECLARE
  v_warranty RECORD;
  v_new_count INTEGER;
BEGIN
  -- Get warranty
  SELECT * INTO v_warranty FROM warranties WHERE id = p_warranty_id;
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Warranty not found');
  END IF;
  
  -- Check if expired
  IF v_warranty.status = 'expired' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Warranty has expired');
  END IF;
  
  -- Check max changes
  IF v_warranty.account_changes_count >= v_warranty.max_account_changes THEN
    RETURN jsonb_build_object('success', false, 'error', 'Maximum account changes reached');
  END IF;
  
  -- Update warranty
  v_new_count := v_warranty.account_changes_count + 1;
  
  UPDATE warranties SET
    account_changes_count = v_new_count,
    last_account_change_at = NOW(),
    account_change_history = account_change_history || jsonb_build_object(
      'changed_at', NOW(),
      'new_account', p_new_account,
      'change_number', v_new_count
    ),
    updated_at = NOW()
  WHERE id = p_warranty_id;
  
  RETURN jsonb_build_object(
    'success', true,
    'changes_count', v_new_count,
    'remaining_changes', v_warranty.max_account_changes - v_new_count
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- 7. RPC function for admin to get all warranties
-- =============================================
CREATE OR REPLACE FUNCTION get_all_warranties(
  p_status TEXT DEFAULT NULL,
  p_search TEXT DEFAULT NULL,
  p_limit INTEGER DEFAULT 50,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  order_id UUID,
  user_id UUID,
  product_id UUID,
  customer_name TEXT,
  whatsapp_number TEXT,
  purchase_date TIMESTAMPTZ,
  duration_days INTEGER,
  warranty_expiry_date TIMESTAMPTZ,
  warranty_claims_count INTEGER,
  max_warranty_claims INTEGER,
  account_changes_count INTEGER,
  max_account_changes INTEGER,
  status TEXT,
  claim_history JSONB,
  account_change_history JSONB,
  notes TEXT,
  product_name TEXT,
  days_remaining INTEGER
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    w.id,
    w.order_id,
    w.user_id,
    w.product_id,
    w.customer_name,
    w.whatsapp_number,
    w.purchase_date,
    w.duration_days,
    w.warranty_expiry_date,
    w.warranty_claims_count,
    w.max_warranty_claims,
    w.account_changes_count,
    w.max_account_changes,
    w.status,
    w.claim_history,
    w.account_change_history,
    w.notes,
    p.name as product_name,
    GREATEST(0, (w.warranty_expiry_date - NOW())::INTEGER) as days_remaining
  FROM warranties w
  LEFT JOIN products p ON w.product_id = p.id
  WHERE 
    (p_status IS NULL OR w.status = p_status)
    AND (
      p_search IS NULL OR 
      w.customer_name ILIKE '%' || p_search || '%' OR
      w.whatsapp_number ILIKE '%' || p_search || '%' OR
      p.name ILIKE '%' || p_search || '%'
    )
  ORDER BY w.created_at DESC
  LIMIT p_limit OFFSET p_offset;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- 8. Stats function for dashboard
-- =============================================
CREATE OR REPLACE FUNCTION get_warranty_stats()
RETURNS JSONB AS $$
DECLARE
  v_active INTEGER;
  v_expired INTEGER;
  v_claimed INTEGER;
  v_total_claims INTEGER;
  v_total_changes INTEGER;
BEGIN
  SELECT COUNT(*) INTO v_active FROM warranties WHERE status = 'active';
  SELECT COUNT(*) INTO v_expired FROM warranties WHERE status = 'expired';
  SELECT COUNT(*) INTO v_claimed FROM warranties WHERE status = 'claimed';
  SELECT COALESCE(SUM(warranty_claims_count), 0) INTO v_total_claims FROM warranties;
  SELECT COALESCE(SUM(account_changes_count), 0) INTO v_total_changes FROM warranties;
  
  RETURN jsonb_build_object(
    'active', v_active,
    'expired', v_expired,
    'claimed', v_claimed,
    'total_claims', v_total_claims,
    'total_account_changes', v_total_changes,
    'total', v_active + v_expired + v_claimed
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
