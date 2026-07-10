-- ============================================
-- ENABLE SUPABASE REALTIME
-- Run this in Supabase SQL Editor
-- ============================================

-- Enable realtime on products table
alter publication supabase_realtime add table products;

-- Enable realtime on orders table
alter publication supabase_realtime add table orders;

-- ============================================
-- VERIFY REALTIME IS ENABLED
-- ============================================

-- Check if tables are in realtime publication
select 
    schemaname,
    tablename,
    pubname
from pg_publication_tables
where pubname = 'supabase_realtime'
order by tablename;

-- ============================================
-- ADD REALTIME STATUS COLUMN (Optional)
-- For tracking last realtime update
-- ============================================

-- Add realtime_synced_at to orders
alter table orders 
add column if not exists realtime_synced_at timestamp with time zone default now();

-- Add realtime_synced_at to products
alter table products 
add column if not exists realtime_synced_at timestamp with time zone default now();

-- ============================================
-- CREATE FUNCTION TO NOTIFY REALTIME CHANGES
-- ============================================

create or replace function notify_order_change()
returns trigger as $$
begin
    perform pg_notify(
        'order_changes',
        json_build_object(
            'event', TG_OP,
            'table', TG_TABLE_NAME,
            'old', case when TG_OP = 'DELETE' then row_to_json(old) else null end,
            'new', case when TG_OP in ('INSERT', 'UPDATE') then row_to_json(new) else null end
        )::text
    );
    return coalesce(new, old);
end;
$$ language plpgsql;

-- ============================================
-- CREATE TRIGGERS FOR REALTIME NOTIFICATIONS
-- ============================================

-- Drop existing triggers if any
drop trigger if exists orders_change_trigger on orders;
drop trigger if exists products_change_trigger on products;

-- Create trigger for orders
CREATE TRIGGER orders_change_trigger
    AFTER INSERT OR UPDATE OR DELETE ON orders
    FOR EACH ROW
    EXECUTE FUNCTION notify_order_change();

-- Create trigger for products
CREATE TRIGGER products_change_trigger
    AFTER INSERT OR UPDATE OR DELETE ON products
    FOR EACH ROW
    EXECUTE FUNCTION notify_order_change();

-- ============================================
-- UPDATE ORDER STATUS ENUM (if needed)
-- ============================================

-- Note: Run this only if you need to update status values
-- alter type order_status rename to order_status_old;
-- create type order_status as enum ('pending', 'awaiting_confirmation', 'paid', 'expired', 'cancelled');
