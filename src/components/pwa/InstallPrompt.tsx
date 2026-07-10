import { useState, useEffect } from 'react';
import { X, Download } from 'lucide-react';
import { usePWA } from '@/hooks/usePWA';

export function InstallPrompt() {
  const { isInstallable, isInstalled, promptInstall, dismissInstall, shouldShowInstallPrompt } = usePWA();
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    // Check session dismiss
    const dismissed = sessionStorage.getItem('pwa-install-dismissed');
    if (dismissed === 'true') return;

    if (!shouldShowInstallPrompt()) return;

    // Show after 3 seconds
    const timer = setTimeout(() => {
      setShowBanner(true);
    }, 3000);

    return () => clearTimeout(timer);
  }, [shouldShowInstallPrompt]);

  const handleInstall = async () => {
    const success = await promptInstall();
    if (success) {
      setShowBanner(false);
    }
  };

  const handleDismiss = () => {
    setShowBanner(false);
    sessionStorage.setItem('pwa-install-dismissed', 'true');
    dismissInstall();
  };

  if (!showBanner || !isInstallable || isInstalled) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 safe-area-bottom animate-in slide-in-from-bottom duration-300">
      <div className="mx-2 mb-2 sm:mx-4 sm:mb-4 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl shadow-2xl shadow-black/20">
        <div className="flex items-center gap-3 px-3 py-2.5 sm:px-4 sm:py-3">
          {/* App Icon */}
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#685AFF] to-[#574AE2] flex items-center justify-center flex-shrink-0">
            <img src="/icons/icon-96x96.png" alt="Zuxop" className="w-7 h-7 rounded-lg" loading="lazy" decoding="async" width={28} height={28} />
          </div>

          {/* Text */}
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-gray-900 dark:text-white text-sm leading-tight">
              Install Zuxop App
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 leading-tight mt-0.5">
              Akses cepat & notifikasi promo
            </p>
          </div>

          {/* Install Button */}
          <button
            onClick={handleInstall}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#685AFF] text-white text-xs font-semibold hover:bg-[#574AE2] transition-colors flex-shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Install
          </button>

          {/* Close Button */}
          <button
            onClick={handleDismiss}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors flex-shrink-0"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default InstallPrompt;
