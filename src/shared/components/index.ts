// Layout Components
export { default as Header } from './Header';
export { default as Footer } from './Footer';
export { default as ScrollToTop } from './ScrollToTop';

// UI Components
export { default as ThemeToggle } from './ThemeToggle';
export { default as LanguageSwitcher } from './LanguageSwitcher';
export { NavLink } from './NavLink';

// Section Components
// HeroSection & AdBanner are statically imported by Index.tsx
export { default as HeroSection } from './HeroSection';
export { default as CustomerReviews } from './CustomerReviews';
export { default as ValueProps } from './ValueProps';
export { default as WhyChooseUs } from './WhyChooseUs';

// Below-the-fold sections — lazy-loaded in Index.tsx via direct file import
// Do NOT re-export here to avoid INEFFECTIVE_DYNAMIC_IMPORT warnings
// import them directly: import("@/shared/components/CategoriesSection")
// CategoriesSection, ContactSection, TestimonialSection, ArticlesSection,
// HowToOrder, CashbackBanner, NokosBanner

// Banner Components
export { default as AdBanner } from './AdBanner';
export { default as PromoBanner } from './PromoBanner';

// Optimized Components
export { default as OptimizedImage, ProductImage, HeroImage } from './OptimizedImage';

// Error Handling
export { default as ErrorBoundary } from './ErrorBoundary';

// Skeleton Loaders
export { ProductSkeleton, ProductSkeletonGrid, OrderSkeleton, OrderSkeletonList } from './ProductSkeleton';

// Status Components
export { StatusBadge } from './StatusBadge';

// Conversion Components
// LivePurchasePopup: lazy-loaded directly in App.tsx for code splitting
export { PromoCountdown, PromoCountdownBanner, PromoCountdownInline } from './PromoCountdown';
export { NewUserBanner } from './NewUserBanner';
export { BundleSuggestion, RelatedProducts } from './BundleSuggestion';

// SEO Component
export { default as SEO, seoConfigs } from './SEO';
