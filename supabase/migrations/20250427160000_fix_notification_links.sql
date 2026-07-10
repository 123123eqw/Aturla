-- =============================================
-- Fix Notification Links - April 27, 2026
-- =============================================
-- Problem: Notification links point to /dashboard/orders/{id} and /admin/orders/{id}
-- but the app only has /dashboard/orders and /admin/orders routes (without ID)
-- Solution: Update links to use /invoice/{invoice_code} which exists

-- =============================================
-- 1. Update notification trigger function
-- =============================================
create or replace function notify_on_order_change()
returns trigger as $$
declare
  v_admin_id uuid;
  v_invoice  text;
  v_amount   text;
begin
  v_invoice := coalesce(left(new.invoice_code, 16), new.id::text);
  v_amount  := 'Rp ' || to_char(coalesce(new.final_amount, 0), 'FM999,999,999');

  -- -- NEW ORDER --
  if tg_op = 'INSERT' then

    -- Notify buyer - FIXED LINK: use /invoice/{invoice_code}
    perform create_notification(
      new.user_id,
      'ORDER_CREATED',
      'Pesanan Dibuat',
      'Pesanan #' || v_invoice || ' berhasil dibuat sebesar ' || v_amount ||
        '. Menunggu konfirmasi pembayaran.',
      '/invoice/' || new.invoice_code,  -- FIXED: was '/dashboard/orders/' || new.id
      jsonb_build_object(
        'order_id',     new.id,
        'invoice_code', new.invoice_code,
        'amount',       new.final_amount
      )
    );

    -- Notify ALL admins - FIXED LINK: use /admin/orders (existing route)
    for v_admin_id in select get_admin_ids() loop
      perform create_notification(
        v_admin_id,
        'ADMIN_NEW_ORDER',
        'Pesanan Baru Masuk',
        'Pesanan #' || v_invoice || ' dari ' ||
          coalesce(new.customer_name, new.customer_email, 'User') ||
          ' -- ' || v_amount,
        '/admin/orders',  -- FIXED: was '/admin/orders/' || new.id
        jsonb_build_object(
          'order_id',     new.id,
          'invoice_code', new.invoice_code,
          'customer',     new.customer_name,
          'amount',       new.final_amount
        )
      );
    end loop;

  -- -- STATUS CHANGE --
  elsif tg_op = 'UPDATE' then

    -- status column changed
    if old.status is distinct from new.status then
      case new.status
        when 'paid', 'processing' then
          perform create_notification(
            new.user_id,
            'ORDER_CONFIRMED',
            'Pesanan Dikonfirmasi',
            'Pesanan #' || v_invoice ||
              ' telah dikonfirmasi dan sedang diproses.',
            '/invoice/' || new.invoice_code,  -- FIXED: was '/dashboard/orders/' || new.id
            jsonb_build_object('order_id', new.id, 'invoice_code', new.invoice_code)
          );

        when 'completed', 'delivered' then
          perform create_notification(
            new.user_id,
            'ORDER_COMPLETED',
            'Pesanan Selesai',
            'Pesanan #' || v_invoice ||
              ' telah selesai. Terima kasih sudah berbelanja!',
            '/invoice/' || new.invoice_code,  -- FIXED: was '/dashboard/orders/' || new.id
            jsonb_build_object('order_id', new.id, 'invoice_code', new.invoice_code)
          );

        when 'cancelled', 'expired' then
          perform create_notification(
            new.user_id,
            'ORDER_CANCELED',
            'Pesanan Dibatalkan',
            'Pesanan #' || v_invoice || ' telah dibatalkan.',
            '/invoice/' || new.invoice_code,  -- FIXED: was '/dashboard/orders/' || new.id
            jsonb_build_object('order_id', new.id, 'invoice_code', new.invoice_code)
          );
        else null;
      end case;
    end if;

    -- payment_status changed to paid/success
    if old.payment_status is distinct from new.payment_status
       and new.payment_status in ('paid', 'success', 'settlement', 'capture')
    then
      perform create_notification(
        new.user_id,
        'PAYMENT_CONFIRMED',
        'Pembayaran Diterima',
        'Pembayaran untuk pesanan #' || v_invoice ||
          ' sebesar ' || v_amount || ' telah diterima.',
        '/invoice/' || new.invoice_code,  -- FIXED: was '/dashboard/orders/' || new.id
        jsonb_build_object(
          'order_id',       new.id,
          'invoice_code',   new.invoice_code,
          'payment_method', new.payment_method,
          'amount',         new.final_amount
        )
      );

      -- Also notify admins of payment received - FIXED LINK
      for v_admin_id in select get_admin_ids() loop
        perform create_notification(
          v_admin_id,
          'ADMIN_PAYMENT_RECEIVED',
          'Pembayaran Masuk',
          'Pesanan #' || v_invoice || ' -- ' || v_amount ||
            ' via ' || coalesce(new.payment_method, 'unknown'),
          '/admin/orders',  -- FIXED: was '/admin/orders/' || new.id
          jsonb_build_object(
            'order_id', new.id,
            'amount',   new.final_amount
          )
        );
      end loop;
    end if;

  end if;

  return new;
end;
$$ language plpgsql security definer;

-- =============================================
-- 2. Update delivery notification trigger
-- =============================================
create or replace function notify_on_delivery()
returns trigger as $$
declare
  v_order     record;
  v_admin_id  uuid;
  v_invoice   text;
begin
  -- Get order data (has user_id)
  select o.id, o.user_id, o.invoice_code, o.customer_name
  into v_order
  from public.orders o
  where o.id = new.order_id;

  if not found or v_order.user_id is null then
    return new;
  end if;

  v_invoice := coalesce(left(v_order.invoice_code, 16), v_order.id::text);

  -- Notify USER: account delivered - FIXED LINK
  perform create_notification(
    v_order.user_id,
    'PRODUCT_DELIVERED',
    'Akun Produk Dikirim',
    'Akun untuk pesanan #' || v_invoice ||
      ' (' || coalesce(new.product_name, '') ||
      coalesce(' -- ' || new.variant_name, '') ||
      ') sudah dikirim. Cek sekarang!',
    '/invoice/' || v_order.invoice_code,  -- FIXED: was '/dashboard/orders/' || v_order.id
    jsonb_build_object(
      'order_id',      v_order.id,
      'invoice_code',  v_order.invoice_code,
      'product_name',  new.product_name,
      'variant_name',  new.variant_name,
      'delivery_id',   new.id
    )
  );

  -- Notify ADMINS: delivery logged - FIXED LINK
  for v_admin_id in select get_admin_ids() loop
    perform create_notification(
      v_admin_id,
      'ADMIN_PRODUCT_SENT',
      'Akun Terkirim',
      'Akun ' || coalesce(new.product_name, '') ||
        ' untuk pesanan #' || v_invoice ||
        ' (' || coalesce(v_order.customer_name, 'user') || ') berhasil dikirim.',
      '/admin/orders',  -- FIXED: was '/admin/orders/' || v_order.id
      jsonb_build_object(
        'order_id',    v_order.id,
        'delivery_id', new.id,
        'product',     new.product_name
      )
    );
  end loop;

  return new;
end;
$$ language plpgsql security definer;

-- =============================================
-- 3. Fix existing notification links (optional)
-- =============================================
-- Update any existing notifications that have broken links
update public.notifications
set link = '/invoice/' || substring(link from '/dashboard/orders/([a-f0-9-]+)')
where link like '/dashboard/orders/%'
  and exists (
    select 1 from public.orders o
    where o.id::text = substring(link from '/dashboard/orders/([a-f0-9-]+)')
  );

-- Update admin notification links
update public.notifications
set link = '/admin/orders'
where link like '/admin/orders/%';

-- =============================================
-- 4. Create missing RPC functions for Admin Analytics
-- =============================================

-- Financial Overview Function
DROP FUNCTION IF EXISTS get_financial_overview(date, date);

CREATE OR REPLACE FUNCTION get_financial_overview(
  p_start_date date,
  p_end_date date
)
RETURNS TABLE (
  total_revenue numeric,
  total_cogs numeric,
  gross_profit numeric,
  gross_margin numeric,
  total_cashback_coins numeric,
  total_coin_expired numeric,
  total_affiliate_commission numeric,
  net_profit numeric,
  profit_margin numeric
) AS $$
BEGIN
  RETURN QUERY
  WITH order_stats AS (
    SELECT 
      COALESCE(SUM(o.final_amount), 0) as revenue,
      COALESCE(SUM(o.coin_used), 0) as coins_used,
      COUNT(*) as order_count
    FROM public.orders o
    WHERE o.created_at::date BETWEEN p_start_date AND p_end_date
    AND o.status IN ('paid', 'processing', 'completed', 'delivered')
  ),
  coin_stats AS (
    SELECT 
      COALESCE(SUM(CASE WHEN type = 'cashback' THEN amount ELSE 0 END), 0) as cashback_given,
      COALESCE(SUM(CASE WHEN type = 'expired' THEN amount ELSE 0 END), 0) as expired
    FROM public.coin_transactions
    WHERE created_at::date BETWEEN p_start_date AND p_end_date
  ),
  affiliate_stats AS (
    SELECT COALESCE(SUM(amount), 0) as commission
    FROM public.affiliate_commissions
    WHERE created_at::date BETWEEN p_start_date AND p_end_date
    AND status = 'paid'
  )
  SELECT 
    os.revenue as total_revenue,
    (os.revenue * 0.7) as total_cogs, -- Estimated 70% COGS
    (os.revenue - (os.revenue * 0.7)) as gross_profit,
    30.0 as gross_margin, -- 30% estimated margin
    cs.cashback_given as total_cashback_coins,
    cs.expired as total_coin_expired,
    af.commission as total_affiliate_commission,
    (os.revenue - (os.revenue * 0.7) - cs.cashback_given - af.commission) as net_profit,
    CASE WHEN os.revenue > 0 
      THEN ((os.revenue - (os.revenue * 0.7) - cs.cashback_given - af.commission) / os.revenue * 100)
      ELSE 0 
    END as profit_margin
  FROM order_stats os, coin_stats cs, affiliate_stats af;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Admin Dashboard Metrics
DROP FUNCTION IF EXISTS get_admin_dashboard_metrics();

CREATE OR REPLACE FUNCTION get_admin_dashboard_metrics()
RETURNS TABLE (
  total_users bigint,
  active_30d bigint,
  repeat_customers bigint,
  total_orders bigint,
  pending_orders bigint,
  total_revenue numeric,
  today_revenue numeric,
  week_revenue numeric,
  coins_in_circulation numeric,
  coins_reserved numeric,
  pending_commission numeric
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    (SELECT COUNT(*) FROM public.profiles) as total_users,
    (SELECT COUNT(DISTINCT user_id) FROM public.orders 
     WHERE created_at > now() - interval '30 days') as active_30d,
    (SELECT COUNT(*) FROM (
      SELECT user_id FROM public.orders 
      GROUP BY user_id HAVING COUNT(*) > 1
    ) repeaters) as repeat_customers,
    (SELECT COUNT(*) FROM public.orders) as total_orders,
    (SELECT COUNT(*) FROM public.orders WHERE status = 'pending') as pending_orders,
    (SELECT COALESCE(SUM(final_amount), 0) FROM public.orders 
     WHERE status IN ('paid', 'processing', 'completed', 'delivered')) as total_revenue,
    (SELECT COALESCE(SUM(final_amount), 0) FROM public.orders 
     WHERE created_at::date = CURRENT_DATE 
     AND status IN ('paid', 'processing', 'completed', 'delivered')) as today_revenue,
    (SELECT COALESCE(SUM(final_amount), 0) FROM public.orders 
     WHERE created_at > now() - interval '7 days'
     AND status IN ('paid', 'processing', 'completed', 'delivered')) as week_revenue,
    (SELECT COALESCE(SUM(balance), 0) FROM public.profiles) as coins_in_circulation,
    (SELECT COALESCE(SUM(coin_balance), 0) FROM public.wallets) as coins_reserved,
    (SELECT COALESCE(SUM(amount), 0) FROM public.affiliate_commissions 
     WHERE status = 'pending') as pending_commission;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Revenue Chart
DROP FUNCTION IF EXISTS get_revenue_chart(integer);

CREATE OR REPLACE FUNCTION get_revenue_chart(p_days integer)
RETURNS TABLE (
  date text,
  revenue numeric,
  orders bigint
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    o.created_at::date::text as date,
    COALESCE(SUM(o.final_amount), 0) as revenue,
    COUNT(*)::bigint as orders
  FROM public.orders o
  WHERE o.created_at > now() - (p_days || ' days')::interval
    AND o.status IN ('paid', 'processing', 'completed', 'delivered')
  GROUP BY o.created_at::date
  ORDER BY date;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Top Products
DROP FUNCTION IF EXISTS get_top_products(integer, integer);

CREATE OR REPLACE FUNCTION get_top_products(
  p_limit integer,
  p_days integer
)
RETURNS TABLE (
  id text,
  name text,
  category text,
  order_count bigint,
  revenue numeric
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    oi.product_id::text as id,
    oi.product_name::text as name,
    'Product'::text as category,
    COUNT(*)::bigint as order_count,
    COALESCE(SUM(oi.price * oi.quantity), 0) as revenue
  FROM public.order_items oi
  JOIN public.orders o ON o.id = oi.order_id
  WHERE o.created_at > now() - (p_days || ' days')::interval
    AND o.status IN ('paid', 'processing', 'completed', 'delivered')
  GROUP BY oi.product_id, oi.product_name
  ORDER BY revenue DESC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION get_financial_overview(date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION get_financial_overview(date, date) TO anon;
GRANT EXECUTE ON FUNCTION get_admin_dashboard_metrics() TO authenticated;
GRANT EXECUTE ON FUNCTION get_admin_dashboard_metrics() TO anon;
GRANT EXECUTE ON FUNCTION get_revenue_chart(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION get_revenue_chart(integer) TO anon;
GRANT EXECUTE ON FUNCTION get_top_products(integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION get_top_products(integer, integer) TO anon;

-- =============================================
-- 5. Create system_settings table if not exists
-- =============================================
CREATE TABLE IF NOT EXISTS public.system_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,
  value text NOT NULL,
  value_type text NOT NULL DEFAULT 'string' CHECK (value_type IN ('string', 'number', 'boolean', 'json')),
  description text,
  category text NOT NULL DEFAULT 'general' CHECK (category IN ('general', 'coin', 'affiliate', 'payment', 'security')),
  is_editable boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Admin-only policy
CREATE POLICY "system_settings_admin_only"
  ON public.system_settings FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Insert default settings
INSERT INTO public.system_settings (key, value, value_type, description, category, is_editable)
VALUES 
  ('coin_cashback_enabled', 'true', 'boolean', 'Enable ZUX Coin cashback system', 'coin', true),
  ('coin_cashback_percentage', '2', 'number', 'Default cashback percentage (1-5%)', 'coin', true),
  ('coin_expiry_days', '365', 'number', 'Days until coins expire', 'coin', true),
  ('affiliate_enabled', 'true', 'boolean', 'Enable affiliate program', 'affiliate', true),
  ('affiliate_commission_percent', '10', 'number', 'Commission percentage for affiliates', 'affiliate', true),
  ('min_withdrawal_amount', '50000', 'number', 'Minimum withdrawal amount in IDR', 'payment', true),
  ('maintenance_mode', 'false', 'boolean', 'Enable maintenance mode', 'general', true)
ON CONFLICT (key) DO NOTHING;

-- =============================================
-- Done!
-- =============================================
