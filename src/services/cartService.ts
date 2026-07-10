/**
 * Cart Service with Abandoned Cart Recovery Integration
 * Manages cart persistence and abandoned cart tracking
 */

import { supabase } from '@/lib/supabase';
import { logger } from '@/lib/logger';
import { getSessionWithLock } from '@/lib/supabase-lock';

export interface CartItem {
  product_id: string;
  variant_id: string;
  quantity: number;
  product_name: string;
  product_image?: string;
  price: number;
  original_price?: number;
}

export interface Cart {
  id: string;
  user_id: string;
  items: CartItem[];
  total_amount: number;
  status: 'active' | 'converted' | 'abandoned';
  created_at: string;
  updated_at: string;
  reminder_sent_at?: string;
  reminder_count: number;
  discount_code?: string;
}

const STORAGE_KEY = 'zuxop_cart_guest';

class CartService {
  /**
   * Get cart from localStorage (for guests)
   */
  private getGuestCart(): CartItem[] {
    if (typeof window === 'undefined') return [];
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  }

  /**
   * Save cart to localStorage
   */
  private setGuestCart(items: CartItem[]): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }

  /**
   * Get cart for current user or guest
   */
  async getCart(): Promise<{ items: CartItem[]; cartId?: string; total: number }> {
    try {
      const { data: { session } } = await getSessionWithLock();
      
      if (!session?.user) {
        // Guest cart from localStorage
        const items = this.getGuestCart();
        const total = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        return { items, total };
      }

      // Get cart from database
      const { data: cart, error } = await supabase
        .from('carts')
        .select('*')
        .eq('user_id', session.user.id)
        .eq('status', 'active')
        .order('updated_at', { ascending: false })
        .limit(1)
        .single();

      if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
        logger.error('Error fetching cart:', error);
        throw error;
      }

      if (cart) {
        return {
          items: cart.items || [],
          cartId: cart.id,
          total: cart.total_amount || 0,
        };
      }

      return { items: [], total: 0 };
    } catch (error) {
      logger.error('CartService.getCart error:', error);
      return { items: [], total: 0 };
    }
  }

  /**
   * Add item to cart
   */
  async addItem(item: CartItem): Promise<{ success: boolean; cartId?: string; error?: string }> {
    try {
      const { data: { session } } = await getSessionWithLock();
      
      if (!session?.user) {
        // Guest cart
        const items = this.getGuestCart();
        const existingIndex = items.findIndex(
          i => i.product_id === item.product_id && i.variant_id === item.variant_id
        );

        if (existingIndex >= 0) {
          items[existingIndex].quantity += item.quantity;
        } else {
          items.push(item);
        }

        this.setGuestCart(items);
        return { success: true };
      }

      // Get or create cart for logged-in user
      const { data: existingCart } = await supabase
        .from('carts')
        .select('*')
        .eq('user_id', session.user.id)
        .eq('status', 'active')
        .limit(1)
        .single();

      let cartId = existingCart?.id;
      const items = existingCart?.items || [];

      // Check if item already exists
      const existingIndex = items.findIndex(
        (i: CartItem) => i.product_id === item.product_id && i.variant_id === item.variant_id
      );

      if (existingIndex >= 0) {
        items[existingIndex].quantity += item.quantity;
      } else {
        items.push(item);
      }

      // Calculate total
      const total = items.reduce((sum: number, i: CartItem) => sum + (i.price * i.quantity), 0);

      if (cartId) {
        // Update existing cart
        const { error } = await supabase
          .from('carts')
          .update({
            items,
            total_amount: total,
            updated_at: new Date().toISOString(),
          })
          .eq('id', cartId);

        if (error) throw error;
      } else {
        // Create new cart
        const { data: newCart, error } = await supabase
          .from('carts')
          .insert({
            user_id: session.user.id,
            items,
            total_amount: total,
            status: 'active',
            reminder_count: 0,
          })
          .select()
          .single();

        if (error) throw error;
        cartId = newCart.id;
      }

      return { success: true, cartId };
    } catch (error: any) {
      logger.error('CartService.addItem error:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Remove item from cart
   */
  async removeItem(productId: string, variantId: string): Promise<boolean> {
    try {
      const { data: { session } } = await getSessionWithLock();
      
      if (!session?.user) {
        // Guest cart
        const items = this.getGuestCart();
        const filtered = items.filter(
          i => !(i.product_id === productId && i.variant_id === variantId)
        );
        this.setGuestCart(filtered);
        return true;
      }

      // Get current cart
      const { data: cart } = await supabase
        .from('carts')
        .select('*')
        .eq('user_id', session.user.id)
        .eq('status', 'active')
        .single();

      if (!cart) return false;

      const items = cart.items.filter(
        (i: CartItem) => !(i.product_id === productId && i.variant_id === variantId)
      );

      const total = items.reduce((sum: number, i: CartItem) => sum + (i.price * i.quantity), 0);

      const { error } = await supabase
        .from('carts')
        .update({
          items,
          total_amount: total,
          updated_at: new Date().toISOString(),
        })
        .eq('id', cart.id);

      if (error) throw error;
      return true;
    } catch (error) {
      logger.error('CartService.removeItem error:', error);
      return false;
    }
  }

  /**
   * Update item quantity
   */
  async updateQuantity(productId: string, variantId: string, quantity: number): Promise<boolean> {
    try {
      const { data: { session } } = await getSessionWithLock();
      
      if (!session?.user) {
        // Guest cart
        const items = this.getGuestCart();
        const item = items.find(
          i => i.product_id === productId && i.variant_id === variantId
        );

        if (item) {
          item.quantity = quantity;
          this.setGuestCart(items);
        }
        return true;
      }

      // Get current cart
      const { data: cart } = await supabase
        .from('carts')
        .select('*')
        .eq('user_id', session.user.id)
        .eq('status', 'active')
        .single();

      if (!cart) return false;

      const items = cart.items.map((i: CartItem) => {
        if (i.product_id === productId && i.variant_id === variantId) {
          return { ...i, quantity };
        }
        return i;
      });

      const total = items.reduce((sum: number, i: CartItem) => sum + (i.price * i.quantity), 0);

      const { error } = await supabase
        .from('carts')
        .update({
          items,
          total_amount: total,
          updated_at: new Date().toISOString(),
        })
        .eq('id', cart.id);

      if (error) throw error;
      return true;
    } catch (error) {
      logger.error('CartService.updateQuantity error:', error);
      return false;
    }
  }

  /**
   * Clear cart
   */
  async clearCart(): Promise<boolean> {
    try {
      const { data: { session } } = await getSessionWithLock();
      
      if (!session?.user) {
        this.setGuestCart([]);
        return true;
      }

      // Mark cart as converted instead of deleting
      const { error } = await supabase
        .from('carts')
        .update({ status: 'converted' })
        .eq('user_id', session.user.id)
        .eq('status', 'active');

      if (error) throw error;
      return true;
    } catch (error) {
      logger.error('CartService.clearCart error:', error);
      return false;
    }
  }

  /**
   * Sync guest cart to database after login
   */
  async syncGuestCartToUser(userId: string): Promise<boolean> {
    try {
      const guestItems = this.getGuestCart();
      if (guestItems.length === 0) return true;

      // Get existing user cart
      const { data: existingCart } = await supabase
        .from('carts')
        .select('*')
        .eq('user_id', userId)
        .eq('status', 'active')
        .limit(1)
        .single();

      const items = existingCart?.items || [];

      // Merge guest items
      for (const guestItem of guestItems) {
        const existingIndex = items.findIndex(
          (i: CartItem) => i.product_id === guestItem.product_id && i.variant_id === guestItem.variant_id
        );

        if (existingIndex >= 0) {
          items[existingIndex].quantity += guestItem.quantity;
        } else {
          items.push(guestItem);
        }
      }

      const total = items.reduce((sum: number, i: CartItem) => sum + (i.price * i.quantity), 0);

      if (existingCart?.id) {
        await supabase
          .from('carts')
          .update({
            items,
            total_amount: total,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existingCart.id);
      } else {
        await supabase
          .from('carts')
          .insert({
            user_id: userId,
            items,
            total_amount: total,
            status: 'active',
            reminder_count: 0,
          });
      }

      // Clear guest cart
      this.setGuestCart([]);
      return true;
    } catch (error) {
      logger.error('CartService.syncGuestCartToUser error:', error);
      return false;
    }
  }

  /**
   * Get cart statistics for admin/analytics
   */
  async getCartStats(): Promise<{
    totalCarts: number;
    activeCarts: number;
    abandonedCarts: number;
    averageCartValue: number;
  }> {
    try {
      const { data, error } = await supabase
        .from('carts')
        .select('status, total_amount');

      if (error) throw error;

      const totalCarts = data.length;
      const activeCarts = data.filter(c => c.status === 'active').length;
      const abandonedCarts = data.filter(c => c.status === 'abandoned').length;
      const totalValue = data.reduce((sum, c) => sum + (c.total_amount || 0), 0);
      const averageCartValue = totalCarts > 0 ? totalValue / totalCarts : 0;

      return {
        totalCarts,
        activeCarts,
        abandonedCarts,
        averageCartValue,
      };
    } catch (error) {
      logger.error('CartService.getCartStats error:', error);
      return {
        totalCarts: 0,
        activeCarts: 0,
        abandonedCarts: 0,
        averageCartValue: 0,
      };
    }
  }
}

export const cartService = new CartService();
export default cartService;
