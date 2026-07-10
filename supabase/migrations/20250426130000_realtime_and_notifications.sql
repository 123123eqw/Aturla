-- =============================================
-- 1A. Enable Realtime on required tables
-- =============================================
-- Only add tables that are not already members of the publication
do $$
begin
  -- Add orders table if not already a member
  if not exists (
    select 1 from pg_publication_tables 
    where pubname = 'supabase_realtime' 
    and schemaname = 'public' 
    and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;

  -- Add delivered_accounts table if not already a member
  if not exists (
    select 1 from pg_publication_tables 
    where pubname = 'supabase_realtime' 
    and schemaname = 'public' 
    and tablename = 'delivered_accounts'
  ) then
    alter publication supabase_realtime add table public.delivered_accounts;
  end if;

  -- Add transactions table if not already a member
  if not exists (
    select 1 from pg_publication_tables 
    where pubname = 'supabase_realtime' 
    and schemaname = 'public' 
    and tablename = 'transactions'
  ) then
    alter publication supabase_realtime add table public.transactions;
  end if;
end $$;
-- notifications table added after creation below

-- =============================================
-- 1B. Create notifications table
-- =============================================
create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.profiles(id) on delete cascade not null,
  type        text not null,
  title       text not null,
  body        text not null,
  link        text,
  metadata    jsonb,
  is_read     boolean not null default false,
  created_at  timestamptz default now()
);

create index idx_notif_user_unread
  on public.notifications(user_id, is_read)
  where is_read = false;

create index idx_notif_user_created
  on public.notifications(user_id, created_at desc);

alter table public.notifications enable row level security;

create policy "user_own_notifications"
  on public.notifications for all
  using (auth.uid() = user_id);

-- Enable realtime for notifications too (only if not already a member)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables 
    where pubname = 'supabase_realtime' 
    and schemaname = 'public' 
    and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

-- =============================================
-- 1C. Helper: insert notification safely
-- =============================================
create or replace function create_notification(
  p_user_id  uuid,
  p_type     text,
  p_title    text,
  p_body     text,
  p_link     text    default null,
  p_metadata jsonb   default null
) returns void as $$
begin
  if p_user_id is null then return; end if;
  insert into public.notifications
    (user_id, type, title, body, link, metadata)
  values
    (p_user_id, p_type, p_title, p_body, p_link, p_metadata);
exception when others then
  raise warning 'create_notification error: %', sqlerrm;
end;
$$ language plpgsql security definer;

-- =============================================
-- 1D. Helper: get admin user ids
-- =============================================
create or replace function get_admin_ids()
returns setof uuid as $$
  select id from public.profiles where role = 'admin';
$$ language sql security definer;

-- =============================================
-- 1E. Trigger: orders -> notifications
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

    -- Notify buyer
    perform create_notification(
      new.user_id,
      'ORDER_CREATED',
      'Pesanan Dibuat',
      'Pesanan #' || v_invoice || ' berhasil dibuat sebesar ' || v_amount ||
        '. Menunggu konfirmasi pembayaran.',
      '/dashboard/orders/' || new.id,
      jsonb_build_object(
        'order_id',     new.id,
        'invoice_code', new.invoice_code,
        'amount',       new.final_amount
      )
    );

    -- Notify ALL admins
    for v_admin_id in select get_admin_ids() loop
      perform create_notification(
        v_admin_id,
        'ADMIN_NEW_ORDER',
        'Pesanan Baru Masuk',
        'Pesanan #' || v_invoice || ' dari ' ||
          coalesce(new.customer_name, new.customer_email, 'User') ||
          ' -- ' || v_amount,
        '/admin/orders/' || new.id,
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
            '/dashboard/orders/' || new.id,
            jsonb_build_object('order_id', new.id, 'invoice_code', new.invoice_code)
          );

        when 'completed', 'delivered' then
          perform create_notification(
            new.user_id,
            'ORDER_COMPLETED',
            'Pesanan Selesai',
            'Pesanan #' || v_invoice ||
              ' telah selesai. Terima kasih sudah berbelanja!',
            '/dashboard/orders/' || new.id,
            jsonb_build_object('order_id', new.id, 'invoice_code', new.invoice_code)
          );

        when 'cancelled', 'expired' then
          perform create_notification(
            new.user_id,
            'ORDER_CANCELED',
            'Pesanan Dibatalkan',
            'Pesanan #' || v_invoice || ' telah dibatalkan.',
            '/dashboard/orders/' || new.id,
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
        '/dashboard/orders/' || new.id,
        jsonb_build_object(
          'order_id',       new.id,
          'invoice_code',   new.invoice_code,
          'payment_method', new.payment_method,
          'amount',         new.final_amount
        )
      );

      -- Also notify admins of payment received
      for v_admin_id in select get_admin_ids() loop
        perform create_notification(
          v_admin_id,
          'ADMIN_PAYMENT_RECEIVED',
          'Pembayaran Masuk',
          'Pesanan #' || v_invoice || ' -- ' || v_amount ||
            ' via ' || coalesce(new.payment_method, 'unknown'),
          '/admin/orders/' || new.id,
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

drop trigger if exists trigger_order_notifications on public.orders;
create trigger trigger_order_notifications
  after insert or update on public.orders
  for each row execute function notify_on_order_change();

-- =============================================
-- 1F. Trigger: delivered_accounts -> notifications
-- NOTE: No user_id in delivered_accounts -- JOIN orders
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

  -- Notify USER: account delivered
  perform create_notification(
    v_order.user_id,
    'PRODUCT_DELIVERED',
    'Akun Produk Dikirim',
    'Akun untuk pesanan #' || v_invoice ||
      ' (' || coalesce(new.product_name, '') ||
      coalesce(' -- ' || new.variant_name, '') ||
      ') sudah dikirim. Cek sekarang!',
    '/dashboard/orders/' || v_order.id,
    jsonb_build_object(
      'order_id',      v_order.id,
      'invoice_code',  v_order.invoice_code,
      'product_name',  new.product_name,
      'variant_name',  new.variant_name,
      'delivery_id',   new.id
    )
  );

  -- Notify ADMINS: delivery logged
  for v_admin_id in select get_admin_ids() loop
    perform create_notification(
      v_admin_id,
      'ADMIN_PRODUCT_SENT',
      'Akun Terkirim',
      'Akun ' || coalesce(new.product_name, '') ||
        ' untuk pesanan #' || v_invoice ||
        ' (' || coalesce(v_order.customer_name, 'user') || ') berhasil dikirim.',
      '/admin/orders/' || v_order.id,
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

drop trigger if exists trigger_delivery_notifications on public.delivered_accounts;
create trigger trigger_delivery_notifications
  after insert on public.delivered_accounts
  for each row execute function notify_on_delivery();
