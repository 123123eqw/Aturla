// Enterprise-grade Optimized Image Component
// Features: lazy loading, srcset, WebP with fallback, aspect ratio, blur placeholder

import React, { useState, useCallback, memo } from 'react';

interface OptimizedImageProps {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  className?: string;
  containerClassName?: string;
  loading?: 'lazy' | 'eager';
  priority?: boolean;
  sizes?: string;
  objectFit?: 'cover' | 'contain' | 'fill' | 'none' | 'scale-down';
  placeholder?: 'blur' | 'empty';
  blurDataURL?: string;
  onLoad?: () => void;
  onError?: () => void;
}

// Generate responsive srcset for WebP images
function generateSrcSet(src: string, width: number): string | undefined {
  if (!src.endsWith('.webp') && !src.endsWith('.jpg') && !src.endsWith('.png')) return undefined;

  const base = src.replace(/\.(webp|jpg|png)$/, '');
  const ext = src.match(/\.(webp|jpg|png)$/)?.[1] || 'webp';

  const widths = [320, 480, 640, 768, 1024, 1280, 1536].filter(w => w <= width * 2);

  return widths
    .map(w => `${base}-${w}.${ext} ${w}w`)
    .join(', ');
}

// Generate fallback src (JPEG for WebP)
function getFallbackSrc(src: string): string {
  if (src.endsWith('.webp')) {
    return src.replace('.webp', '.jpg');
  }
  return src;
}

const OptimizedImageComponent: React.FC<OptimizedImageProps> = ({
  src,
  alt,
  width = 800,
  height = 600,
  className = '',
  containerClassName = '',
  loading = 'lazy',
  priority = false,
  sizes = '(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw',
  objectFit = 'cover',
  placeholder = 'empty',
  blurDataURL,
  onLoad,
  onError,
}) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [currentSrc, setCurrentSrc] = useState(src);

  const handleLoad = useCallback(() => {
    setIsLoaded(true);
    onLoad?.();
  }, [onLoad]);

  const handleError = useCallback(() => {
    if (currentSrc.endsWith('.webp')) {
      // Fallback to JPEG
      setCurrentSrc(getFallbackSrc(currentSrc));
    } else {
      setHasError(true);
      onError?.();
    }
  }, [currentSrc, onError]);

  const aspectRatio = width / height;
  const paddingBottom = `${(1 / aspectRatio) * 100}%`;

  // Generate srcset for responsive images
  const srcSet = !priority ? generateSrcSet(src, width) : undefined;

  if (hasError) {
    return (
      <div
        className={`bg-muted flex items-center justify-center ${containerClassName}`}
        style={{ aspectRatio: `${width}/${height}` }}
        role="img"
        aria-label={alt}
      >
        <svg
          className="w-8 h-8 text-muted-foreground"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden ${containerClassName}`}
      style={{ aspectRatio: `${width}/${height}` }}
    >
      {/* Blur placeholder */}
      {placeholder === 'blur' && blurDataURL && !isLoaded && (
        <div
          className="absolute inset-0 bg-cover bg-center blur-sm scale-110 transition-opacity duration-500"
          style={{
            backgroundImage: `url(${blurDataURL})`,
            paddingBottom,
          }}
        />
      )}

      {/* Color placeholder */}
      {placeholder === 'empty' && !isLoaded && !blurDataURL && (
        <div className="absolute inset-0 bg-muted animate-pulse" />
      )}

      <picture>
        {/* WebP source */}
        {currentSrc.endsWith('.webp') && (
          <source
            srcSet={srcSet || currentSrc}
            sizes={sizes}
            type="image/webp"
          />
        )}

        {/* Fallback image */}
        <img
          src={currentSrc}
          alt={alt}
          width={width}
          height={height}
          loading={priority ? 'eager' : loading}
          decoding={priority ? 'sync' : 'async'}
          srcSet={!currentSrc.endsWith('.webp') ? srcSet : undefined}
          sizes={sizes}
          onLoad={handleLoad}
          onError={handleError}
          className={`
            transition-opacity duration-300
            ${isLoaded ? 'opacity-100' : 'opacity-0'}
            ${className}
          `}
          style={{ objectFit }}
        />
      </picture>
    </div>
  );
};

// Memoize to prevent unnecessary re-renders
export const OptimizedImage = memo(OptimizedImageComponent);

OptimizedImage.displayName = 'OptimizedImage';
