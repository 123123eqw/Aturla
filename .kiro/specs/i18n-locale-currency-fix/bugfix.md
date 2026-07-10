# Bugfix Requirements Document

## Introduction

The multi-language (i18n), locale routing, and multi-currency system in Zuxop Store is fundamentally broken. The system has URL-based locale routing (`/:locale/*`), i18next for translations, and a CurrencyContext for multi-currency display, but these subsystems conflict with each other causing: locale desynchronization between URL and UI, stale refs blocking re-syncing, race conditions on initial load, duplicate/conflicting SEO components, incorrect sitemap URLs, Vercel rewrite conflicts, and duplicate i18n initialization. This results in users seeing wrong languages, search engines indexing incorrect URLs, and unpredictable locale/currency behavior.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN a user switches language via the LocaleSwitcher dropdown THEN the system updates the LocaleContext and i18next language but does NOT navigate to the new locale URL (e.g., URL stays at `/id/products` while UI shows English), causing desynchronization that reverts on next navigation or refresh

1.2 WHEN a user navigates from one locale-prefixed route to another (e.g., `/en/products` → `/ms/products`) without unmounting LocaleWrapper THEN the system ignores the new URL locale because the `hasProcessed` useRef(false) flag remains true after the first sync, blocking subsequent locale updates

1.3 WHEN the application loads initially THEN the system has a race condition where i18next's LanguageDetector reads the URL path locale while LocaleProvider independently reads localStorage (falling back to browser detection), causing a brief flash of the wrong language when these two sources disagree

1.4 WHEN pages use the `src/seo/SEOHead.tsx` component instead of `src/components/SEOHead.tsx` THEN the system hardcodes `og:locale` to `id_ID` regardless of the actual active locale, and generates non-locale-aware canonical URLs and missing hreflang tags

1.5 WHEN search engine crawlers request the sitemap THEN the system generates non-locale-prefixed URLs (e.g., `https://zuxop.com/products`) with `?lang=en` query parameter for hreflang alternates, which conflicts with the app's path-based locale routing pattern (`/en/products`)

1.6 WHEN Vercel serves requests for paths like `/products`, `/nokos`, `/games`, `/ppob`, `/jasa` THEN the static rewrites in vercel.json serve HTML files directly (e.g., `/products/index.html`), bypassing the React locale redirect that should send users to `/{locale}/products`

1.7 WHEN both `src/i18n/index.ts` and `src/lib/i18n-lazy.ts` are imported in the application THEN the system calls `i18n.init()` twice with conflicting configurations (different detection strategies, different resource loading methods), causing unpredictable i18n behavior

### Expected Behavior (Correct)

2.1 WHEN a user switches language via the LocaleSwitcher dropdown THEN the system SHALL update the LocaleContext, i18next language, AND navigate to the new locale-prefixed URL (e.g., from `/id/products` to `/en/products`), keeping URL and UI in sync

2.2 WHEN a user navigates between different locale-prefixed routes without unmounting LocaleWrapper THEN the system SHALL detect the URL locale change and re-sync the LocaleContext and i18next language to match the new URL locale on every navigation

2.3 WHEN the application loads initially THEN the system SHALL use the URL locale prefix as the single source of truth (if present), falling back to localStorage then browser detection only when no locale is in the URL, with no flash of wrong language

2.4 WHEN any page renders SEO meta tags THEN the system SHALL use a single locale-aware SEOHead component that generates correct `og:locale`, locale-prefixed canonical URLs, and proper hreflang tags for all three supported locales (id, en, ms)

2.5 WHEN search engine crawlers request the sitemap THEN the system SHALL generate locale-prefixed URLs (e.g., `https://zuxop.com/id/products`, `https://zuxop.com/en/products`) with proper `xhtml:link` hreflang alternates pointing to the correct locale-prefixed paths

2.6 WHEN Vercel receives requests for non-locale-prefixed paths (e.g., `/products`) THEN the system SHALL allow the React SPA to handle the request and perform the locale redirect to `/{detected-locale}/products`, rather than serving static HTML directly

2.7 WHEN the application initializes i18n THEN the system SHALL have exactly one i18n initialization entry point with a single consistent configuration, with no duplicate `i18n.init()` calls

### Unchanged Behavior (Regression Prevention)

3.1 WHEN a user manually selects a currency (e.g., IDR while on `/en/` route) THEN the system SHALL CONTINUE TO allow independent currency selection that persists across locale changes and page refreshes via localStorage

3.2 WHEN a user visits a non-locale-prefixed URL (e.g., `/products`, `/cart`) THEN the system SHALL CONTINUE TO redirect to the locale-prefixed equivalent (e.g., `/id/products`) based on detected or saved locale preference

3.3 WHEN a user has previously saved a locale preference in localStorage and visits the root URL (`/`) THEN the system SHALL CONTINUE TO redirect to their preferred locale prefix

3.4 WHEN the URL contains an OAuth callback hash with `access_token` THEN the system SHALL CONTINUE TO skip locale redirect and allow Supabase auth to process the tokens first

3.5 WHEN a user is on a locale-prefixed route and the locale matches the current context THEN the system SHALL CONTINUE TO render the page without unnecessary re-renders or navigation

3.6 WHEN the application is deployed on Vercel THEN the system SHALL CONTINUE TO serve API routes (`/api/*`), static assets (`/sw.js`, `/manifest.json`, `/robots.txt`, `/og-image.*`), and the SEO prerender endpoint correctly

3.7 WHEN prices are displayed THEN the system SHALL CONTINUE TO convert from IDR base prices using static exchange rates and format according to the selected currency's locale configuration

---

## Bug Condition Derivation

### Bug Condition Function

```pascal
FUNCTION isBugCondition(X)
  INPUT: X of type LocaleInteraction
  OUTPUT: boolean
  
  // Returns true when any of the 7 bug conditions are met:
  // 1. User switches locale via UI (LocaleSwitcher) without URL navigation
  // 2. URL locale changes without LocaleWrapper unmounting (hasProcessed stays true)
  // 3. Initial load where i18next detection disagrees with LocaleContext
  // 4. Page uses non-locale-aware SEOHead (src/seo/SEOHead.tsx)
  // 5. Sitemap generates non-locale-prefixed URLs
  // 6. Request hits a Vercel static rewrite for a non-locale path
  // 7. Both i18n init files are imported
  
  RETURN X.isLocaleSwitcherAction AND NOT X.triggersNavigation
      OR X.isURLLocaleChange AND X.localeWrapperHasProcessedIsTrue
      OR X.isInitialLoad AND X.i18nextDetectedLocale != X.localeContextLocale
      OR X.pageUsesSeoHeadFromSrcSeo
      OR X.isSitemapRequest
      OR X.isNonLocalePath AND X.matchesVercelStaticRewrite
      OR X.importsBothI18nModules
END FUNCTION
```

### Property Specification — Fix Checking

```pascal
// Property: Fix Checking - Locale Synchronization
FOR ALL X WHERE isBugCondition(X) DO
  result ← handleLocaleInteraction'(X)
  ASSERT result.urlLocale = result.contextLocale = result.i18nLanguage
  ASSERT result.seoTags.ogLocale = mapLocaleToOgFormat(result.urlLocale)
  ASSERT result.seoTags.hreflang CONTAINS ALL supportedLocales
  ASSERT result.sitemapUrls ALL MATCH pattern "/{locale}/path"
  ASSERT result.i18nInitCount = 1
  ASSERT result.vercelRewrite DOES NOT intercept locale-redirectable paths
END FOR
```

### Preservation Goal

```pascal
// Property: Preservation Checking
FOR ALL X WHERE NOT isBugCondition(X) DO
  ASSERT handleLocaleInteraction(X) = handleLocaleInteraction'(X)
END FOR
```

This ensures that for all non-buggy inputs (normal navigation within a locale, currency selection, OAuth callbacks, API requests, static asset serving), the fixed code behaves identically to the original.
