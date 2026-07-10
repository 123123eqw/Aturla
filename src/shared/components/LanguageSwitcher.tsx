import { useState, useRef, useEffect } from "react";
import { Globe, Check, ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocale, SUPPORTED_LOCALES } from "@/context/LocaleContext";
import { useNavigate } from "react-router-dom";

interface LanguageSwitcherProps {
  /** compact = hanya ikon Globe + kode 2 huruf, tanpa teks panjang */
  compact?: boolean;
}

export function LanguageSwitcher({ compact = false }: LanguageSwitcherProps) {
  const { i18n } = useTranslation();
  const { locale, setLocale } = useLocale();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentLang = SUPPORTED_LOCALES.find(l => l.code === locale) || SUPPORTED_LOCALES[0];

  const handleLanguageChange = (code: string) => {
    setLocale(code);
    const currentPath = window.location.pathname;
    const pathWithoutLocale = currentPath.replace(/^\/(id|en|ms)/, '') || '/';
    navigate(`/${code}${pathWithoutLocale}`, { replace: true });
    setIsOpen(false);
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div ref={dropdownRef} className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={
          compact
            ? "flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            : "flex items-center gap-2 bg-[#685AFF] hover:bg-[#574AE2] rounded-lg px-3 py-1.5 transition-colors"
        }
      >
        {compact ? (
          <>
            <Globe className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-wide">{currentLang.code}</span>
            <ChevronDown className={`h-3 w-3 opacity-60 transition-transform ${isOpen ? "rotate-180" : ""}`} />
          </>
        ) : (
          <>
            <Globe className="h-4 w-4 text-white" />
            <span className="text-white text-sm font-medium hidden sm:inline">{currentLang.name}</span>
            <span className="text-white text-sm font-medium sm:hidden">{currentLang.flag}</span>
            <ChevronDown className={`h-3 w-3 text-white/80 transition-transform ${isOpen ? "rotate-180" : ""}`} />
          </>
        )}
      </button>

      {isOpen && (
        <div className="absolute top-full right-0 mt-2 w-44 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-xl z-50 overflow-hidden animate-fade-in">
          {SUPPORTED_LOCALES.map((lang) => (
            <button
              key={lang.code}
              onClick={() => handleLanguageChange(lang.code)}
              className={`w-full flex items-center justify-between px-4 py-2.5 text-sm transition-colors hover:bg-gray-50 dark:hover:bg-gray-700 ${
                currentLang.code === lang.code
                  ? "bg-[#685AFF]/10 text-[#685AFF] font-medium"
                  : "text-gray-700 dark:text-gray-300"
              }`}
            >
              <span className="flex items-center gap-2">
                <span>{lang.flag}</span>
                <span>{lang.name}</span>
              </span>
              {currentLang.code === lang.code && (
                <Check className="h-4 w-4 text-[#685AFF]" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default LanguageSwitcher;
