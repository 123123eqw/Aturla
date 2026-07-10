/* eslint-disable react-refresh/only-export-components */
import { RouteObject } from 'react-router-dom';
import { ProtectedRoute, AdminRoute, SuperAdminRoute } from '@/components/ProtectedRoute';
import { lazy } from 'react';

// Lazy load admin pages
const AdminDashboard = lazy(() => import('@/pages/admin/AdminDashboard'));
const AdminOrders = lazy(() => import('@/pages/admin/AdminOrders'));
const AdminProducts = lazy(() => import('@/pages/admin/AdminProducts'));
const AdminUsers = lazy(() => import('@/pages/admin/AdminUsers'));
const AdminVouchers = lazy(() => import('@/pages/admin/AdminVouchers'));
const AdminWithdrawals = lazy(() => import('@/pages/admin/AdminWithdrawals'));
const AdminTopups = lazy(() => import('@/pages/admin/AdminTopups'));
const AdminRoleManagement = lazy(() => import('@/pages/admin/AdminRoleManagement'));
const AdminArticles = lazy(() => import('@/pages/admin/AdminArticles'));
const AdminSettings = lazy(() => import('@/pages/admin/AdminSettings'));
const AdminReviews = lazy(() => import('@/pages/admin/AdminReviews'));
const AdminAffiliate = lazy(() => import('@/pages/admin/AdminAffiliate'));
const AdminNewsletter = lazy(() => import('@/pages/admin/AdminNewsletter'));
const AdminFlashSale = lazy(() => import('@/pages/admin/AdminFlashSale'));

// Admin routes with RBAC protection
export const adminRoutes: RouteObject[] = [
  {
    path: '/admin',
    element: (
      <AdminRoute>
        <AdminDashboard />
      </AdminRoute>
    ),
  },
  {
    path: '/admin/orders',
    element: (
      <ProtectedRoute requiredPermissions={['orders.view', 'orders.view_all']} requireAll={false}>
        <AdminOrders />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/products',
    element: (
      <ProtectedRoute 
        requiredPermissions={['products.view', 'products.create', 'products.update', 'products.delete']}
        requireAll={false}
      >
        <AdminProducts />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/users',
    element: (
      <ProtectedRoute requiredPermissions={['users.view', 'users.manage_roles']} requireAll={false}>
        <AdminUsers />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/vouchers',
    element: (
      <AdminRoute>
        <AdminVouchers />
      </AdminRoute>
    ),
  },
  {
    path: '/admin/withdrawals',
    element: (
      <ProtectedRoute requiredPermissions={['finance.view', 'finance.withdrawals']} requireAll={false}>
        <AdminWithdrawals />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/topups',
    element: (
      <ProtectedRoute requiredPermissions={['finance.view', 'finance.transactions']} requireAll={false}>
        <AdminTopups />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/roles',
    element: (
      <SuperAdminRoute>
        <AdminRoleManagement />
      </SuperAdminRoute>
    ),
  },
  {
    path: '/admin/articles',
    element: (
      <ProtectedRoute requiredPermissions={['content.view', 'content.create', 'content.update']} requireAll={false}>
        <AdminArticles />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/settings',
    element: (
      <ProtectedRoute requiredPermissions={['settings.view', 'settings.update']} requireAll={false}>
        <AdminSettings />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/reviews',
    element: (
      <AdminRoute>
        <AdminReviews />
      </AdminRoute>
    ),
  },
  {
    path: '/admin/affiliate',
    element: (
      <AdminRoute>
        <AdminAffiliate />
      </AdminRoute>
    ),
  },
  {
    path: '/admin/newsletter',
    element: (
      <AdminRoute>
        <AdminNewsletter />
      </AdminRoute>
    ),
  },
  {
    path: '/admin/flash-sale',
    element: (
      <AdminRoute>
        <AdminFlashSale />
      </AdminRoute>
    ),
  },
];

// Dashboard routes with RBAC
export const dashboardRoutes: RouteObject[] = [
  {
    path: '/dashboard',
    element: (
      <ProtectedRoute>
        <DashboardOverview />
      </ProtectedRoute>
    ),
  },
  {
    path: '/dashboard/orders',
    element: (
      <ProtectedRoute>
        <DashboardOrders />
      </ProtectedRoute>
    ),
  },
  {
    path: '/dashboard/wallet',
    element: (
      <ProtectedRoute>
        <DashboardWallet />
      </ProtectedRoute>
    ),
  },
  {
    path: '/dashboard/withdraw',
    element: (
      <ProtectedRoute>
        <DashboardWithdraw />
      </ProtectedRoute>
    ),
  },
  {
    path: '/dashboard/affiliate',
    element: (
      <ProtectedRoute>
        <DashboardAffiliate />
      </ProtectedRoute>
    ),
  },
  {
    path: '/dashboard/accounts',
    element: (
      <ProtectedRoute>
        <DashboardAccounts />
      </ProtectedRoute>
    ),
  },
  {
    path: '/dashboard/profile',
    element: (
      <ProtectedRoute>
        <DashboardProfile />
      </ProtectedRoute>
    ),
  },
];

// Lazy imports for dashboard
function DashboardOverview() {
  const Component = lazy(() => import('@/pages/dashboard/DashboardOverview'));
  return <Component />;
}
function DashboardOrders() {
  const Component = lazy(() => import('@/pages/dashboard/DashboardOrders'));
  return <Component />;
}
function DashboardWallet() {
  const Component = lazy(() => import('@/pages/dashboard/DashboardWallet'));
  return <Component />;
}
function DashboardWithdraw() {
  const Component = lazy(() => import('@/pages/dashboard/DashboardWithdraw'));
  return <Component />;
}
function DashboardAffiliate() {
  const Component = lazy(() => import('@/pages/dashboard/DashboardAffiliate'));
  return <Component />;
}
function DashboardAccounts() {
  const Component = lazy(() => import('@/pages/dashboard/DashboardAccounts'));
  return <Component />;
}
function DashboardProfile() {
  const Component = lazy(() => import('@/pages/dashboard/DashboardProfile'));
  return <Component />;
}
