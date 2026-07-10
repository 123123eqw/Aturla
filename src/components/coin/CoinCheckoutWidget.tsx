import { memo } from 'react';
import { Coins, Info, Sparkles } from 'lucide-react';
import { formatCoin } from '@/hooks/useCoin';
import { formatPrice } from '@/data/products';

interface CoinCheckoutWidgetProps {
  usableCoins: number;
  maxCoinUsable: number;
  effectiveMax: number;
  coinUsed: number;
  coinInput: number;
  useCoins: boolean;
  finalPrice: number;
  subtotal: number;
  discount: number;
  cashbackEstimate?: number;
  loading?: boolean;
  onToggle: (enabled: boolean) => void;
  onAmountChange: (amount: number) => void;
  onUseMax: () => void;
}

export const CoinCheckoutWidget = memo(function CoinCheckoutWidget({
  usableCoins,
  maxCoinUsable,
  effectiveMax,
  coinUsed,
  coinInput,
  useCoins,
  finalPrice,
  subtotal,
  discount,
  cashbackEstimate = 0,
  loading = false,
  onToggle,
  onAmountChange,
  onUseMax,
}: CoinCheckoutWidgetProps) {
  if (loading) {
    return (
      <div className="bg-amber-50/50 dark:bg-amber-900/10 border border-amber-200/50 dark:border-amber-800/30 rounded-xl p-4 animate-pulse">
        <div className="h-4 w-32 bg-amber-200 dark:bg-amber-800 rounded mb-2" />
        <div className="h-6 w-24 bg-amber-200 dark:bg-amber-800 rounded" />
      </div>
    );
  }

  // Don't show if user has no coins
  if (usableCoins <= 0) {
    return null;
  }

  return (
    <div className="space-y-3">
      {/* ZUX Coin Toggle */}
      <div className="bg-gradient-to-r from-amber-50 to-yellow-50 dark:from-amber-900/15 dark:to-yellow-900/10 border border-amber-200 dark:border-amber-800/50 rounded-xl p-4">
        {/* Toggle Header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-800/40 flex items-center justify-center">
              <Coins className="w-3.5 h-3.5 text-amber-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground font-heading">Gunakan ZUX Coin</p>
              <p className="text-[10px] text-muted-foreground">
                Tersedia: <span className="font-bold text-amber-600">{formatCoin(usableCoins)}</span> (1 Coin = Rp1)
              </p>
            </div>
          </div>
          
          {/* Toggle Switch */}
          <button
            onClick={() => onToggle(!useCoins)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
              useCoins ? 'bg-amber-500' : 'bg-gray-200 dark:bg-slate-700'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                useCoins ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Coin Input (shown when toggled on) */}
        {useCoins && (
          <div className="space-y-2 pt-2 border-t border-amber-200/50 dark:border-amber-800/30">
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={effectiveMax}
                value={coinInput}
                onChange={(e) => onAmountChange(Number(e.target.value))}
                className="flex-1 h-10 px-3 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-800 text-foreground text-sm font-mono focus:ring-2 focus:ring-amber-400 focus:border-transparent outline-none"
                placeholder="Jumlah coin"
              />
              <button
                onClick={onUseMax}
                className="h-10 px-3 rounded-lg bg-amber-500 text-white text-xs font-bold hover:bg-amber-600 transition-colors whitespace-nowrap"
              >
                MAX
              </button>
            </div>
            
            {/* Info */}
            <div className="flex items-start gap-1.5 text-[11px] text-amber-700 dark:text-amber-400">
              <Info className="w-3 h-3 shrink-0 mt-0.5" />
              <span>
                Maks. penggunaan: <strong>{formatCoin(maxCoinUsable)} coin</strong> (20% dari harga).
                {effectiveMax < maxCoinUsable && (
                  <> Saldo Anda: <strong>{formatCoin(usableCoins)} coin</strong></>
                )}
              </span>
            </div>

            {/* Savings Display */}
            {coinUsed > 0 && (
              <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800/40 rounded-lg px-3 py-2 flex items-center justify-between">
                <span className="text-xs text-green-700 dark:text-green-400">Hemat dengan ZUX Coin</span>
                <span className="text-sm font-bold text-green-600">-{formatPrice(coinUsed)}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Cashback Estimate */}
      {cashbackEstimate > 0 && (
        <div className="bg-gradient-to-r from-violet-50 to-indigo-50 dark:from-violet-900/15 dark:to-indigo-900/10 border border-violet-200 dark:border-violet-800/50 rounded-xl px-4 py-3 flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-violet-100 dark:bg-violet-800/40 flex items-center justify-center shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-violet-600" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-violet-700 dark:text-violet-300">
              Dapatkan {formatCoin(cashbackEstimate)} ZUX Coin
            </p>
            <p className="text-[10px] text-violet-600/70 dark:text-violet-400/60">
              Cashback setelah pembayaran berhasil
            </p>
          </div>
        </div>
      )}
    </div>
  );
});

export default CoinCheckoutWidget;
