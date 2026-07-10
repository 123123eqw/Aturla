import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { LocalOrder } from '@/shared/types';

interface CheckoutState {
  orders: LocalOrder[];
  addOrder: (order: Omit<LocalOrder, 'id' | 'createdAt'>) => void;
  getOrderById: (id: string) => LocalOrder | undefined;
  updateOrderStatus: (id: string, status: LocalOrder['status']) => void;
}

export const useCheckoutStore = create<CheckoutState>()(
  persist(
    (set, get) => ({
      orders: [],
      
      addOrder: (order) => {
        const newOrder: LocalOrder = {
          ...order,
          id: Date.now().toString(),
          createdAt: new Date().toISOString(),
        };
        set((state) => ({
          orders: [...state.orders, newOrder],
        }));
      },
      
      getOrderById: (id) => {
        return get().orders.find((order) => order.id === id);
      },
      
      updateOrderStatus: (id, status) => {
        set((state) => ({
          orders: state.orders.map((order) =>
            order.id === id ? { ...order, status } : order
          ),
        }));
      },
    }),
    {
      name: 'zuxop-orders',
    }
  )
);
