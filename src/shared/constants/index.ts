// Default Settings
export const DEFAULT_SETTINGS = {
  whatsappNumber: '6285830277488',
  storeName: 'Aturla',
  footerText: 'Aturla menyediakan buket bunga handmade premium untuk setiap momen spesial dalam hidup Anda. Setiap buket bercerita.',
  storeEmail: 'hello@aturla.com',
  storeAddress: 'Indonesia',
  socialLinks: {
    instagram: 'https://instagram.com/aturla.store',
    tiktok: 'https://tiktok.com/@aturla.store',
    whatsapp: 'https://wa.me/6285830277488',
    facebook: 'https://facebook.com/aturla.store',
  },
} as const;

// Storage Keys
export const STORAGE_KEYS = {
  CART: 'aturla-cart',
  ORDERS: 'aturla-orders',
  SETTINGS: 'aturla-settings',
  AUTH_TOKEN: 'aturla-auth-token',
  THEME: 'aturla-theme',
} as const;

// API Endpoints (for future use)
export const API_ENDPOINTS = {
  PRODUCTS: '/api/products',
  CATEGORIES: '/api/categories',
  ORDERS: '/api/orders',
  AUTH: '/api/auth',
  PAYMENT: '/api/payment',
  AFFILIATE: '/api/affiliate',
  WALLET: '/api/wallet',
} as const;

// Route Paths
export const ROUTES = {
  HOME: '/',
  PRODUCTS: '/products',
  PRODUCT: '/product/:slug',
  CART: '/cart',
  CHECKOUT: '/checkout',
  LOGIN: '/login',
  REGISTER: '/register',
  CATEGORIES: '/categories',
  CATEGORY: '/category/:slug',
  ARTICLES: '/articles',
  ARTICLE: '/article/:slug',
  INVOICE: '/invoice/:code',
  NOT_FOUND: '*',
} as const;

// Payment Methods
export const PAYMENT_METHODS = {
  QRIS: 'qris',
  BANK_TRANSFER: 'bank_transfer',
  E_WALLET: 'e_wallet',
} as const;

// Order Status
export const ORDER_STATUS = {
  PENDING: 'Pending',
  PROCESSING: 'Processing',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
} as const;
