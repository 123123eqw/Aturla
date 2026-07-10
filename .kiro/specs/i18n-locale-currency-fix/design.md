# Technical Design: i18n / Locale / Currency Fix

## Architecture Decision

**Single source of truth: URL locale prefix is king.**

The URL `/:locale/*` determines the active language. All other systems (LocaleContext, i18next, CurrencyContext) derive from it. This eliminates race conditions and desynchronization.

```
URL /:locale/* (source of truth)
    │
    ├── LocaleWrapper reads URL param → sets LocaleContext
    │       │
    │       ├── LocaleContext syncs i18next language
    │       └── LocaleContext optionally syncs default currency
    │
    └── LocaleSwitcher → navigates to new URL (triggers cycle above)
```

## Changes Required

### 1. Fix LocaleWrapper (App.tsx)
- Remove `hasProcessed` ref — it blocks re-syncing
- Use `urlLocale` as dependency, sync on every change
- Don't force-set currency (let user override persist)

### 2. Fix LocaleSwitcher (components/LocaleSwitcher.tsx)
- After calling `setLocale()`, also call `navigate()` to change URL
- Use `useNavigate()` + `useLocation()` to compute new path

### 3. Fix LocaleContext (context/LocaleContext.tsx)
- Remove i18next LanguageDetector — LocaleContext is the sole controller
- On `setLocale()`, sync i18next and persist to localStorage
- Initial value: read from URL first (via a prop or detection), then localStorage, then browser

### 4. Fix i18n config (i18n/index.ts)
- Remove `LanguageDetector` plugin — LocaleContext handles detection
- Set initial language to 'id' (will be overridden by LocaleWrapper immediately)
- Delete `src/lib/i18n-lazy.ts` (dead code)

### 5. Consolidate SEOHead
- Delete `src/seo/SEOHead.tsx` (non-locale-aware)
- Keep `src/components/SEOHead.tsx` (locale-aware with hreflang)
- Update all pages that import from `src/seo/SEOHead` to use `src/components/SEOHead`

### 6. Fix Sitemap (api/sitemap.ts)
- Generate locale-prefixed URLs: `/id/products`, `/en/products`, `/ms/products`
- Use proper `xhtml:link` hreflang pointing to path-based alternates
- Remove `?lang=en` query param pattern

### 7. Fix Vercel rewrites (vercel.json)
- Remove static rewrites for `/products`, `/nokos`, `/games`, `/ppob`, `/jasa`
- Let the catch-all `/(.*) → /index.html` handle them (SPA routing)
- Keep rewrites for actual static files and API routes

### 8. Remove duplicate HelmetProvider
- `main.tsx` has HelmetProvider AND `App.tsx` has HelmetProvider
- Keep only one (in main.tsx)

## File Changes Summary

| File | Action |
|------|--------|
| `src/App.tsx` | Fix LocaleWrapper, remove HelmetProvider |
| `src/context/LocaleContext.tsx` | Simplify, remove LanguageDetector dependency |
| `src/components/LocaleSwitcher.tsx` | Add navigation on locale change |
| `src/i18n/index.ts` | Remove LanguageDetector |
| `src/lib/i18n-lazy.ts` | DELETE |
| `src/seo/SEOHead.tsx` | DELETE (replace with components/SEOHead) |
| `src/seo/routes-meta.ts` | Keep but update imports where used |
| `api/sitemap.ts` | Rewrite with locale-prefixed URLs |
| `vercel.json` | Remove conflicting static rewrites |
| `src/main.tsx` | Keep HelmetProvider here (already correct) |
