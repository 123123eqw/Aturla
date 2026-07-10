-- ============================================
-- RBAC (Role-Based Access Control) Schema
-- Run this in Supabase SQL Editor
-- ============================================

-- ============================================
-- STEP 1: Create Roles Table
-- ============================================
create table if not exists roles (
    id uuid default gen_random_uuid() primary key,
    name varchar(50) unique not null,
    description text,
    is_system_role boolean default false,
    created_at timestamp with time zone default now(),
    updated_at timestamp with time zone default now()
);

-- ============================================
-- STEP 2: Create Permissions Table
-- ============================================
create table if not exists permissions (
    id uuid default gen_random_uuid() primary key,
    name varchar(100) unique not null,
    resource varchar(50) not null,
    action varchar(50) not null,
    description text,
    created_at timestamp with time zone default now()
);

-- ============================================
-- STEP 3: Create Role-Permissions Junction Table
-- ============================================
create table if not exists role_permissions (
    id uuid default gen_random_uuid() primary key,
    role_id uuid references roles(id) on delete cascade,
    permission_id uuid references permissions(id) on delete cascade,
    created_at timestamp with time zone default now(),
    unique(role_id, permission_id)
);

-- ============================================
-- STEP 4: Create User Roles Junction Table
-- ============================================
create table if not exists user_roles (
    id uuid default gen_random_uuid() primary key,
    user_id uuid references auth.users(id) on delete cascade,
    role_id uuid references roles(id) on delete cascade,
    assigned_by uuid references auth.users(id),
    created_at timestamp with time zone default now(),
    unique(user_id, role_id)
);

-- ============================================
-- STEP 5: Enable Realtime for RBAC Tables
-- ============================================
alter publication supabase_realtime add table roles;
alter publication supabase_realtime add table permissions;
alter publication supabase_realtime add table role_permissions;
alter publication supabase_realtime add table user_roles;

-- ============================================
-- STEP 6: Create RLS Policies
-- ============================================

-- Roles table policies
alter table roles enable row level security;

-- Allow anyone to read roles (for client-side permission checks)
create policy "Allow authenticated users to read roles"
    on roles for select
    to authenticated
    using (true);

-- Only admins can modify roles
create policy "Only admins can manage roles"
    on roles for all
    to authenticated
    using (
        exists (
            select 1 from user_roles ur
            join roles r on ur.role_id = r.id
            where ur.user_id = auth.uid()
            and r.name in ('superadmin', 'admin')
        )
    );

-- Permissions table policies
alter table permissions enable row level security;

create policy "Allow authenticated users to read permissions"
    on permissions for select
    to authenticated
    using (true);

create policy "Only admins can manage permissions"
    on permissions for all
    to authenticated
    using (
        exists (
            select 1 from user_roles ur
            join roles r on ur.role_id = r.id
            where ur.user_id = auth.uid()
            and r.name in ('superadmin', 'admin')
        )
    );

-- Role permissions table policies
alter table role_permissions enable row level security;

create policy "Allow authenticated users to read role permissions"
    on role_permissions for select
    to authenticated
    using (true);

create policy "Only admins can manage role permissions"
    on role_permissions for all
    to authenticated
    using (
        exists (
            select 1 from user_roles ur
            join roles r on ur.role_id = r.id
            where ur.user_id = auth.uid()
            and r.name in ('superadmin', 'admin')
        )
    );

-- User roles table policies
alter table user_roles enable row level security;

create policy "Users can read their own roles"
    on user_roles for select
    to authenticated
    using (user_id = auth.uid());

create policy "Admins can read all user roles"
    on user_roles for select
    to authenticated
    using (
        exists (
            select 1 from user_roles ur
            join roles r on ur.role_id = r.id
            where ur.user_id = auth.uid()
            and r.name in ('superadmin', 'admin')
        )
    );

create policy "Only superadmins can manage user roles"
    on user_roles for all
    to authenticated
    using (
        exists (
            select 1 from user_roles ur
            join roles r on ur.role_id = r.id
            where ur.user_id = auth.uid()
            and r.name = 'superadmin'
        )
    );

-- ============================================
-- STEP 7: Insert Default Roles
-- ============================================
insert into roles (name, description, is_system_role) values
    ('superadmin', 'Full system access. Can manage everything including roles and permissions.', true),
    ('admin', 'Administrative access. Can manage products, orders, and users.', true),
    ('editor', 'Can create and edit content, products, and articles.', true),
    ('finance', 'Can manage transactions, withdrawals, and financial reports.', true),
    ('support', 'Can view orders and provide customer support.', true),
    ('user', 'Regular user with access to their own orders and profile only.', true)
on conflict (name) do nothing;

-- ============================================
-- STEP 8: Insert Default Permissions
-- ============================================
insert into permissions (name, resource, action, description) values
    -- User Management
    ('users.view', 'users', 'view', 'View user profiles and information'),
    ('users.create', 'users', 'create', 'Create new users'),
    ('users.update', 'users', 'update', 'Update user information'),
    ('users.delete', 'users', 'delete', 'Delete users'),
    ('users.manage_roles', 'users', 'manage_roles', 'Assign and remove user roles'),
    
    -- Product Management
    ('products.view', 'products', 'view', 'View products'),
    ('products.create', 'products', 'create', 'Create new products'),
    ('products.update', 'products', 'update', 'Update existing products'),
    ('products.delete', 'products', 'delete', 'Delete products'),
    
    -- Order Management
    ('orders.view', 'orders', 'view', 'View orders'),
    ('orders.view_all', 'orders', 'view_all', 'View all orders (not just own)'),
    ('orders.update', 'orders', 'update', 'Update order status'),
    ('orders.process', 'orders', 'process', 'Process and fulfill orders'),
    
    -- Content Management
    ('content.view', 'content', 'view', 'View content'),
    ('content.create', 'content', 'create', 'Create new content'),
    ('content.update', 'content', 'update', 'Update content'),
    ('content.delete', 'content', 'delete', 'Delete content'),
    
    -- Financial Management
    ('finance.view', 'finance', 'view', 'View financial data'),
    ('finance.transactions', 'finance', 'transactions', 'Manage transactions'),
    ('finance.withdrawals', 'finance', 'withdrawals', 'Approve/reject withdrawals'),
    ('finance.commissions', 'finance', 'commissions', 'Manage affiliate commissions'),
    
    -- Settings Management
    ('settings.view', 'settings', 'view', 'View system settings'),
    ('settings.update', 'settings', 'update', 'Update system settings'),
    
    -- RBAC Management (Superadmin only)
    ('rbac.view', 'rbac', 'view', 'View roles and permissions'),
    ('rbac.manage', 'rbac', 'manage', 'Manage roles and permissions')
on conflict (name) do nothing;

-- ============================================
-- STEP 9: Assign Permissions to Roles
-- ============================================
-- Superadmin: All permissions
insert into role_permissions (role_id, permission_id)
select r.id, p.id
from roles r, permissions p
where r.name = 'superadmin'
on conflict (role_id, permission_id) do nothing;

-- Admin: Most permissions except RBAC management
insert into role_permissions (role_id, permission_id)
select r.id, p.id
from roles r, permissions p
where r.name = 'admin'
and p.name not like 'rbac.%'
and p.name not like 'users.delete'
on conflict (role_id, permission_id) do nothing;

-- Editor: Content and product management
insert into role_permissions (role_id, permission_id)
select r.id, p.id
from roles r, permissions p
where r.name = 'editor'
and (
    p.resource in ('content', 'products')
    or p.name = 'orders.view'
    or p.name = 'orders.view_all'
)
on conflict (role_id, permission_id) do nothing;

-- Finance: Financial management
insert into role_permissions (role_id, permission_id)
select r.id, p.id
from roles r, permissions p
where r.name = 'finance'
and p.resource = 'finance'
on conflict (role_id, permission_id) do nothing;

-- Support: Order viewing and user support
insert into role_permissions (role_id, permission_id)
select r.id, p.id
from roles r, permissions p
where r.name = 'support'
and (
    p.name in ('orders.view', 'orders.view_all', 'users.view', 'products.view')
)
on conflict (role_id, permission_id) do nothing;

-- User: Basic permissions
insert into role_permissions (role_id, permission_id)
select r.id, p.id
from roles r, permissions p
where r.name = 'user'
and (
    p.name in ('products.view', 'orders.view', 'content.view')
)
on conflict (role_id, permission_id) do nothing;

-- ============================================
-- STEP 10: Create Helper Functions
-- ============================================

-- Function to get user permissions
create or replace function get_user_permissions(user_uuid uuid)
returns table (permission_name varchar, resource varchar, action varchar) as $$
begin
    return query
    select distinct p.name, p.resource, p.action
    from user_roles ur
    join role_permissions rp on ur.role_id = rp.role_id
    join permissions p on rp.permission_id = p.id
    where ur.user_id = user_uuid;
end;
$$ language plpgsql security definer;

-- Function to check if user has specific permission
create or replace function has_permission(user_uuid uuid, permission_name varchar)
returns boolean as $$
begin
    return exists (
        select 1
        from user_roles ur
        join role_permissions rp on ur.role_id = rp.role_id
        join permissions p on rp.permission_id = p.id
        where ur.user_id = user_uuid
        and p.name = has_permission.permission_name
    );
end;
$$ language plpgsql security definer;

-- Function to check if user has specific role
create or replace function has_role(user_uuid uuid, role_name varchar)
returns boolean as $$
begin
    return exists (
        select 1
        from user_roles ur
        join roles r on ur.role_id = r.id
        where ur.user_id = user_uuid
        and r.name = has_role.role_name
    );
end;
$$ language plpgsql security definer;

-- ============================================
-- STEP 11: Create Trigger for Updated At
-- ============================================
create or replace function update_updated_at_column()
returns trigger as $$
begin
    new.updated_at = now();
    return new;
end;
$$ language plpgsql;

create trigger update_roles_updated_at
    before update on roles
    for each row
    execute function update_updated_at_column();
