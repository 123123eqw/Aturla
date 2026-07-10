import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Coins, ArrowUpCircle, ArrowDownCircle, Clock, Lock, Sparkles, ChevronLeft, ChevronRight, AlertTriangle, Gift } from 'lucide-react';
import { useAuth } from '@/features/auth';
import { useCoinBalance, useCoinHistory, formatCoin } from '@/hooks/useCoin';
import { CoinBalanceCard } from '@/components/coin/CoinBalanceCard';
import { useTranslation } from 'react-i18next';

const TYPE_LABELS: Record<string, { label: string; color: string; icon: typeof Coins }> = {
  earn: { label: 'Cashback', color: 'text-green-600 bg-green-50 dark:bg-green-900/20', icon: ArrowUpCircle },
  bonus: { label: 'Bonus', color: 'text-violet-600 bg-violet-50 dark:bg-violet-900/20', icon: Gift },
  reserve: { label: 'Direservasi', color: 'text-blue-600 bg-blue-50 dark:bg-blue-900/20', icon: Lock },
  spend: { label: 'Digunakan', color: 'text-red-600 bg-red-50 dark:bg-red-900/20', icon: ArrowDownCircle },
  release: { label: 'Dirilis', color: 'text-amber-600 bg-amber-50 dark:bg-amber-900/20', icon: Sparkles },
  expire: { label: 'Kadaluarsa', color: 'text-gray-500 bg-gray-50 dark:bg-gray-900/20', icon: Clock },
  refund: { label: 'Refund', color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20', icon: ArrowUpCircle },
};

export default function DashboardCoins() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const { balance, usableBalance, reservedBalance, totalBalance, expiring7d, loading: balanceLoading } = useCoinBalance(user?.id);
  const { transactions, total, page, totalPages, loading: historyLoading, setPage } = useCoinHistory(user?.id);

  return (
    <>
      <Helmet>
        <title>ZUX Coin - Dashboard</title>
      </Helmet>

      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="font-heading text-2xl font-bold text-foreground">{t('coin.title')}</h1>
          <p className="text-sm text-muted-foreground mt-1">{t('dashboardCoins.subtitle')}</p>
        </div>

        {/* Balance Card */}
        <CoinBalanceCard
          balance={totalBalance}
          usable={usableBalance}
          reserved={reservedBalance}
          expiring7d={expiring7d}
          loading={balanceLoading}
        />

        {/* Info Banner */}
        <div className="bg-gradient-to-r from-amber-50 to-yellow-50 dark:from-amber-900/10 dark:to-yellow-900/5 border border-amber-200 dark:border-amber-800/40 rounded-xl px-4 py-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
            <div className="text-xs text-amber-800 dark:text-amber-300 space-y-1">
              <p><strong>{t('dashboardCoins.howToUse')}</strong></p>
              <ul className="list-disc pl-4 space-y-0.5 text-amber-700 dark:text-amber-400">
                <li>{t('dashboardCoins.coinValue')}</li>
                <li>{t('dashboardCoins.maxCheckout')}</li>
                <li>{t('dashboardCoins.expiry')}</li>
                <li>{t('dashboardCoins.earnFromPurchase')}</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Transaction History */}
        <div>
          <h2 className="font-heading text-lg font-semibold text-foreground mb-3">{t('dashboard.transactionHistory')}</h2>
          
          {historyLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="bg-card rounded-xl border border-border p-4 animate-pulse">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gray-200 dark:bg-slate-700" />
                    <div className="flex-1">
                      <div className="h-4 w-24 bg-gray-200 dark:bg-slate-700 rounded mb-1" />
                      <div className="h-3 w-32 bg-gray-200 dark:bg-slate-700 rounded" />
                    </div>
                    <div className="h-5 w-16 bg-gray-200 dark:bg-slate-700 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : transactions.length === 0 ? (
            <div className="text-center py-12 bg-card rounded-xl border border-border">
              <Coins className="w-12 h-12 mx-auto text-muted-foreground/30 mb-3" />
              <p className="text-muted-foreground">{t('dashboardCoins.noHistory')}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {transactions.map((tx) => {
                const typeInfo = TYPE_LABELS[tx.type] || TYPE_LABELS.earn;
                const Icon = typeInfo.icon;
                const isPositive = ['earn', 'bonus', 'release', 'refund'].includes(tx.type);

                return (
                  <div key={tx.id} className="bg-card rounded-xl border border-border p-4 hover:border-border/80 transition-colors">
                    <div className="flex items-center gap-3">
                      {/* Icon */}
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${typeInfo.color}`}>
                        <Icon className="w-5 h-5" />
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">{typeInfo.label}</span>
                          {tx.expired_at && (
                            <span className="text-[10px] text-muted-foreground">
                              exp: {new Date(tx.expired_at).toLocaleDateString('id-ID')}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {tx.description || `${typeInfo.label} - ${tx.reference_type || 'system'}`}
                        </p>
                        <p className="text-[10px] text-muted-foreground/60 mt-0.5">
                          {new Date(tx.created_at).toLocaleDateString('id-ID', { 
                            day: 'numeric', month: 'short', year: 'numeric', 
                            hour: '2-digit', minute: '2-digit' 
                          })}
                        </p>
                      </div>

                      {/* Amount */}
                      <div className="text-right shrink-0">
                        <p className={`text-sm font-bold ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
                          {isPositive ? '+' : '-'}{formatCoin(tx.amount)}
                        </p>
                        <p className="text-[10px] text-muted-foreground/60 mt-0.5">
                          Saldo: {formatCoin(tx.balance_after)}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 mt-4">
              <button
                onClick={() => setPage(Math.max(0, page - 1))}
                disabled={page === 0}
                className="p-2 rounded-lg border border-border hover:bg-muted disabled:opacity-30 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm text-muted-foreground">
                {page + 1} / {totalPages}
              </span>
              <button
                onClick={() => setPage(Math.min(totalPages - 1, page + 1))}
                disabled={page >= totalPages - 1}
                className="p-2 rounded-lg border border-border hover:bg-muted disabled:opacity-30 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
