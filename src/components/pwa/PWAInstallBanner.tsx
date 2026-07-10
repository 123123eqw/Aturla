import { useState, useEffect } from 'react';
import { Download, X, Smartphone, Sparkles } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';

export function PWAInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // Check if already dismissed
    const dismissed = localStorage.getItem('pwa-banner-dismissed');
    if (dismissed) {
      setIsDismissed(true);
      return;
    }

    // Check if already installed
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
      return;
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsVisible(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // Check if app was installed
    window.addEventListener('appinstalled', () => {
      setIsInstalled(true);
      setIsVisible(false);
    });

    // Show banner after 3 seconds if on mobile
    const timer = setTimeout(() => {
      if (!isInstalled && !dismissed && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
        setIsVisible(true);
      }
    }, 3000);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      clearTimeout(timer);
    };
  }, [isInstalled]);

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    
    if (outcome === 'accepted') {
      setIsInstalled(true);
    }
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setIsVisible(false);
    setIsDismissed(true);
    localStorage.setItem('pwa-banner-dismissed', 'true');
  };

  if (!isVisible || isInstalled || isDismissed) return null;

  return (
    <div className="fixed top-16 left-0 right-0 z-40 px-4 sm:px-6 animate-in slide-in-from-top-2 duration-300">
      <div className="max-w-4xl mx-auto">
        <div className="bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 rounded-2xl shadow-2xl overflow-hidden">
          <div className="relative px-4 py-3 sm:px-6 sm:py-4">
            {/* Close button */}
            <button
              onClick={handleDismiss}
              className="absolute top-2 right-2 p-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white transition-colors"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              {/* Icon */}
              <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center">
                <Smartphone className="w-6 h-6 text-white" />
              </div>

              {/* Text */}
              <div className="flex-1 text-center sm:text-left">
                <h3 className="text-white font-semibold text-sm sm:text-base flex items-center justify-center sm:justify-start gap-2">
                  <Sparkles className="w-4 h-4 text-yellow-300" />
                  Install Zuxop App
                </h3>
                <p className="text-white/80 text-xs sm:text-sm mt-0.5">
                  Akses lebih cepat & dapatkan notifikasi promo eksklusif langsung ke perangkat Anda.
                </p>
              </div>

              {/* CTA Button */}
              <Button
                onClick={handleInstall}
                className="bg-white text-violet-600 hover:bg-white/90 font-semibold px-4 py-2 rounded-xl shadow-lg flex items-center gap-2 text-sm"
              >
                <Download className="w-4 h-4" />
                Install Now
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default PWAInstallBanner;
