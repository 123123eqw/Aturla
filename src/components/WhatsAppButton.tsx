import { useState, useEffect } from "react";
import { MessageCircle, X, Clock, ChevronRight } from "lucide-react";

interface WhatsAppButtonProps {
  phoneNumber?: string;
  message?: string;
  position?: "bottom-right" | "bottom-left";
}

const DEFAULT_PHONE = import.meta.env.VITE_WHATSAPP_NUMBER || "6281234567890";
const DEFAULT_MESSAGE = import.meta.env.VITE_WHATSAPP_MESSAGE || "Halo Zuxop Store! Saya ingin bertanya tentang produk Anda.";

export default function WhatsAppButton({
  phoneNumber = DEFAULT_PHONE,
  message = DEFAULT_MESSAGE,
  position = "bottom-right",
}: WhatsAppButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  // Show button after scroll
  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY;
      setIsVisible(scrollY > 300);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleWhatsAppClick = () => {
    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/${phoneNumber}?text=${encodedMessage}`;
    window.open(whatsappUrl, "_blank");
    setIsOpen(false);
  };

  const positionClasses = position === "bottom-right"
    ? "right-4 sm:right-6"
    : "left-4 sm:left-6";

  if (isDismissed) return null;

  return (
    <>
      {/* Main Button - Positioned above bottom nav */}
      <div
        className={`fixed bottom-[10rem] sm:bottom-32 ${positionClasses} z-50 flex flex-col items-end gap-3 transition-all duration-500 ${
          isVisible ? "translate-y-0 opacity-100" : "translate-y-20 opacity-0"
        }`}
      >
        {/* Quick Actions Menu */}
        {isOpen && (
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl p-3 mb-2 animate-in slide-in-from-bottom-2 fade-in duration-200 border border-gray-100 dark:border-gray-700">
            <div className="space-y-2 min-w-[200px]">
              <button
                onClick={handleWhatsAppClick}
                className="w-full flex items-center gap-3 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors group"
              >
                <MessageCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <span className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                  Chat WhatsApp
                </span>
                <ChevronRight className="h-4 w-4 text-emerald-400 ml-auto group-hover:translate-x-1 transition-transform" />
              </button>
              
              <a
                href="/faq"
                className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors group"
              >
                <div className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center">
                  <span className="text-xs text-blue-600 dark:text-blue-400">?</span>
                </div>
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Lihat FAQ
                </span>
                <ChevronRight className="h-4 w-4 text-gray-400 ml-auto group-hover:translate-x-1 transition-transform" />
              </a>

              <div className="pt-2 border-t border-gray-100 dark:border-gray-700">
                <p className="text-xs text-gray-500 dark:text-gray-400 px-3">
                  <Clock className="h-3 w-3 inline mr-1" />
                  Respon dalam 5-15 menit
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Main WhatsApp Button Container */}
        <div className="relative">
          {/* Dismiss Button (X) */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsDismissed(true);
            }}
            className="absolute -top-1.5 -right-1.5 z-10 w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-gray-600 text-white flex items-center justify-center shadow-md hover:bg-gray-700 transition-colors"
            aria-label="Tutup tombol WhatsApp"
          >
            <X className="h-3.5 w-3.5" />
          </button>

          <button
            onClick={() => isOpen ? setIsOpen(false) : handleWhatsAppClick()}
            onContextMenu={(e) => {
              e.preventDefault();
              setIsOpen(!isOpen);
            }}
            className="group relative flex items-center justify-center w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 shadow-lg shadow-emerald-500/30 hover:shadow-xl hover:shadow-emerald-500/40 hover:scale-110 transition-all duration-300"
            aria-label="Chat on WhatsApp"
          >
            {/* Pulse Animation */}
            <span className="absolute inset-0 rounded-full bg-emerald-500 animate-ping opacity-20" />

            {/* Icon */}
            <MessageCircle className="h-6 w-6 sm:h-8 sm:w-8 text-white fill-white" />

            {/* Online Indicator */}
            <span className="absolute top-0 right-0 w-3.5 h-3.5 sm:w-4 sm:h-4 bg-green-400 border-2 border-white dark:border-gray-900 rounded-full" />
          </button>
        </div>
      </div>
    </>
  );
}
