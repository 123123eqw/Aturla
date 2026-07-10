import { useState, useRef, useEffect } from 'react';

interface OptimizedImageProps {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  className?: string;
  priority?: boolean;
  sizes?: string;
  onLoad?: () => void;
  onError?: () => void;
}

/**
 * Optimized image component with:
 * - Lazy loading (unless priority)
 * - WebP support detection
 * - Blur placeholder
 * - Responsive srcSet
 * - Proper width/height to prevent CLS
 */
export default function OptimizedImage({
  src,
  alt,
  width,
  height,
  className = '',
  priority = false,
  sizes = '100vw',
  onLoad,
  onError,
}: OptimizedImageProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  // Generate WebP version if possible
  const getWebPSrc = (originalSrc: string): string => {
    if (originalSrc.endsWith('.webp')) return originalSrc;
    if (originalSrc.startsWith('http')) return originalSrc; // External images
    // Convert local images to webp path
    return originalSrc.replace(/\.(png|jpg|jpeg)$/i, '.webp');
  };

  // Generate srcSet for responsive images
  const generateSrcSet = (baseSrc: string): string => {
    if (baseSrc.startsWith('http')) return ''; // Skip for external images
    const widths = [320, 640, 960, 1280];
    return widths
      .map((w) => {
        const webpSrc = getWebPSrc(baseSrc);
        return `${webpSrc} ${w}w`;
      })
      .join(', ');
  };

  const handleLoad = () => {
    setIsLoaded(true);
    onLoad?.();
  };

  const handleError = () => {
    setHasError(true);
    onError?.();
  };

  // Intersection Observer for lazy loading
  useEffect(() => {
    if (priority || !imgRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const img = entry.target as HTMLImageElement;
            if (img.dataset.src) {
              img.src = img.dataset.src;
            }
            observer.unobserve(img);
          }
        });
      },
      { rootMargin: '50px' }
    );

    observer.observe(imgRef.current);

    return () => observer.disconnect();
  }, [priority]);

  const webpSrc = getWebPSrc(src);
  const srcSet = generateSrcSet(src);

  return (
    <picture>
      {/* WebP source for modern browsers */}
      {!src.startsWith('http') && (
        <source
          type="image/webp"
          srcSet={srcSet || webpSrc}
          sizes={sizes}
        />
      )}
      
      {/* Fallback image */}
      <img
        ref={imgRef}
        src={priority ? src : undefined}
        data-src={!priority ? src : undefined}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        fetchpriority={priority ? 'high' : 'auto'}
        className={`${className} ${!isLoaded && !hasError ? 'animate-pulse bg-muted' : ''} ${
          hasError ? 'opacity-50' : ''
        }`}
        onLoad={handleLoad}
        onError={handleError}
        style={{
          contentVisibility: priority ? 'visible' : 'auto',
        }}
      />
    </picture>
  );
}

/**
 * Product image with optimized defaults
 */
export function ProductImage({
  src,
  alt,
  className = '',
  size = 'md',
}: {
  src: string;
  alt: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizes = {
    sm: { width: 64, height: 64 },
    md: { width: 128, height: 128 },
    lg: { width: 256, height: 256 },
  };

  const { width, height } = sizes[size];

  return (
    <OptimizedImage
      src={src}
      alt={alt}
      width={width}
      height={height}
      className={`object-contain ${className}`}
      sizes={`${width}px`}
    />
  );
}

/**
 * Hero/Banner image with priority loading
 */
export function HeroImage({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  return (
    <OptimizedImage
      src={src}
      alt={alt}
      width={1200}
      height={400}
      className={`w-full h-auto ${className}`}
      priority={true}
      sizes="100vw"
    />
  );
}
