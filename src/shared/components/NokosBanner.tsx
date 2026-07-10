import { Link } from "react-router-dom";
import { Smartphone, Globe, Zap, ArrowRight, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";

export default function NokosBanner() {
  const { t } = useTranslation();

  return (
    <section id="nokos" className="py-2">
      <div className="container">
        <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-violet-500/10 via-purple-500/10 to-violet-500/10 dark:from-violet-900/20 dark:via-purple-900/20 dark:to-violet-900/20 border border-violet-200/50 dark:border-violet-800/50 p-3 sm:p-4">
          {/* Background decorations */}
          <div className="absolute top-0 right-0 w-48 h-48 bg-gradient-to-br from-violet-300/20 to-purple-300/20 dark:from-violet-500/10 dark:to-purple-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4" />
          
          {/* Desktop Layout */}
          <div className="hidden lg:flex relative items-center gap-6">
            {/* Left - Icon & Title */}
            <div className="flex-1 text-left">
              <div className="inline-flex items-center gap-2 px-2 py-0.5 rounded-full bg-gradient-to-r from-violet-100 to-purple-100 dark:from-violet-800/50 dark:to-purple-800/50 border border-violet-300 dark:border-violet-700 mb-2">
                <Sparkles className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                <span className="text-xs font-semibold text-violet-800 dark:text-violet-300">{t('nokosBanner.badge', 'Nomor Virtual')}</span>
              </div>
              
              <h2 className="font-heading text-lg sm:text-xl font-bold text-slate-900 dark:text-white mb-1">
                {t('nokosBanner.title1', 'Beli ')} <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-500 to-indigo-500">{t('nokosBanner.titleHighlight', 'Nomor Virtual OTP')}</span> {t('nokosBanner.title2', ' Murah & Instan')}
              </h2>
              <p className="text-slate-600 dark:text-slate-400 text-xs max-w-lg">
                {t('nokosBanner.desc', 'Dapatkan nomor virtual untuk verifikasi WhatsApp, Telegram, Google, dan 500+ platform lainnya. Proses otomatis!')}
              </p>
            </div>

            {/* Right - Stats & CTA */}
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <div className="flex gap-3">
                <div className="text-center px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm border border-violet-200/50 dark:border-violet-800/50">
                  <div className="flex items-center justify-center gap-1 mb-1">
                    <Zap className="h-4 w-4 text-violet-500" />
                    <span className="text-lg font-bold text-violet-600 dark:text-violet-400">Rp 2K</span>
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">{t('nokosBanner.startsFrom', 'Mulai Dari')}</span>
                </div>
                <div className="text-center px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm border border-emerald-200/50 dark:border-emerald-800/50">
                  <div className="flex items-center justify-center gap-1 mb-1">
                    <Globe className="h-4 w-4 text-emerald-500" />
                    <span className="text-lg font-bold text-slate-900 dark:text-white">180+</span>
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">{t('nokosBanner.countries', 'Negara')}</span>
                </div>
              </div>
              
              <Link
                to="/nokos"
                className="group inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-white bg-gradient-to-r from-violet-500 to-indigo-500 hover:from-violet-600 hover:to-indigo-600 transition-all shadow-lg shadow-violet-500/25 hover:shadow-xl hover:-translate-y-0.5"
              >
                <Smartphone className="h-4 w-4" />
                {t('nokosBanner.buyButton', 'Beli Nomor Virtual')}
                <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>
          </div>

          {/* Mobile/Tablet Layout - Compact */}
          <div className="lg:hidden relative flex flex-col sm:flex-row items-center gap-3">
            {/* Left - Icon & Title */}
            <div className="flex-1 flex items-center gap-2 text-center sm:text-left">
              <div className="hidden sm:flex shrink-0 w-10 h-10 rounded-lg bg-gradient-to-br from-violet-500 to-indigo-500 items-center justify-center">
                <Smartphone className="h-5 w-5 text-white" />
              </div>
              <div className="text-center sm:text-left">
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-gradient-to-r from-violet-100 to-purple-100 dark:from-violet-800/50 dark:to-purple-800/50 border border-violet-300 dark:border-violet-700 mb-1">
                  <Sparkles className="h-3 w-3 text-violet-600 dark:text-violet-400" />
                  <span className="text-[10px] font-semibold text-violet-800 dark:text-violet-300">{t('nokosBanner.badge', 'Nomor Virtual')}</span>
                </div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-tight">
                  {t('nokosBanner.title1', 'Beli ')} <span className="text-violet-600 dark:text-violet-400">{t('nokosBanner.titleHighlight', 'Nomor Virtual OTP')}</span> {t('nokosBanner.title2', ' Murah & Instan')}
                </h2>
                <p className="text-slate-500 dark:text-slate-400 text-[10px] sm:text-xs mt-1 leading-snug">
                  {t('nokosBanner.mobileDesc', 'Nomor virtual untuk verifikasi WhatsApp, Telegram, Google, FB & 500+ platform lainnya. Harga mulai Rp 2.000, proses instan!')}
                </p>
              </div>
            </div>

            {/* Right - Stats & CTA */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-white/60 dark:bg-slate-800/60 border border-violet-200/50 dark:border-violet-800/50">
                  <Zap className="h-2.5 w-2.5 text-violet-500" />
                  <span className="font-semibold text-violet-600 dark:text-violet-400">Rp 2K</span>
                </span>
                <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-white/60 dark:bg-slate-800/60 border border-emerald-200/50 dark:border-emerald-800/50">
                  <Globe className="h-2.5 w-2.5 text-emerald-500" />
                  <span className="font-semibold text-slate-700 dark:text-slate-300">180+</span>
                </span>
              </div>
              
              <Link
                to="/nokos"
                className="group inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-semibold text-xs text-white bg-gradient-to-r from-violet-500 to-indigo-500 hover:from-violet-600 hover:to-indigo-600 transition-all shadow-md shadow-violet-500/20 hover:shadow-lg hover:-translate-y-0.5 whitespace-nowrap"
              >
                {t('nokosBanner.buyNow', 'Beli Sekarang')}
                <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
