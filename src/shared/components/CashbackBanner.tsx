import { Link } from "react-router-dom";
import { Gift, TrendingUp, Coins, ArrowRight, Sparkles } from "lucide-react";

export default function CashbackBanner() {
  return (
    <section id="cashback" className="py-4">
      <div className="container">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/10 dark:from-amber-900/20 dark:via-orange-900/20 dark:to-amber-900/20 border border-amber-200/50 dark:border-amber-800/50 p-6 sm:p-8">
          {/* Background decorations */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-amber-300/20 to-orange-300/20 dark:from-amber-500/10 dark:to-orange-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4" />
          
          <div className="relative flex flex-col lg:flex-row items-center gap-6">
            {/* Left - Icon & Title */}
            <div className="flex-1 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-amber-100 to-orange-100 dark:from-amber-800/50 dark:to-orange-800/50 border border-amber-300 dark:border-amber-700 mb-4">
                <Sparkles className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">Program Rewards</span>
              </div>
              
              <h2 className="font-heading text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mb-2">
                Dapatkan <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-500 to-orange-500">Cashback Coin</span> & Komisi Affiliate
              </h2>
              <p className="text-slate-600 dark:text-slate-400 text-sm max-w-xl">
                Setiap transaksi mendapat coin cashback hingga 5%. Ajak teman dan dapatkan komisi 10% dari setiap pembelian mereka.
              </p>
            </div>

            {/* Right - Stats & CTA */}
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="flex gap-3">
                <div className="text-center px-4 py-3 rounded-xl bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm border border-amber-200/50 dark:border-amber-800/50">
                  <div className="flex items-center justify-center gap-1 mb-1">
                    <Coins className="h-5 w-5 text-amber-500" />
                    <span className="text-xl font-bold text-slate-900 dark:text-white">5%</span>
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">Cashback</span>
                </div>
                <div className="text-center px-4 py-3 rounded-xl bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm border border-emerald-200/50 dark:border-emerald-800/50">
                  <div className="flex items-center justify-center gap-1 mb-1">
                    <TrendingUp className="h-5 w-5 text-emerald-500" />
                    <span className="text-xl font-bold text-slate-900 dark:text-white">10%</span>
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">Komisi</span>
                </div>
              </div>
              
              <Link
                to="/affiliate"
                className="group inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-white bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 transition-all shadow-lg shadow-amber-500/25 hover:shadow-xl hover:-translate-y-0.5"
              >
                <Gift className="h-5 w-5" />
                Daftar Affiliate Sekarang
                <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
