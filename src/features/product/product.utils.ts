// Product utility functions

export function formatPrice(price: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(price);
}

export function calculateDiscount(originalPrice: number, discountedPrice: number): number {
  return Math.round(((originalPrice - discountedPrice) / originalPrice) * 100);
}

export function getProductBySlug<T extends { slug: string }>(products: T[], slug: string): T | undefined {
  return products.find((product) => product.slug === slug);
}

export function filterProductsByCategory<T extends { category: string }>(products: T[], category: string): T[] {
  return products.filter((product) => product.category === category);
}

export function searchProducts<T extends { name: string; description?: string }>(
  products: T[],
  query: string
): T[] {
  const lowerQuery = query.toLowerCase();
  return products.filter(
    (product) =>
      product.name.toLowerCase().includes(lowerQuery) ||
      product.description?.toLowerCase().includes(lowerQuery)
  );
}
