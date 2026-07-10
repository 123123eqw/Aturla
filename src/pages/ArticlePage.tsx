import { useParams, Link, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { Helmet } from "react-helmet-async";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { 
  ArrowLeft, 
  Calendar, 
  Clock, 
  ChevronRight, 
  Share2, 
  Bookmark,
  User,
  ArrowUpRight,
  Tag,
  Facebook,
  Send,
  Link2
} from "lucide-react";
import { toast } from "sonner";
import { articles, formatDate, getRelatedArticles, generateArticleSchema, generateFAQSchema } from "@/data/articles";
import { Header, Footer } from "@/shared/components";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { buildBreadcrumbSchema } from "@/utils/structuredData";

// Custom Markdown Components for Professional Styling
const MarkdownComponents = {
  h1: ({ children }: { children: React.ReactNode }) => (
    <h1 className="text-3xl md:text-4xl font-bold text-foreground mt-12 mb-6 leading-tight">
      {children}
    </h1>
  ),
  h2: ({ children }: { children: React.ReactNode }) => (
    <h2 className="text-2xl md:text-3xl font-bold text-foreground mt-10 mb-5 leading-tight border-b border-border pb-3">
      {children}
    </h2>
  ),
  h3: ({ children }: { children: React.ReactNode }) => (
    <h3 className="text-xl md:text-2xl font-semibold text-foreground mt-8 mb-4 leading-tight">
      {children}
    </h3>
  ),
  h4: ({ children }: { children: React.ReactNode }) => (
    <h4 className="text-lg font-semibold text-foreground mt-6 mb-3">
      {children}
    </h4>
  ),
  p: ({ children }: { children: React.ReactNode }) => (
    <p className="text-base md:text-lg text-foreground/80 leading-relaxed mb-5">
      {children}
    </p>
  ),
  ul: ({ children }: { children: React.ReactNode }) => (
    <ul className="list-disc list-outside space-y-1.5 mb-6 text-foreground/80 pl-5">
      {children}
    </ul>
  ),
  ol: ({ children }: { children: React.ReactNode }) => (
    <ol className="list-decimal list-outside space-y-3 mb-6 text-foreground/80 pl-5">
      {children}
    </ol>
  ),
  li: ({ children }: { children: React.ReactNode }) => (
    <li className="text-base md:text-lg leading-relaxed pl-1">
      {children}
    </li>
  ),
  a: ({ href, children }: { href?: string; children: React.ReactNode }) => (
    <a 
      href={href} 
      className="text-primary hover:text-primary/80 underline underline-offset-4 font-medium transition-colors"
    >
      {children}
    </a>
  ),
  strong: ({ children }: { children: React.ReactNode }) => (
    <strong className="font-bold text-foreground">
      {children}
    </strong>
  ),
  blockquote: ({ children }: { children: React.ReactNode }) => (
    <blockquote className="border-l-4 border-primary bg-primary/5 pl-6 py-4 pr-4 my-6 rounded-r-lg italic">
      {children}
    </blockquote>
  ),
  table: ({ children }: { children: React.ReactNode }) => (
    <div className="overflow-x-auto my-6 rounded-lg border border-border">
      <table className="w-full text-sm text-left">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }: { children: React.ReactNode }) => (
    <thead className="bg-muted/50 text-muted-foreground uppercase text-xs font-semibold">
      {children}
    </thead>
  ),
  tbody: ({ children }: { children: React.ReactNode }) => (
    <tbody className="divide-y divide-border">
      {children}
    </tbody>
  ),
  tr: ({ children }: { children: React.ReactNode }) => (
    <tr className="hover:bg-muted/30 transition-colors">
      {children}
    </tr>
  ),
  th: ({ children }: { children: React.ReactNode }) => (
    <th className="px-4 py-3">
      {children}
    </th>
  ),
  td: ({ children }: { children: React.ReactNode }) => (
    <td className="px-4 py-3 text-foreground/80">
      {children}
    </td>
  ),
  hr: () => (
    <hr className="my-8 border-border" />
  ),
};

export default function ArticlePage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  
  const article = articles.find((a) => a.slug === slug);

  // Scroll to top when page loads
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  if (!article) {
    return (
      <>
        <Header />
        <main className="min-h-screen bg-background pt-24 pb-20">
          <div className="container max-w-3xl text-center">
            <h1 className="text-2xl font-bold text-foreground mb-4">Artikel Tidak Ditemukan</h1>
            <p className="text-muted-foreground mb-6">Artikel yang Anda cari tidak tersedia.</p>
            <Button 
              onClick={() => navigate("/")}
              className="px-6 py-3 rounded-xl"
            >
              Kembali ke Beranda
            </Button>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  const relatedArticles = getRelatedArticles(article.slug, 3);
  
  // Generate JSON-LD structured data
  const articleSchema = generateArticleSchema(article);
  const faqSchema = article.faqItems ? generateFAQSchema(article.faqItems) : null;
  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: "Beranda", url: "/" },
    { name: "Artikel", url: "/articles" },
    { name: article.category, url: `/articles?category=${encodeURIComponent(article.category)}` },
    { name: article.title, url: `/article/${article.slug}` },
  ]);

  // Ensure absolute URL for OG image
  const articleImageUrl = article.image.startsWith('http')
    ? article.image
    : `https://zuxop.com${article.image.startsWith('/') ? '' : '/'}${article.image}`;
  const absolutePageUrl = `https://zuxop.com/article/${article.slug}`;

  return (
    <>
      <Helmet>
        <title>{`${article.title} | Zuxop Store`}</title>
        <meta name="description" content={article.description} />
        <meta name="keywords" content={article.metaKeywords?.join(", ") || article.tags.join(", ")} />
        <link rel="canonical" href={absolutePageUrl} />

        {/* Open Graph - Essential for Facebook, WhatsApp, Telegram, LinkedIn */}
        <meta property="og:site_name" content="Zuxop Store" />
        <meta property="og:url" content={absolutePageUrl} />
        <meta property="og:type" content="article" />
        <meta property="og:title" content={article.title} />
        <meta property="og:description" content={article.description} />
        <meta property="og:image" content={articleImageUrl} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content={article.title} />
        <meta property="og:locale" content="id_ID" />

        {/* Article-specific OG tags */}
        <meta property="article:published_time" content={article.date} />
        <meta property="article:modified_time" content={article.modifiedDate || article.date} />
        <meta property="article:section" content={article.category} />
        <meta property="article:tag" content={article.tags.join(", ")} />
        <meta property="article:author" content={article.author || "Zuxop Editorial Team"} />

        {/* Twitter Card */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:site" content="@zuxopstore" />
        <meta name="twitter:creator" content={article.author || "@zuxopstore"} />
        <meta name="twitter:title" content={article.title} />
        <meta name="twitter:description" content={article.description} />
        <meta name="twitter:image" content={articleImageUrl} />
        <meta name="twitter:image:alt" content={article.title} />
        
        {/* Structured Data */}
        <script type="application/ld+json">
          {JSON.stringify(articleSchema)}
        </script>
        <script type="application/ld+json">
          {JSON.stringify(breadcrumbSchema)}
        </script>
        {faqSchema && (
          <script type="application/ld+json">
            {JSON.stringify(faqSchema)}
          </script>
        )}
      </Helmet>

      <Header />

      <main className="min-h-screen bg-background pt-20">
        {/* Article Header - Clean Professional */}
        <header className="bg-card border-b border-border pt-6">
          <div className="container mx-auto px-4 py-6 md:py-10">
            <div className="max-w-4xl mx-auto">
              {/* Breadcrumb */}
              <nav className="flex items-center gap-2 text-sm text-muted-foreground mb-4 overflow-x-auto">
                <Link to="/" className="hover:text-primary transition-colors whitespace-nowrap">Beranda</Link>
                <ChevronRight className="h-4 w-4 flex-shrink-0" />
                <Link to="/articles" className="hover:text-primary transition-colors whitespace-nowrap">Artikel</Link>
                <ChevronRight className="h-4 w-4 flex-shrink-0" />
                <span className="text-foreground font-medium truncate">{article.category}</span>
              </nav>

              {/* Category Badge */}
              <div className="mb-4">
                <Badge variant="secondary" className="text-xs font-medium">
                  {article.category}
                </Badge>
                {article.featured && (
                  <Badge className="ml-2 text-xs bg-primary text-primary-foreground">
                    Featured
                  </Badge>
                )}
              </div>

              {/* Title */}
              <h1 className="text-2xl md:text-4xl lg:text-5xl font-bold text-foreground leading-tight mb-6">
                {article.title}
              </h1>

              {/* Meta Info */}
              <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-4">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4" />
                  <span>{article.author || "Zuxop Editorial Team"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4" />
                  <time dateTime={article.date}>{formatDate(article.date)}</time>
                </div>
                {article.readTime && (
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4" />
                    <span>{article.readTime} menit baca</span>
                  </div>
                )}
              </div>

              {/* Share Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-muted-foreground mr-2">Bagikan:</span>
                
                {/* WhatsApp */}
                <button
                  onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`📖 ${article.title}\n\n${article.description}\n\nBaca selengkapnya: https://zuxop.com/article/${article.slug}`)}`, '_blank', 'noopener,noreferrer')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#25D366] text-white text-xs font-medium transform transition-all duration-200 hover:scale-105 hover:shadow-md active:scale-95"
                >
                  <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                  </svg>
                  WhatsApp
                </button>

                {/* Facebook */}
                <button
                  onClick={() => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(`https://zuxop.com/article/${article.slug}`)}&quote=${encodeURIComponent(article.title)}`, '_blank', 'noopener,noreferrer')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1877F2] text-white text-xs font-medium transform transition-all duration-200 hover:scale-105 hover:shadow-md active:scale-95"
                >
                  <Facebook className="w-3.5 h-3.5" />
                  Facebook
                </button>

                {/* X (Twitter) */}
                <button
                  onClick={() => window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(`${article.title} - Baca artikel menarik ini!`)}&url=${encodeURIComponent(`https://zuxop.com/article/${article.slug}`)}`, '_blank', 'noopener,noreferrer')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black text-white text-xs font-medium transform transition-all duration-200 hover:scale-105 hover:shadow-md active:scale-95 border border-gray-700"
                >
                  <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                  X
                </button>

                {/* Telegram */}
                <button
                  onClick={() => window.open(`https://t.me/share/url?url=${encodeURIComponent(`https://zuxop.com/article/${article.slug}`)}&text=${encodeURIComponent(`📖 ${article.title}\n\n${article.description}`)}`, '_blank', 'noopener,noreferrer')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#229ED9] text-white text-xs font-medium transform transition-all duration-200 hover:scale-105 hover:shadow-md active:scale-95"
                >
                  <Send className="w-3.5 h-3.5" />
                  Telegram
                </button>

                {/* Copy Link */}
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(`https://zuxop.com/article/${article.slug}`).then(() => {
                      toast.success("Link artikel disalin!");
                    });
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-secondary border border-border text-foreground text-xs font-medium transform transition-all duration-200 hover:scale-105 hover:bg-primary/10 hover:border-primary/50 hover:text-primary active:scale-95"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  Salin Link
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Featured Image */}
        <div className="container mx-auto px-4 py-6">
          <div className="max-w-4xl mx-auto">
            <div className="relative rounded-xl overflow-hidden shadow-xl">
              <img
                src={article.image}
                alt={article.title}
                className="w-full h-64 md:h-96 object-cover"
              />
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="container mx-auto px-4 py-8 md:py-12">
          <div className="max-w-4xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Article Body */}
              <article className="lg:col-span-8">
                {/* Description / Lead */}
                <p className="text-xl md:text-2xl text-muted-foreground font-light leading-relaxed mb-8 border-l-4 border-primary pl-6 italic">
                  {article.description}
                </p>

                {/* Markdown Content */}
                <div className="article-content">
                  <ReactMarkdown 
                    components={MarkdownComponents}
                    remarkPlugins={[remarkGfm]}
                  >
                    {article.content}
                  </ReactMarkdown>
                </div>

                {/* CTA Links */}
                {article.ctaLinks && article.ctaLinks.length > 0 && (
                  <div className="mt-10 p-6 bg-gradient-to-br from-primary/10 to-purple-500/10 rounded-xl border border-primary/20">
                    <h3 className="font-bold text-lg mb-4">🚀 Mulai Sekarang</h3>
                    <div className="flex flex-wrap gap-3">
                      {article.ctaLinks.map((cta, index) => (
                        <Link 
                          key={index}
                          to={cta.url}
                          className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors"
                        >
                          {cta.text}
                          <ArrowUpRight className="w-4 h-4" />
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {/* Tags */}
                <div className="mt-10 pt-8 border-t border-border">
                  <div className="flex items-center gap-2 mb-4">
                    <Tag className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-medium">Tag:</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {article.tags.map((tag) => (
                      <Badge key={tag} variant="outline" className="text-xs">
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                </div>

              </article>

              {/* Sidebar */}
              <aside className="lg:col-span-4 space-y-6">
                {/* Related Articles */}
                {relatedArticles.length > 0 && (
                  <div className="bg-card rounded-xl border border-border p-5">
                    <h3 className="font-bold text-lg mb-4 pb-3 border-b border-border">
                      Artikel Terkait
                    </h3>
                    <div className="space-y-4">
                      {relatedArticles.map((related) => (
                        <Link
                          key={related.id}
                          to={`/article/${related.slug}`}
                          className="group block"
                        >
                          <div className="flex gap-3">
                            <img
                              src={related.image}
                              alt={related.title}
                              className="w-20 h-14 rounded-lg object-cover flex-shrink-0"
                            />
                            <div>
                              <span className="text-xs text-primary font-medium">
                                {related.category}
                              </span>
                              <h4 className="text-sm font-medium line-clamp-2 group-hover:text-primary transition-colors">
                                {related.title}
                              </h4>
                              <p className="text-xs text-muted-foreground mt-1">
                                {formatDate(related.date)}
                              </p>
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {/* Quick Links */}
                <div className="bg-card rounded-xl border border-border p-5">
                  <h3 className="font-bold text-lg mb-4">Layanan Populer</h3>
                  <div className="space-y-2">
                    <Link to="/nokos" className="flex items-center justify-between p-3 rounded-lg hover:bg-muted transition-colors">
                      <span className="font-medium">Nomor Virtual</span>
                      <ArrowUpRight className="w-4 h-4 text-muted-foreground" />
                    </Link>
                    <Link to="/products" className="flex items-center justify-between p-3 rounded-lg hover:bg-muted transition-colors">
                      <span className="font-medium">Aplikasi Premium</span>
                      <ArrowUpRight className="w-4 h-4 text-muted-foreground" />
                    </Link>
                  </div>
                </div>

                {/* Newsletter */}
                <div className="bg-gradient-to-br from-primary/10 to-purple-500/10 rounded-xl border border-primary/20 p-5">
                  <h3 className="font-bold text-lg mb-2">📧 Newsletter</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Dapatkan tips dan promo eksklusif langsung ke email Anda.
                  </p>
                  <Link to="/newsletter">
                    <Button className="w-full">Berlangganan</Button>
                  </Link>
                </div>
              </aside>
            </div>

            {/* Related Articles Section - Full Width */}
            {relatedArticles.length > 0 && (
              <div className="mt-12 pt-8 border-t border-border">
                <h2 className="font-bold text-xl mb-6">Artikel Terkait</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {relatedArticles.map((related) => (
                    <Link
                      key={related.id}
                      to={`/article/${related.slug}`}
                      className="group bg-card rounded-xl overflow-hidden border border-border hover:border-primary/50 transition-all hover:shadow-lg"
                    >
                      <div className="aspect-video overflow-hidden">
                        <img
                          src={related.image}
                          alt={related.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <div className="p-4">
                        <Badge variant="secondary" className="text-xs mb-2">
                          {related.category}
                        </Badge>
                        <h3 className="font-semibold text-foreground line-clamp-2 group-hover:text-primary transition-colors">
                          {related.title}
                        </h3>
                        <p className="text-xs text-muted-foreground mt-2">
                          {formatDate(related.date)}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Bottom Navigation */}
            <div className="mt-12 pt-8 border-t border-border flex items-center justify-between">
              <Button
                variant="ghost"
                onClick={() => navigate(-1)}
                className="gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                Kembali
              </Button>
              
              <Button variant="outline" asChild>
                <Link to="/articles">Semua Artikel</Link>
              </Button>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}
