import { Helmet } from 'react-helmet-async'
import { useLocale } from '@/context/LocaleContext'

interface SEOHeadProps {
  title?: {
    id?: string
    en?: string
    ms?: string
  }
  description?: {
    id?: string
    en?: string
    ms?: string
  }
  canonicalPath?: string
  ogImage?: string
  noindex?: boolean
}

const BASE_URL = 'https://zuxop.com'

const defaultTitles = {
  id: 'Zuxop Store - Produk Digital Premium',
  en: 'Zuxop Store - Premium Digital Products',
  ms: 'Zuxop Store - Produk Digital Premium'
}

const defaultDescriptions = {
  id: 'Beli produk digital premium terbaik di Zuxop Store. Platform terpercaya untuk aplikasi premium, game top-up, dan voucher digital.',
  en: 'Buy the best premium digital products at Zuxop Store. Trusted platform for premium apps, game top-up, and digital vouchers.',
  ms: 'Beli produk digital premium terbaik di Zuxop Store. Platform dipercayai untuk aplikasi premium, game top-up, dan voucher digital.'
}

export function SEOHead({ 
  title, 
  description, 
  canonicalPath = '/', 
  ogImage = '/og-image.jpg',
  noindex = false
}: SEOHeadProps) {
  const { locale, supportedLocales } = useLocale()

  const currentTitle = title?.[locale as keyof typeof title] || defaultTitles[locale as keyof typeof defaultTitles] || defaultTitles.id
  const currentDesc = description?.[locale as keyof typeof description] || defaultDescriptions[locale as keyof typeof defaultDescriptions] || defaultDescriptions.id

  return (
    <Helmet>
      <html lang={locale} />
      <title>{currentTitle}</title>
      <meta name="description" content={currentDesc} />
      
      {/* Canonical URL */}
      <link rel="canonical" href={`${BASE_URL}/${locale}${canonicalPath}`} />
      
      {/* Hreflang tags for all supported locales */}
      {supportedLocales.map(({ code }) => (
        <link 
          key={code} 
          rel="alternate" 
          hrefLang={code} 
          href={`${BASE_URL}/${code}${canonicalPath}`} 
        />
      ))}
      
      {/* X-default hreflang */}
      <link 
        rel="alternate" 
        hrefLang="x-default" 
        href={`${BASE_URL}/id${canonicalPath}`} 
      />
      
      {/* Open Graph */}
      <meta property="og:title" content={currentTitle} />
      <meta property="og:description" content={currentDesc.length > 160 ? currentDesc.slice(0, 157) + '...' : currentDesc} />
      {/* OG Image: Primary WebP with JPG fallback */}
      <meta property="og:image" content={`${BASE_URL}${ogImage.replace(/\.(jpg|jpeg|png)$/i, '.webp')}`} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:type" content="image/webp" />
      <meta property="og:image:alt" content={currentTitle} />
      <meta property="og:image:secure_url" content={`${BASE_URL}${ogImage}`} />
      <meta property="og:url" content={`${BASE_URL}/${locale}${canonicalPath}`} />
      <meta property="og:locale" content={locale === 'id' ? 'id_ID' : locale === 'ms' ? 'ms_MY' : 'en_US'} />
      <meta property="og:site_name" content="Zuxop" />
      {/* Alternate OG image formats for crawlers that don't support WebP */}
      <meta property="og:image" content={`${BASE_URL}${ogImage}`} />
      
      {/* Twitter Card */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={currentTitle} />
      <meta name="twitter:description" content={currentDesc.length > 160 ? currentDesc.slice(0, 157) + '...' : currentDesc} />
      <meta name="twitter:image" content={`${BASE_URL}${ogImage.replace(/\.(jpg|jpeg|png)$/i, '.webp')}`} />
      <meta name="twitter:image:alt" content={currentTitle} />
      
      {/* Noindex if specified */}
      {noindex && <meta name="robots" content="noindex, nofollow" />}
    </Helmet>
  )
}
