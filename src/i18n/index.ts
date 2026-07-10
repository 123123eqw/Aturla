import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

// Import translation files
import enTranslations from './locales/en.json';
import idTranslations from './locales/id.json';
import msTranslations from './locales/ms.json';

const resources = {
  en: {
    translation: enTranslations
  },
  id: {
    translation: idTranslations
  },
  ms: {
    translation: msTranslations
  }
};

// Detect initial language from URL path
function getInitialLanguage(): string {
  if (typeof window !== 'undefined') {
    const pathLocale = window.location.pathname.split('/')[1]
    if (pathLocale && ['id', 'en', 'ms'].includes(pathLocale)) {
      return pathLocale
    }
  }
  return 'id'
}

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: getInitialLanguage(), // Match URL locale from the start — no flash
    fallbackLng: 'id',
    debug: false,

    interpolation: {
      escapeValue: false
    },
  });

export default i18n;
