import { useState, useEffect } from 'react';
import { X, Download, Smartphone, Star } from 'lucide-react';
import { usePWA } from '@/hooks/usePWA';

export function PWAInstallFooter() {
  const { isInstallable, isInstalled, promptInstall, dismissInstall, shouldShowInstallPrompt } = usePWA();
  const [isVisible, setIsVisible] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    // Check if user has dismissed this session
    const sessionDismissed = sessionStorage.getItem('pwa-footer-dismissed');
    if (sessionDismissed === 'true') {
      setIsDismissed(true);
      return;
    }

    // Show after delay if installable
    if (isInstallable && !isInstalled && shouldShowInstallPrompt()) {
      const timer = setTimeout(() => {
        setIsVisible(true);
      }, 5000); // Show after 5 seconds
      return () => clearTimeout(timer);
    }
  }, [isInstallable, isInstalled, shouldShowInstallPrompt]);

  const handleInstall = async () => {
    const success = await promptInstall();
    if (success) {
      setIsVisible(false);
    }
  };

  const handleDismiss = () => {
    setIsVisible(false);
    setIsDismissed(true);
    sessionStorage.setItem('pwa-footer-dismissed', 'true');
    dismissInstall();
  };

  if (!isVisible || isDismissed || !isInstallable || isInstalled) return null;

  return (
    <div className="sticky top-16 z-40 bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 shadow-[0_4px_20px_rgba(0,0,0,0.1)] animate-in slide-in-from-top duration-300">
      <div className="container mx-auto px-4 py-3">
        <div className="flex items-center justify-between gap-4">
          {/* Left side - Info */}
          <div className="flex items-center gap-3 flex-1 min-w-0">
            {/* App Icon */}
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#685AFF] to-[#574AE2] flex items-center justify-center shadow-md flex-shrink-0">
              <Smartphone className="w-6 h-6 text-white" />
            </div>

            {/* Text */}
            <div className="min-w-0">
              <h3 className="font-semibold text-gray-900 dark:text-white text-sm truncate">
                Install Zuxop Store App
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                Akses lebih cepat, notifikasi promo, dan fitur eksklusif
              </p>
            </div>
          </div>

          {/* Right side - Actions */}
          <div className="flex items-center gap-2 flex-shrink-0">
            {/* Stars rating */}
            <div className="hidden sm:flex items-center gap-0.5 mr-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star key={star} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              ))}
            </div>

            {/* Install Button */}
            <button
              onClick={handleInstall}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#685AFF] text-white text-sm font-semibold hover:bg-[#574AE2] transition-colors shadow-sm"
            >
              <Download className="w-4 h-4" />
              Install
            </button>

            {/* Close Button */}
            <button
              onClick={handleDismiss}
              className="p-2 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Tutup"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default PWAInstallFooter;
