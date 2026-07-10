# Admin Panel - Complete Guide

## Overview
Production-ready admin dashboard fully connected to Supabase with comprehensive CRUD operations, real-time updates, and role-based access control.

## Features

### 1. Dashboard (`/admin`)
- **Stats Cards**: Total Orders, Revenue, Users, Products
- **Status Summary**: Pending, Paid, Expired orders
- **Recent Orders Table**: Latest 5 orders with status badges
- **Real-time Updates**: Auto-refreshes data

### 2. Products Management (`/admin/products`)
- **Product List**: All products with search functionality
- **Expandable Variants**: Click to show/hide product variants
- **Product CRUD**: Add, Edit, Delete products
- **Variant CRUD**: Add, Edit, Delete variants per product
- **Stock Management**: Track stock levels for base products and variants
- **Active Toggle**: Enable/disable products and variants

### 3. Orders Management (`/admin/orders`)
- **Orders Table**: Invoice, Customer, Amount, Voucher, Status, Date
- **Auto-Expiry**: Automatically updates expired orders to "expired" status
- **Voucher Display**: Shows voucher codes and discount amounts
- **Status Management**: Update order status (pending → paid/cancelled)
- **Real-time Updates**: Live order status changes via Supabase subscriptions

### 4. Users Management (`/admin/users`)
- **User List**: Email, Name, Role, Join Date
- **Role Management**: Make/Remove admin privileges
- **Search & Filter**: Find users by name/email
- **Role Filter**: Filter by admin/user roles

### 5. Voucher Management (`/admin/vouchers`)
- **Voucher CRUD**: Create, edit, delete vouchers
- **Discount Types**: Percentage (%) or Fixed Amount (Rp)
- **Commission Tracking**: Set affiliate commission percentages
- **Usage Limits**: Max usage and current usage tracking
- **Date Validation**: Set valid from/until dates
- **Active Toggle**: Enable/disable vouchers

## Database Schema

### Tables
- `products` - Base products
- `product_variants` - Product variants (name, price, stock)
- `orders` - Customer orders with items
- `vouchers` - Discount codes with commission
- `profiles` - User profiles with roles

### Key Fields
```sql
-- Products
id, slug, name, category, price, stock, is_active

-- Variants  
id, product_id, name, price, stock, is_active

-- Orders
invoice_code, customer_email, total_amount, discount_amount, 
final_amount, status, voucher_code, items, expires_at

-- Vouchers
code, discount_type, discount_value, commission_percent,
max_usage, used_count, is_active, valid_until
```

## RLS Policies

The admin panel uses secure Row Level Security policies:

### Read Access
- **Products/Variants**: Public read (for storefront)
- **Orders**: Public read (for invoice lookup)
- **Vouchers**: Public read (for validation)
- **Profiles**: Own profile read + admin read-all

### Write Access
- **All Tables**: Admin-only CRUD operations
- **Orders**: Public insert/update (guest checkout)
- **Vouchers**: Public update usage count

## UI/UX Features

### Layout
- **Sidebar Navigation**: Collapsible on mobile
- **Top Bar**: User menu, notifications
- **Responsive Design**: Mobile-first approach
- **Dark Mode**: Full dark mode support

### Components
- **Status Badges**: Color-coded status indicators
- **Search & Filter**: Real-time search functionality
- **Modal Forms**: Clean CRUD interfaces
- **Loading States**: Proper loading indicators
- **Toast Notifications**: Success/error feedback

### Design System
- **Colors**: Primary, success, warning, danger states
- **Typography**: Clear hierarchy with font weights
- **Spacing**: Consistent padding/margins
- **Icons**: Lucide React icons throughout

## Installation & Setup

### 1. Database Setup
Run the RLS SQL file in Supabase:
```bash
# Copy and run this entire file in Supabase SQL Editor
supabase/fix-admin-rls.sql
```

### 2. Environment Variables
Ensure Supabase credentials are configured:
```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 3. Admin User Setup
1. Create a user account
2. Update their role to 'admin' in the profiles table:
```sql
UPDATE profiles SET role = 'admin' WHERE email = 'admin@example.com';
```

## Usage Guide

### Accessing Admin Panel
1. Login to your account
2. Navigate to `/admin`
3. Must have `role = 'admin` in profiles table

### Managing Products
1. **Add Product**: Click "Add Product" button
2. **Add Variants**: Click "+" icon on product row
3. **Edit**: Click pencil icon
4. **Delete**: Click trash icon (with confirmation)
5. **Toggle Active**: Click status badge

### Managing Orders
1. **View Orders**: All orders listed with status
2. **Update Status**: Click "Mark as Paid" or "Cancel"
3. **Auto-Expiry**: Expired orders update automatically
4. **View Details**: Click eye icon for order details

### Managing Vouchers
1. **Create Voucher**: Click "Add Voucher"
2. **Set Discount**: Choose % or fixed amount
3. **Commission**: Set affiliate commission %
4. **Usage Limits**: Set max usage count
5. **Date Range**: Set valid from/until dates

### Managing Users
1. **View Users**: All users listed
2. **Search**: Find by name or email
3. **Change Role**: Click "Make Admin" or "Remove Admin"

## Security Features

### Authentication
- Role-based access control
- Admin-only routes protection
- Session management

### Data Protection
- RLS policies on all tables
- Input validation on forms
- SQL injection prevention via Supabase

### Access Control
```typescript
// Admin route protection
if (!user || profile.role !== 'admin') {
  navigate('/');
  return null;
}
```

## Performance Optimizations

### Database Queries
- Efficient joins for products + variants
- Parallel data fetching for dashboard stats
- Indexed columns for search

### Frontend
- Lazy loading of admin pages
- Debounced search inputs
- Optimized re-renders with proper keys

## Troubleshooting

### Common Issues

**"Failed to load products"**
- Check RLS policies are applied
- Verify admin role in profiles table
- Check Supabase connection

**"Permission denied" errors**
- Run the RLS SQL file
- Ensure user has admin role
- Check table permissions

**Orders not auto-updating**
- Verify expires_at field exists
- Check updateExpiredOrders function
- Ensure real-time subscriptions active

### Debug Mode
Enable console logging in browser dev tools to see:
- Supabase query errors
- Real-time subscription events
- Form submission data

## Production Considerations

### Database
- Regular backups of admin data
- Monitor RLS policy performance
- Index optimization for large datasets

### Security
- Regular admin role audits
- Monitor failed login attempts
- Keep Supabase keys secure

### Monitoring
- Track admin panel usage
- Monitor error rates
- Set up alerts for critical operations

## Future Enhancements

### Planned Features
- [ ] Bulk operations (products, orders)
- [ ] Export functionality (CSV, PDF)
- [ ] Advanced analytics dashboard
- [ ] Email notifications for admins
- [ ] Audit logging for all changes

### Scalability
- Pagination for large datasets
- Caching for frequently accessed data
- Background job processing for bulk operations

---

## Support

For issues or questions:
1. Check browser console for errors
2. Verify RLS policies are applied
3. Ensure proper admin role assignment
4. Test with fresh admin user account

The admin panel is production-ready with comprehensive error handling, security measures, and a clean, modern interface.
