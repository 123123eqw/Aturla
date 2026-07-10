// ============================================================================
// Image Optimization Pipeline Configuration
// ============================================================================
// Centralized image optimization settings for the Zuxop platform.
// Used by the build-time image processing pipeline (scripts/optimize-images.js).
// ============================================================================

export interface ImageFormatConfig {
  /** Output format extension */
  ext: string;
  /** MIME type for Content-Type headers */
  mimeType: string;
  /** Quality setting (0-100) */
  quality: number;
  /** Whether this format is the primary/preferred format */
  primary: boolean;
}

export interface ImageSizePreset {
  /** Preset name (used as suffix in filenames, e.g., product-{name}-thumb.webp) */
  name: string;
  /** Target width in pixels */
  width: number;
  /** Target height in pixels (0 = auto from aspect ratio) */
  height: number;
  /** Use case description */
  description: string;
}

export interface ImageCategoryConfig {
  /** Glob pattern(s) matching input images */
  inputPatterns: string[];
  /** Output directory relative to public/ */
  outputDir: string;
  /** Size presets to generate */
  sizes: ImageSizePreset[];
  /** Output formats to generate (ordered by preference) */
  formats: ImageFormatConfig[];
  /** Whether to preserve original aspect ratio */
  preserveAspectRatio: boolean;
}

// ─── Output Formats ───────────────────────────────────────────────────────────

export const OUTPUT_FORMATS: Record<string, ImageFormatConfig> = {
  webp: { ext: 'webp', mimeType: 'image/webp', quality: 82, primary: true },
  avif: { ext: 'avif', mimeType: 'image/avif', quality: 65, primary: false },
  jpg:  { ext: 'jpg',  mimeType: 'image/jpeg', quality: 85, primary: false },
  png:  { ext: 'png',  mimeType: 'image/png', quality: 90, primary: false },
};

// ─── Size Presets ─────────────────────────────────────────────────────────────

export const SIZE_PRESETS: Record<string, ImageSizePreset> = {
  // Product images
  'product-thumb':   { name: 'thumb',  width: 300,  height: 300,  description: 'Product card thumbnail' },
  'product-card':    { name: 'card',   width: 600,  height: 600,  description: 'Product detail card' },
  'product-hero':    { name: 'hero',   width: 1200, height: 1200, description: 'Product hero / zoom' },
  // OG images
  'og-standard':     { name: 'og',     width: 1200, height: 630,  description: 'Open Graph / Twitter Card' },
  // Banners
  'banner-mobile':   { name: 'mobile', width: 750,  height: 420,  description: 'Mobile banner (16:9-ish)' },
  'banner-desktop':  { name: 'desk',   width: 1920, height: 600,  description: 'Desktop banner' },
  // Icons / logos
  'icon-sm':         { name: '16',     width: 16,   height: 16,   description: 'Favicon size' },
  'icon-md':         { name: '32',     width: 32,   height: 32,   description: 'Standard icon' },
  'icon-lg':         { name: '192',    width: 192,  height: 192,  description: 'PWA icon' },
  // Screenshots
  'screenshot-sm':   { name: 'sm',     width: 400,  height: 0,    description: 'Small screenshot' },
  'screenshot-md':   { name: 'md',     width: 800,  height: 0,    description: 'Medium screenshot' },
};

// ─── Category Configurations ──────────────────────────────────────────────────

export const IMAGE_CATEGORIES: Record<string, ImageCategoryConfig> = {
  products: {
    inputPatterns: ['public/images/products/*.{png,jpg,jpeg}'],
    outputDir: 'public/images/products',
    sizes: [
      SIZE_PRESETS['product-thumb'],
      SIZE_PRESETS['product-card'],
      SIZE_PRESETS['product-hero'],
    ],
    formats: [
      OUTPUT_FORMATS.webp,
      OUTPUT_FORMATS.avif,
      OUTPUT_FORMATS.jpg,
    ],
    preserveAspectRatio: true,
  },
  banners: {
    inputPatterns: ['public/images/banner-*.{png,jpg,jpeg}'],
    outputDir: 'public/images',
    sizes: [
      SIZE_PRESETS['banner-mobile'],
      SIZE_PRESETS['banner-desktop'],
    ],
    formats: [
      OUTPUT_FORMATS.webp,
      OUTPUT_FORMATS.jpg,
    ],
    preserveAspectRatio: true,
  },
  games: {
    inputPatterns: ['public/images/games/*.{png,jpg,jpeg,svg}'],
    outputDir: 'public/images/games',
    sizes: [
      SIZE_PRESETS['product-card'],
    ],
    formats: [
      OUTPUT_FORMATS.webp,
      OUTPUT_FORMATS.png,
    ],
    preserveAspectRatio: true,
  },
  screenshots: {
    inputPatterns: ['public/screenshots/*.{png,jpg,jpeg}'],
    outputDir: 'public/screenshots',
    sizes: [
      SIZE_PRESETS['screenshot-sm'],
      SIZE_PRESETS['screenshot-md'],
    ],
    formats: [
      OUTPUT_FORMATS.webp,
      OUTPUT_FORMATS.avif,
      OUTPUT_FORMATS.jpg,
    ],
    preserveAspectRatio: true,
  },
  ogImages: {
    inputPatterns: ['public/og-image.{png,jpg,jpeg}'],
    outputDir: 'public',
    sizes: [
      SIZE_PRESETS['og-standard'],
    ],
    formats: [
      OUTPUT_FORMATS.webp,
      OUTPUT_FORMATS.jpg,
    ],
    preserveAspectRatio: false,
  },
};

// ─── Responsive Image Helper ──────────────────────────────────────────────────

/**
 * Generates a `srcSet` string for responsive <img> tags.
 *
 * @example
 * ```tsx
 * <img
 *   src={getImageUrl('products/canva-pro', 'card', 'webp')}
 *   srcSet={buildSrcSet('products/canva-pro', 'card')}
 *   alt={alt}
 *   loading="lazy"
 *   width={600}
 *   height={600}
 * />
 * ```
 */
export function buildSrcSet(
  basePath: string,
  presetName: string,
  sizes = [1, 1.5, 2],
): string {
  const preset = Object.values(SIZE_PRESETS).find((p) => p.name === presetName);
  if (!preset) return '';

  return sizes
    .map((scale) => {
      const w = Math.round(preset.width * scale);
      return `${basePath}-${presetName}.webp ${w}w`;
    })
    .join(', ');
}

/**
 * Returns the URL for an optimized image with the given preset and format.
 */
export function getImageUrl(
  basePath: string,
  presetName: string,
  format: 'webp' | 'avif' | 'jpg' | 'png' = 'webp',
): string {
  return `${basePath}-${presetName}.${format}`;
}

// ─── Default Export ───────────────────────────────────────────────────────────

export default {
  OUTPUT_FORMATS,
  SIZE_PRESETS,
  IMAGE_CATEGORIES,
  buildSrcSet,
  getImageUrl,
};
