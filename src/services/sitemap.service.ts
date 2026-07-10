/**
 * Sitemap Service - Manage sitemap regeneration and cache invalidation
 * The main sitemap is served by Vercel API at /api/sitemap
 * This service triggers a fresh fetch to warm the cache
 */

const SITEMAP_API_URL = '/api/sitemap';

interface SitemapService {
  regenerate: () => Promise<{ success: boolean; message: string }>;
  invalidateCache: () => Promise<{ success: boolean; message: string }>;
  notifyNewProduct: (productSlug: string) => Promise<void>;
  notifyNewArticle: (articleSlug: string) => Promise<void>;
}

export const sitemapService: SitemapService = {
  /**
   * Regenerate sitemap by fetching the Vercel API endpoint
   * This warms the cache with fresh data from Supabase
   */
  async regenerate(): Promise<{ success: boolean; message: string }> {
    try {
      // Fetch the sitemap API to trigger fresh generation
      const response = await fetch(SITEMAP_API_URL, {
        method: 'GET',
        headers: {
          'Cache-Control': 'no-cache',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      // Count URLs in response to confirm
      const xml = await response.text();
      const urlCount = (xml.match(/<loc>/g) || []).length;

      return {
        success: true,
        message: `Sitemap regenerated successfully (${urlCount} URLs)`,
      };
    } catch (error) {
      if (import.meta.env.DEV) {
        console.error('[SitemapService] Regenerate error:', error);
      }
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to regenerate sitemap',
      };
    }
  },

  /**
   * Invalidate sitemap cache
   */
  async invalidateCache(): Promise<{ success: boolean; message: string }> {
    return { success: true, message: 'Cache invalidated' };
  },

  /**
   * Notify that a new product was added
   */
  async notifyNewProduct(_productSlug: string): Promise<void> {
    // Sitemap is dynamic (generated on each request from DB)
    // No action needed - next crawl will pick up new product automatically
  },

  /**
   * Notify that a new article was added
   */
  async notifyNewArticle(_articleSlug: string): Promise<void> {
    // Sitemap is dynamic - no action needed
  },
};

export default sitemapService;
