// src/seo/SEOHead.tsx
import { Helmet } from 'react-helmet-async'
import { useLocation } from 'react-router-dom'
import { getRouteMeta, OG_IMAGE, BASE_URL } from './routes-meta'

interface SEOHeadProps {
  title?: string
  description?: string
  keywords?: string
  ogImage?: string
  noIndex?: boolean
  schema?: Record<string, unknown>
}

export function SEOHead({
  title,
  description,
  keywords,
  ogImage,
  noIndex = false,
  schema,
}: SEOHeadProps) {
  const { pathname } = useLocation()
  const meta = getRouteMeta(pathname)

  const finalTitle       = title       ?? meta.title
  const finalDesc        = description ?? meta.description
  const finalKeywords    = keywords    ?? meta.keywords
  const finalImage       = ogImage     ?? OG_IMAGE
  const finalCanonical   = meta.canonical ?? `${BASE_URL}${pathname}` 
  const finalSchema      = schema      ?? meta.schema

  return (
    <Helmet>
      <title>{finalTitle}</title>
      <meta name="description"  content={finalDesc} />
      <meta name="keywords"     content={finalKeywords} />
      <link rel="canonical"     href={finalCanonical} />

      {noIndex ? (
        <meta name="robots" content="noindex, nofollow" />
      ) : (
        <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1" />
      )}

      <meta property="og:title"       content={finalTitle} />
      <meta property="og:description" content={finalDesc} />
      <meta property="og:image"       content={finalImage} />
      <meta property="og:image:width"  content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:url"         content={finalCanonical} />
      <meta property="og:type"        content={meta.ogType ?? 'website'} />
      <meta property="og:site_name"   content="Zuxop" />
      <meta property="og:locale"      content="id_ID" />

      <meta name="twitter:card"        content="summary_large_image" />
      <meta name="twitter:title"       content={finalTitle} />
      <meta name="twitter:description" content={finalDesc} />
      <meta name="twitter:image"       content={finalImage} />
      <meta name="twitter:site"        content="@zuxop" />

      {finalSchema && (
        <script type="application/ld+json">
          {JSON.stringify(finalSchema)}
        </script>
      )}
    </Helmet>
  )
}
