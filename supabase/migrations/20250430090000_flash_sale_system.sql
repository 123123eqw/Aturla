-- =============================================
-- Flash Sale System
-- Tabel untuk mengelola produk flash sale
-- =============================================

-- Create flash_sale_products table
CREATE TABLE IF NOT EXISTS public.flash_sale_products (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_variant_id  uuid REFERENCES public.product_variants(id) ON DELETE CASCADE NOT NULL,
    sale_price          decimal(10,2) NOT NULL,
    original_price      decimal(10,2) NOT NULL,
    stock_limit         integer NOT NULL DEFAULT 100,
    sold_count          integer DEFAULT 0,
    start_time          timestamptz NOT NULL,
    end_time            timestamptz NOT NULL,
    is_active           boolean DEFAULT true,
    max_buy_per_user    integer DEFAULT 5,
    created_at          timestamptz DEFAULT now(),
    updated_at          timestamptz DEFAULT now(),
    created_by          uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

-- Enable RLS
ALTER TABLE public.flash_sale_products ENABLE ROW LEVEL SECURITY;

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_flash_sale_products_variant ON public.flash_sale_products(product_variant_id);
CREATE INDEX IF NOT EXISTS idx_flash_sale_products_active ON public.flash_sale_products(is_active);
CREATE INDEX IF NOT EXISTS idx_flash_sale_products_time ON public.flash_sale_products(start_time, end_time);
CREATE INDEX IF NOT EXISTS idx_flash_sale_products_active_time ON public.flash_sale_products(is_active, start_time, end_time);

-- RLS Policies
-- Public can view active flash sales
CREATE POLICY "flash_sale_products_public_select"
ON public.flash_sale_products FOR SELECT
USING (
    is_active = true 
    AND start_time <= now() 
    AND end_time >= now()
    AND sold_count < stock_limit
);

-- Admin can do everything
CREATE POLICY "flash_sale_products_admin_all"
ON public.flash_sale_products FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.user_roles ur
        JOIN public.roles r ON ur.role_id = r.id
        WHERE ur.user_id = auth.uid()
        AND r.name IN ('admin', 'super_admin')
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.user_roles ur
        JOIN public.roles r ON ur.role_id = r.id
        WHERE ur.user_id = auth.uid()
        AND r.name IN ('admin', 'super_admin')
    )
);

-- Function to update updated_at
CREATE OR REPLACE FUNCTION public.update_flash_sale_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for updated_at
DROP TRIGGER IF EXISTS tr_flash_sale_updated_at ON public.flash_sale_products;
CREATE TRIGGER tr_flash_sale_updated_at
    BEFORE UPDATE ON public.flash_sale_products
    FOR EACH ROW
    EXECUTE FUNCTION public.update_flash_sale_updated_at();

-- Function to check and deactivate expired flash sales
CREATE OR REPLACE FUNCTION public.check_flash_sale_expired()
RETURNS void AS $$
BEGIN
    UPDATE public.flash_sale_products
    SET is_active = false
    WHERE is_active = true
    AND (end_time < now() OR sold_count >= stock_limit);
END;
$$ LANGUAGE plpgsql;

-- Function to get active flash sales with product info
CREATE OR REPLACE FUNCTION public.get_active_flash_sales()
RETURNS TABLE (
    id uuid,
    product_variant_id uuid,
    sale_price decimal,
    original_price decimal,
    discount_percent integer,
    stock_limit integer,
    sold_count integer,
    remaining_stock integer,
    end_time timestamptz,
    product_name text,
    variant_name text,
    product_slug text,
    product_image text
) AS $$
BEGIN
    -- First deactivate expired ones
    PERFORM public.check_flash_sale_expired();
    
    RETURN QUERY
    SELECT 
        fsp.id,
        fsp.product_variant_id,
        fsp.sale_price,
        fsp.original_price,
        ROUND(((fsp.original_price - fsp.sale_price) / fsp.original_price * 100))::integer as discount_percent,
        fsp.stock_limit,
        fsp.sold_count,
        (fsp.stock_limit - fsp.sold_count) as remaining_stock,
        fsp.end_time,
        p.name as product_name,
        pv.name as variant_name,
        p.slug as product_slug,
        p.image as product_image
    FROM public.flash_sale_products fsp
    JOIN public.product_variants pv ON fsp.product_variant_id = pv.id
    JOIN public.products p ON pv.product_id = p.id
    WHERE fsp.is_active = true
    AND fsp.start_time <= now()
    AND fsp.end_time >= now()
    AND fsp.sold_count < fsp.stock_limit
    AND pv.is_active = true
    AND p.is_active = true
    ORDER BY fsp.end_time ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to increment sold count when order is placed
CREATE OR REPLACE FUNCTION public.increment_flash_sale_sold(
    p_variant_id uuid,
    p_quantity integer
)
RETURNS boolean AS $$
DECLARE
    v_remaining integer;
BEGIN
    -- Check remaining stock
    SELECT (stock_limit - sold_count) INTO v_remaining
    FROM public.flash_sale_products
    WHERE product_variant_id = p_variant_id
    AND is_active = true
    AND start_time <= now()
    AND end_time >= now();
    
    IF v_remaining IS NULL OR v_remaining < p_quantity THEN
        RETURN false;
    END IF;
    
    -- Increment sold count
    UPDATE public.flash_sale_products
    SET sold_count = sold_count + p_quantity
    WHERE product_variant_id = p_variant_id
    AND is_active = true;
    
    RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions
GRANT SELECT ON public.flash_sale_products TO anon, authenticated;
GRANT ALL ON public.flash_sale_products TO service_role;

COMMENT ON TABLE public.flash_sale_products IS 'Stores flash sale product configurations with time limits and stock';
