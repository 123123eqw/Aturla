import { supabase } from "@/lib/supabase";
import { getUserWithLock } from "@/lib/supabase-lock";

export interface RecentlyViewedItem {
  product_id: string;
  viewed_at: string;
  product_name?: string;
  product_slug?: string;
  product_image?: string;
  category?: string;
  price?: number;
}

const STORAGE_KEY = 'zuxop_recently_viewed';
const MAX_ITEMS = 20; // Maximum items to store

class RecentlyViewedService {
  // Get recently viewed from localStorage
  private getLocalStorage(): RecentlyViewedItem[] {
    if (typeof window === 'undefined') return [];
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  }

  // Save to localStorage
  private setLocalStorage(items: RecentlyViewedItem[]): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_ITEMS)));
  }

  // Add product to recently viewed
  async addProduct(product: {
    id: string;
    name: string;
    slug: string;
    image?: string;
    category?: string;
    price?: number;
  }): Promise<void> {
    const items = this.getLocalStorage();
    
    // Remove if already exists (to move to top)
    const filtered = items.filter(item => item.product_id !== product.id);
    
    // Add new item at the beginning
    const newItem: RecentlyViewedItem = {
      product_id: product.id,
      viewed_at: new Date().toISOString(),
      product_name: product.name,
      product_slug: product.slug,
      product_image: product.image,
      category: product.category,
      price: product.price,
    };
    
    filtered.unshift(newItem);
    this.setLocalStorage(filtered);

    // If user is logged in, also save to database
    try {
      const { data: user } = await getUserWithLock();
      if (user?.user) {
        try {
          await supabase
            .from('recently_viewed')
            .upsert({
              user_id: user.user.id,
              product_id: product.id,
              viewed_at: new Date().toISOString(),
            }, {
              onConflict: 'user_id,product_id'
            });
        } catch (lockError: any) {
          if (lockError?.message?.includes('Lock')) {
            await new Promise(resolve => setTimeout(resolve, 100));
            await supabase
              .from('recently_viewed')
              .upsert({
                user_id: user.user.id,
                product_id: product.id,
                viewed_at: new Date().toISOString(),
              }, {
                onConflict: 'user_id,product_id'
              });
          }
        }
      }
    } catch (error) {
      console.error('Error saving to database:', error);
    }
  }

  // Get recently viewed products - simple localStorage only
  getRecentlyViewed(limit: number = 12): RecentlyViewedItem[] {
    return this.getLocalStorage().slice(0, limit);
  }

  // Remove from recently viewed
  removeProduct(productId: string): void {
    const items = this.getLocalStorage();
    const filtered = items.filter(item => item.product_id !== productId);
    this.setLocalStorage(filtered);
  }

  // Clear all recently viewed
  clearAll(): void {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(STORAGE_KEY);
  }

  // Get count
  getCount(): number {
    return this.getLocalStorage().length;
  }

  // Sync localStorage to database (called after login)
  async syncToDatabase(): Promise<void> {
    let user;
    try {
      const result = await getUserWithLock();
      user = result.data?.user;
    } catch (error) {
      console.warn('Error getting user for sync:', error);
      return;
    }
    
    if (!user) return;

    const localItems = this.getLocalStorage();
    if (localItems.length === 0) return;

    try {
      const items = localItems.map(item => ({
        user_id: user.id,
        product_id: item.product_id,
        viewed_at: item.viewed_at,
      }));

      try {
        await supabase
          .from('recently_viewed')
          .upsert(items, {
            onConflict: 'user_id,product_id'
          });
      } catch (lockError: any) {
        if (lockError?.message?.includes('Lock')) {
          await new Promise(resolve => setTimeout(resolve, 100));
          await supabase
            .from('recently_viewed')
            .upsert(items, {
              onConflict: 'user_id,product_id'
            });
        } else {
          throw lockError;
        }
      }

      // Clear localStorage after sync
      this.clearAll();
    } catch (error) {
      console.error('Error syncing to database:', error);
    }
  }
}

export const recentlyViewedService = new RecentlyViewedService();
export default recentlyViewedService;
