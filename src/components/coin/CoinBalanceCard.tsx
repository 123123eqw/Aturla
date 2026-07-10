import { memo } from 'react';
import { Coins, AlertTriangle, TrendingUp, Lock, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatCoin } from '@/hooks/useCoin';

interface CoinBalanceCardProps {
  balance: number;
  usable: number;
  reserved: number;
  expiring7d: number;
  loading?: boolean;
  compact?: boolean;
}

export const CoinBalanceCard = memo(function CoinBalanceCard({
  balance,
  usable,
  reserved,
  expiring7d,
  loading = false,
  compact = false,
}: CoinBalanceCardProps) {
  if (loading) {
    return (
      <div className="bg-gradient-to-br from-amber-50 to-yellow-50 dark:from-amber-900/20 dark:to-yellow-900/10 border border-amber-200 dark:border-amber-800/50 rounded-2xl p-4 animate-pulse">
        <div className="h-4 w-24 bg-amber-200 dark:bg-amber-800 rounded mb-3" />
        <div className="h-8 w-32 bg-amber-200 dark:bg-amber-800 rounded mb-2" />
        <div className="h-3 w-20 bg-amber-200 dark:bg-amber-800 rounded" />
      </div>
    );
  }

  if (compact) {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50">
        <Coins className="w-4 h-4 text-amber-600" />
        <span className="text-sm font-bold text-amber-700 dark:text-amber-400">
          {formatCoin(usable)}
        </span>
        <span className="text-xs text-amber-600/70">ZUX</span>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-amber-50 to-yellow-50 dark:from-amber-900/20 dark:to-yellow-900/10 border border-amber-200 dark:border-amber-800/50 rounded-2xl p-5 relative overflow-hidden">
      {/* Decorative */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-amber-200/20 dark:bg-amber-600/10 rounded-full -translate-y-1/2 translate-x-1/2" />
      
      {/* Header */}
      <div className="flex items-center justify-between mb-3 relative">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-800/40 flex items-center justify-center">
            <Coins className="w-4 h-4 text-amber-600" />
          </div>
          <span className="text-sm font-semibold text-amber-800 dark:text-amber-300">ZUX Coin</span>
        </div>
        <Link 
          to="/dashboard/coins"
          className="text-xs text-amber-600 hover:text-amber-700 flex items-center gap-1"
        >
          Riwayat <ChevronRight className="w-3 h-3" />
        </Link>
      </div>

      {/* Balance */}
      <div className="relative mb-4">
        <p className="text-3xl font-bold text-amber-800 dark:text-amber-200 font-heading">
          {formatCoin(balance)}
        </p>
        <p className="text-xs text-amber-600/70 mt-0.5">1 Coin = Rp1</p>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white/60 dark:bg-slate-800/40 rounded-xl p-2.5">
          <div className="flex items-center gap-1.5 mb-1">
            <TrendingUp className="w-3 h-3 text-green-600" />
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Tersedia</span>
          </div>
          <p className="text-sm font-bold text-foreground">{formatCoin(usable)}</p>
        </div>

        <div className="bg-white/60 dark:bg-slate-800/40 rounded-xl p-2.5">
          <div className="flex items-center gap-1.5 mb-1">
            <Lock className="w-3 h-3 text-blue-600" />
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Direservasi</span>
          </div>
          <p className="text-sm font-bold text-foreground">{formatCoin(reserved)}</p>
        </div>
      </div>

      {/* Expiring Warning */}
      {expiring7d > 0 && (
        <div className="mt-3 flex items-center gap-2 text-xs bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/50 rounded-lg px-3 py-2">
          <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0" />
          <span className="text-red-700 dark:text-red-400">
            <strong>{formatCoin(expiring7d)} coin</strong> akan kadaluarsa dalam 7 hari
          </span>
        </div>
      )}
    </div>
  );
});

export default CoinBalanceCard;
