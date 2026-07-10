// Enterprise-grade Resource Hints Hook
// Prefetch and prerender pages based on user intent

import { useEffect, useCallback, useRef } from 'react';
import { useLocation } from 'react-router-dom';

interface PrefetchConfig {
  url: string;
  as: 'document' | 'script' | 'style' | 'image' | 'font';
  type?: string;
  crossOrigin?: string;
}

class ResourceHintsManager {
  private static instance: ResourceHintsManager;
  private prefetchedUrls = new Set<string>();
  private prerenderedUrls = new Set<string>();
  private readonly HIGH_PROBABILITY_PAGES = [
    '/products',
    '/product/netflix-premium',
    '/product/spotify-premium',
    '/product/youtube-premium',
    '/product/chatgpt-plus',
    '/nokos',
  ];

  private constructor() { }

  static getInstance(): ResourceHintsManager {
    if (!ResourceHintsManager.instance) {
      ResourceHintsManager.instance = new ResourceHintsManager();
    }
    return ResourceHintsManager.instance;
  }

  /**
   * Add a prefetch link for a resource
   */
  prefetch(config: PrefetchConfig): void {
    if (this.prefetchedUrls.has(config.url)) return;
    this.prefetchedUrls.add(config.url);

    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.href = config.url;
    link.as = config.as;
    if (config.type) link.type = config.type;
    if (config.crossOrigin) link.crossOrigin = config.crossOrigin;

    document.head.appendChild(link);
  }

  /**
   * Add a prerender link for a page (more aggressive than prefetch)
   */
  prerender(url: string): void {
    if (this.prerenderedUrls.has(url)) return;
    this.prerenderedUrls.add(url);

    const link = document.createElement('link');
    link.rel = 'prerender';
    link.href = url;

    document.head.appendChild(link);
  }

  /**
   * Add dns-prefetch for external domains
   */
  dnsPrefetch(domain: string): void {
    if (this.prefetchedUrls.has(domain)) return;
    this.prefetchedUrls.add(domain);

    const link = document.createElement('link');
    link.rel = 'dns-prefetch';
    link.href = domain;

    document.head.appendChild(link);
  }

  /**
   * Preconnect to critical origins
   */
  preconnect(origin: string, crossOrigin = true): void {
    if (this.prefetchedUrls.has(origin)) return;
    this.prefetchedUrls.add(origin);

    const link = document.createElement('link');
    link.rel = 'preconnect';
    link.href = origin;
    if (crossOrigin) link.crossOrigin = 'anonymous';

    document.head.appendChild(link);
  }

  /**
   * Prefetch high-probability pages based on current route
   */
  prefetchRelatedPages(currentPath: string): void {
    const relatedPages = this.getRelatedPages(currentPath);

    // Prefetch after a short delay to not compete with current page resources
    setTimeout(() => {
      relatedPages.forEach((page) => {
        this.prefetch({ url: page, as: 'document' });
      });
    }, 2000);
  }

  /**
   * Prerender the most likely next page based on user behavior
   */
  prerenderHighProbability(currentPath: string): void {
    const nextPage = this.predictNextPage(currentPath);
    if (nextPage) {
      // Delay prerender to ensure current page is fully loaded
      setTimeout(() => {
        this.prerender(nextPage);
      }, 3000);
    }
  }

  private getRelatedPages(currentPath: string): string[] {
    if (currentPath === '/') {
      return ['/products', '/nokos'];
    }
    if (currentPath.startsWith('/product/')) {
      return ['/products', '/cart'];
    }
    if (currentPath.startsWith('/nokos')) {
      return ['/nokos/negara/amerika-serikat', '/nokos/negara/indonesia'];
    }
    return this.HIGH_PROBABILITY_PAGES.filter((p) => p !== currentPath).slice(0, 3);
  }

  private predictNextPage(currentPath: string): string | null {
    if (currentPath === '/') return '/products';
    if (currentPath === '/products') return '/product/netflix-premium';
    if (currentPath.startsWith('/product/')) return '/cart';
    return null;
  }

  cleanup(): void {
    this.prefetchedUrls.clear();
    this.prerenderedUrls.clear();
  }
}

/**
 * Hook to manage resource hints based on current page and user intent
 */
export function useResourceHints(): void {
  const location = useLocation();
  const managerRef = useRef(ResourceHintsManager.getInstance());
  const hasInitialized = useRef(false);

  useEffect(() => {
    if (hasInitialized.current) {
      // On route change, prefetch related pages
      managerRef.current.prefetchRelatedPages(location.pathname);
      managerRef.current.prerenderHighProbability(location.pathname);
    } else {
      // Initial setup
      hasInitialized.current = true;

      // Preconnect to critical origins
      // NOTE: fonts.googleapis.com, fonts.gstatic.com, dan supabase sudah
      // ada di index.html sebagai static preconnect — jangan inject ulang
      // via JS karena browser akan melihatnya sebagai duplikat (crossOrigin
      // berbeda: '' vs 'anonymous') dan audit PageSpeed menandai sebagai
      // "unused preconnect". Cukup dns-prefetch untuk vercel.

      // DNS prefetch for external resources
      managerRef.current.dnsPrefetch('https://vercel.live');
      managerRef.current.dnsPrefetch('https://va.vercel-scripts.com');
    }
  }, [location.pathname]);
}

/**
 * Hook to prefetch a specific resource on hover/intent
 */
export function usePrefetchOnIntent(url: string, as: PrefetchConfig['as'] = 'document'): {
  onMouseEnter: () => void;
  onFocus: () => void;
} {
  const managerRef = useRef(ResourceHintsManager.getInstance());
  const hasPrefetched = useRef(false);

  const prefetch = useCallback(() => {
    if (!hasPrefetched.current) {
      managerRef.current.prefetch({ url, as });
      hasPrefetched.current = true;
    }
  }, [url, as]);

  return {
    onMouseEnter: prefetch,
    onFocus: prefetch,
  };
}

export { ResourceHintsManager };
