import { Package, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { cn } from '@/shared/utils'
import { formatPrice } from '@/data/products'

interface BundleItem {
  id: string
  name: string
  slug: string
  image: string
  price: number
}

interface BundleSuggestionProps {
  items: BundleItem[]
  bundlePrice: number
  savingsPercent: number
  className?: string
}

export function BundleSuggestion({ 
  items, 
  bundlePrice, 
  savingsPercent,
  className 
}: BundleSuggestionProps) {
  const totalOriginalPrice = items.reduce((sum, item) => sum + item.price, 0)

  return (
    <div className={cn(
      'bg-gradient-to-br from-violet-50 to-indigo-50 dark:from-violet-950/30 dark:to-indigo-950/30',
      'border border-violet-200 dark:border-violet-800 rounded-xl p-4',
      className
    )}>
      <div className="flex items-center gap-2 mb-3">
        <Package className="w-5 h-5 text-violet-600 dark:text-violet-400" />
        <h3 className="font-semibold text-foreground">Bundle Hemat</h3>
        <span className="bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
          Hemat {savingsPercent}%
        </span>
      </div>

      <div className="flex items-center gap-2 mb-3">
        {items.map((item, index) => (
          <div key={item.id} className="flex items-center">
            <div className="w-12 h-12 rounded-lg overflow-hidden bg-white dark:bg-gray-800 border border-border">
              <img 
                src={item.image} 
                alt={item.name}
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
            {index < items.length - 1 && (
              <span className="mx-2 text-muted-foreground">+</span>
            )}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground line-through">
            {formatPrice(totalOriginalPrice)}
          </p>
          <p className="text-lg font-bold text-violet-600 dark:text-violet-400">
            {formatPrice(bundlePrice)}
          </p>
        </div>
        
        <Link
          to={`/products?bundle=${items.map(i => i.slug).join(',')}`}
          className="inline-flex items-center gap-1.5 bg-violet-600 hover:bg-violet-700 text-white px-4 py-2 rounded-lg font-medium text-sm transition-colors"
        >
          Beli Bundle
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  )
}

export function RelatedProducts({ 
  currentProductId,
  products,
  className 
}: { 
  currentProductId: string
  products: BundleItem[]
  className?: string 
}) {
  const relatedProducts = products
    .filter(p => p.id !== currentProductId)
    .slice(0, 4)

  if (relatedProducts.length === 0) return null

  return (
    <div className={cn('space-y-3', className)}>
      <h3 className="font-semibold text-foreground flex items-center gap-2">
        <Package className="w-5 h-5 text-primary" />
        Produk Terkait
      </h3>
      
      <div className="grid grid-cols-2 gap-3">
        {relatedProducts.map(product => (
          <Link
            key={product.id}
            to={`/products/${product.slug}`}
            className="flex items-center gap-3 p-3 bg-card border border-border rounded-lg hover:border-primary/50 transition-colors"
          >
            <div className="w-10 h-10 rounded-lg overflow-hidden bg-muted flex-shrink-0">
              <img 
                src={product.image} 
                alt={product.name}
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground truncate">
                {product.name}
              </p>
              <p className="text-sm text-primary font-semibold">
                {formatPrice(product.price)}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}

export default BundleSuggestion
