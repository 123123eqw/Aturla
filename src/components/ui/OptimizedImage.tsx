import { useState, memo, ImgHTMLAttributes } from 'react';

interface OptimizedImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'onError'> {
  src: string;
  alt: string;
  fallbackSrc?: string;
  className?: string;
  wrapperClassName?: string;
  showSkeleton?: boolean;
}

/**
 * Optimized Image Component
 * - Lazy loading by default
 * - Skeleton placeholder while loading
 * - Error fallback
 * - Smooth fade-in transition
 */
export const OptimizedImage = memo(function OptimizedImage({
  src,
  alt,
  fallbackSrc = '/images/placeholder.svg',
  className = '',
  wrapperClassName = '',
  showSkeleton = true,
  ...props
}: OptimizedImageProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [currentSrc, setCurrentSrc] = useState(src);

  const handleLoad = () => {
    setIsLoading(false);
  };

  const handleError = () => {
    if (currentSrc !== fallbackSrc) {
      setCurrentSrc(fallbackSrc);
      setHasError(true);
    }
    setIsLoading(false);
  };

  return (
    <div className={`relative overflow-hidden ${wrapperClassName}`}>
      {/* Skeleton placeholder */}
      {showSkeleton && isLoading && (
        <div className="absolute inset-0 bg-gradient-to-br from-gray-200 to-gray-300 dark:from-slate-700 dark:to-slate-800 animate-pulse" />
      )}
      
      {/* Actual image */}
      <img
        src={currentSrc}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={handleLoad}
        onError={handleError}
        className={`transition-opacity duration-300 ${
          isLoading ? 'opacity-0' : 'opacity-100'
        } ${className}`}
        {...props}
      />
    </div>
  );
});

/**
 * Product Image with specific optimizations
 */
interface ProductImageProps {
  src: string | null;
  slug: string;
  alt: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const ProductImage = memo(function ProductImage({
  src,
  slug,
  alt,
  className = '',
  size = 'md',
}: ProductImageProps) {
  const sizeClasses = {
    sm: 'w-16 h-16',
    md: 'w-full h-full',
    lg: 'w-full h-full max-w-md',
  };

  const imageSrc = src || `/images/products/${slug}.png`;

  return (
    <OptimizedImage
      src={imageSrc}
      alt={alt}
      fallbackSrc="/images/placeholder.svg"
      className={`object-contain ${sizeClasses[size]} ${className}`}
      wrapperClassName="w-full h-full"
    />
  );
});

export default OptimizedImage;
