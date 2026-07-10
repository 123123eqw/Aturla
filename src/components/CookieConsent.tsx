import { useState, useEffect } from "react";
import { Cookie, X, ShieldCheck, ChevronRight } from "lucide-react";

type ConsentState = "pending" | "accepted" | "rejected";

const STORAGE_KEY = "zuxop_cookie_consent_v1";

export default function CookieConsent() {
  const [consent, setConsent] = useState<ConsentState>("pending");
  const [visible, setVisible] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY) as ConsentState | null;
    if (!stored) {
      setVisible(true);
    } else {
      setConsent(stored);
      if (stored === "accepted") {
        loadAnalytics();
      }
    }
  }, []);

  const handleAccept = () => {
    localStorage.setItem(STORAGE_KEY, "accepted");
    setConsent("accepted");
    setVisible(false);
    loadAnalytics();
  };

  const handleReject = () => {
    localStorage.setItem(STORAGE_KEY, "rejected");
    setConsent("rejected");
    setVisible(false);
  };

  const handleDismiss = () => {
    setVisible(false);
  };

  const loadAnalytics = () => {
    // Analytics loaded only after consent
    // Vercel Analytics already loaded via component, no extra action needed
    window.dispatchEvent(new CustomEvent("cookie-consent-accepted"));
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Pengaturan Cookie"
      className="fixed bottom-0 left-0 right-0 z-[9999] animate-in slide-in-from-bottom duration-500"
    >
      <div className="mx-auto max-w-5xl px-4 pb-4 pt-2">
        <div className="rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-gray-900 shadow-2xl shadow-black/10 overflow-hidden">
          {/* Main content */}
          <div className="p-5">
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <Cookie className="w-6 h-6 text-primary" />
              </div>

              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-foreground text-sm mb-1">
                  Pengaturan Privasi & Cookie
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed mb-3">
                  Kami menggunakan cookie untuk meningkatkan pengalaman Anda, menganalisis traffic,
                  dan menyimpan preferensi. Dengan melanjutkan, Anda menyetujui{" "}
                  <a
                    href="/kebijakan-privasi"
                    className="text-primary underline underline-offset-2 hover:text-primary/80 transition-colors"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Kebijakan Privasi
                  </a>{" "}
                  kami sesuai UU PDP No. 27 Tahun 2022.
                </p>

                {showDetails && (
                  <div className="mb-3 rounded-xl bg-gray-50 dark:bg-gray-800/50 p-4 text-xs text-muted-foreground space-y-2">
                    <div className="flex items-start gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <strong className="text-foreground">Cookie Esensial:</strong>{" "}
                        Diperlukan untuk fungsi situs (login, cart, session).
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <ShieldCheck className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <strong className="text-foreground">Cookie Analitik:</strong>{" "}
                        Membantu kami memahami bagaimana pengguna berinteraksi dengan situs.
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <ShieldCheck className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <strong className="text-foreground">Cookie Preferensi:</strong>{" "}
                        Menyimpan bahasa, tema, dan preferensi Anda.
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleAccept}
                    className="px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary/90 transition-colors shadow-sm"
                  >
                    Terima Semua
                  </button>
                  <button
                    onClick={handleReject}
                    className="px-5 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 text-foreground text-xs font-medium hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                  >
                    Tolak Non-Esensial
                  </button>
                  <button
                    onClick={() => setShowDetails(!showDetails)}
                    className="px-3 py-2.5 text-muted-foreground text-xs hover:text-foreground transition-colors flex items-center gap-1"
                  >
                    {showDetails ? "Sembunyikan Detail" : "Lihat Detail"}
                    <ChevronRight
                      className={`w-3.5 h-3.5 transition-transform ${showDetails ? "rotate-90" : ""}`}
                    />
                  </button>
                </div>
              </div>

              <button
                onClick={handleDismiss}
                className="flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                aria-label="Tutup banner"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Bottom bar - legal reference */}
          <div className="px-5 py-2.5 bg-gray-50 dark:bg-gray-800/50 border-t border-gray-100 dark:border-white/5">
            <p className="text-[10px] text-muted-foreground text-center">
              Sesuai UU Perlindungan Data Pribadi No. 27 Tahun 2022. Anda dapat mengubah preferensi
              kapan saja di halaman{" "}
              <a
                href="/kebijakan-privasi"
                className="underline underline-offset-2 hover:text-primary transition-colors"
              >
                Kebijakan Privasi
              </a>
              .
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
