// Cart Types
export interface CartItem {
  productId: string;
  productName: string;
  productSlug: string;
  productImage: string;
  packageDuration: string;
  price: number;
  quantity: number;
  email: string;
  whatsappNumber?: string;
  notes?: string;
  variantId?: string;
  variantName?: string;
  cashbackType?: string;
  cashbackValue?: number;
}

// Order Types
export interface LocalOrder {
  id: string;
  productName: string;
  packageDuration: string;
  email: string;
  whatsappNumber?: string;
  price: number;
  notes?: string;
  status: 'Pending' | 'Processing' | 'Completed';
  createdAt: string;
}

// Settings Types
export interface StoreSettings {
  whatsappNumber: string;
  storeName: string;
  footerText: string;
  storeEmail: string;
  storeAddress: string;
  socialLinks: {
    instagram: string;
    twitter: string;
    youtube: string;
    telegram: string;
  };
}

// Product Types
export interface ProductPackage {
  duration: string;
  price: number;
  originalPrice?: number;
  discount?: number;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  category: string;
  packages: ProductPackage[];
  features?: string[];
  popular?: boolean;
}

// Category Types
export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  icon?: string;
}

// Article Types
export interface Article {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  image?: string;
  author?: string;
  publishedAt: string;
  tags?: string[];
}

// User Types
export interface User {
  id: string;
  email: string;
  name: string | null;
  role: 'admin' | 'user';
  avatar_url: string | null;
  created_at?: string;
}

// API Response Types
export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
  success: boolean;
}
