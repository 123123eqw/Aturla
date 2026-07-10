// Supabase Hooks
export {
  useProducts,
  useProductVariants,
  useCategories,
  useOrders,
  useVouchers,
  useWallet,
  useSettings,
  useAdminStats,
  useRealtimeSubscription,
  validateVoucher,
  createOrder,
  updateOrderStatus,
} from './useSupabase'

// Notification Hooks
export { useNotifications, type AppNotification } from './useNotifications'
export { 
  usePushNotifications, 
  type PushSubscriptionData, 
  type PushNotificationState 
} from './usePushNotifications'

// Admin Hooks (re-export with admin-specific config)
export { useOrders as useAdminOrders } from './useSupabase'

// Warranty Hooks
export { useWarranties, type Warranty, type WarrantyStats } from './useWarranties'


// Product Query Hooks (optimized with caching)
export {
  useProductList,
  useProductDetail,
  useInfiniteProducts,
  usePrefetchProducts,
  getLowestPrice,
  formatPrice,
  productKeys,
  type ProductListItem,
  type ProductDetail,
  type ProductVariant,
} from './useProductQuery'

// Debounce Hook
export { useDebounce } from './useDebounce'
