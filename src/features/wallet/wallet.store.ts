import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface WalletTransaction {
  id: string;
  type: 'credit' | 'debit' | 'withdrawal';
  amount: number;
  description: string;
  createdAt: string;
}

interface WalletState {
  balance: number;
  transactions: WalletTransaction[];
  addTransaction: (transaction: Omit<WalletTransaction, 'id' | 'createdAt'>) => void;
  getBalance: () => number;
  resetWallet: () => void;
}

export const useWalletStore = create<WalletState>()(
  persist(
    (set, get) => ({
      balance: 0,
      transactions: [],
      
      addTransaction: (transaction) => {
        const newTransaction: WalletTransaction = {
          ...transaction,
          id: Date.now().toString(),
          createdAt: new Date().toISOString(),
        };
        
        set((state) => {
          const newBalance = transaction.type === 'credit' 
            ? state.balance + transaction.amount
            : state.balance - transaction.amount;
            
          return {
            balance: Math.max(0, newBalance),
            transactions: [...state.transactions, newTransaction],
          };
        });
      },
      
      getBalance: () => get().balance,
      
      resetWallet: () => {
        set({ balance: 0, transactions: [] });
      },
    }),
    {
      name: 'zuxop-wallet',
    }
  )
);
