import { Link, useSearchParams } from "react-router-dom";
import SEO, { getSeoConfigs } from "@/shared/components/SEO";
import { 
  Calendar, 
  Clock, 
  ArrowRight, 
  TrendingUp, 
  BookOpen,
  Sparkles,
  Tag,
  Search,
  ChevronRight,
  User
} from "lucide-react";
import { articles, formatDate, articleCategories } from "@/data/articles";
import { Header, Footer } from "@/shared/components";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Input } from "@/shared/components/ui/input";
import { useState, useMemo } from "react";
import { buildBreadcrumbSchema, buildItemListSchema } from "@/utils/structuredData";

export default function ArticlesPage() {
  const { t, i18n } = useTranslation();
  const lang = (i18n.language || 'id') as 'id' | 'en';
  const seoConfig = getSeoConfigs(lang).articles;
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState("");
  
  const selectedCategory = searchParams.get('category') || 'all';

  // Filter articles
  const filteredArticles = useMemo(() => {
    let result = [...articles];
    
    if (selectedCategory !== 'all') {
      result = result.filter(a => a.category === selectedCategory);
    }
    
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(a => 
        a.title.toLowerCase().includes(query) ||
        a.description.toLowerCase().includes(query) ||
        a.tags.some(tag => tag.toLowerCase().includes(query))
      );
    }
    
    return result;
  }, [selectedCategory, searchQuery]);

  // Get featured and recent articles
  const featuredArticles = filteredArticles.filter(a => a.featured).slice(0, 3);
  const otherArticles = filteredArticles.filter(a => !a.featured);
  
  // Latest article for hero
  const heroArticle = featuredArticles[0] || filteredArticles[0];
  const sideArticles = featuredArticles.slice(1, 3).length > 0 
    ? featuredArticles.slice(1, 3) 
    : otherArticles.slice(0, 2);

  // Popular tags
  const allTags = articles.flatMap(a => a.tags);
  const popularTags = [...new Set(allTags)].slice(0, 8);

  // Build structured data for SEO — enhanced for AI citation
  const breadcrumbs = buildBreadcrumbSchema([
    { name: "Beranda", url: "/" },
    { name: "Artikel", url: "/articles" },
  ]);

  const itemList = buildItemListSchema(
    filteredArticles.map((a, index) => ({
      name: a.title,
      url: `/article/${a.slug}`,
      position: index + 1,
    }))
  );

  // CollectionPage + Blog schema for AI understanding
  const blogSchema = {
    "@context": "https://schema.org",
    "@type": "Blog",
    "@id": "https://zuxop.com/articles#blog",
    "name": "Blog Zuxop — Tips Digital, Panduan AI Tools, Review Produk",
    "description": "Artikel terbaru tentang tips digital, panduan penggunaan AI tools, review produk premium, dan informasi marketplace terkini dari Zuxop.",
    "url": "https://zuxop.com/articles",
    "publisher": {
      "@type": "Organization",
      "@id": "https://zuxop.com/#organization",
      "name": "Zuxop",
    },
    "inLanguage": "id",
    "blogPost": filteredArticles.slice(0, 10).map(a => ({
      "@type": "BlogPosting",
      "headline": a.title,
      "description": a.description,
      "url": `https://zuxop.com/article/${a.slug}`,
      "datePublished": a.date,
      "dateModified": a.modifiedDate || a.date,
      "author": { "@type": "Person", "name": a.author },
      "image": a.image,
      "articleSection": a.category,
      "keywords": a.tags.join(", "),
    })),
  };

  const schemas = [breadcrumbs, itemList, blogSchema];

  return (
    <>
      <SEO {...seoConfig} jsonLd={schemas} />

      <Header />
      
      <main className="min-h-screen bg-background">
        {/* Hero Section */}
        <section className="relative bg-gradient-to-b from-muted/50 to-background pt-20 pb-12">
          <div className="container mx-auto px-4">
            {/* Breadcrumb & Search */}
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
              <nav className="flex items-center text-sm text-muted-foreground">
                <Link to="/" className="hover:text-foreground transition-colors">{t('articlesPage.breadcrumbHome')}</Link>
                <ChevronRight className="h-4 w-4 mx-2" />
                <span className="text-foreground font-medium">{t('articlesPage.breadcrumbArticles')}</span>
              </nav>
              
              <div className="relative w-full md:w-80">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder={t('articlesPage.searchPlaceholder')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            {/* Page Title */}
            <div className="text-center mb-10">
              <div className="flex items-center justify-center gap-2 mb-3">
                <BookOpen className="h-6 w-6 text-primary" />
                <span className="text-sm font-medium text-primary uppercase tracking-wider">{t('articlesPage.blogTutorial')}</span>
              </div>
              <h1 className="font-display text-4xl md:text-5xl lg:text-6xl font-bold text-foreground mb-4">
                Zuxop <span className="text-primary">Editorial</span>
              </h1>
              <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
                {t('articlesPage.subtitle')}
              </p>
            </div>

            {/* Category Pills */}
            <div className="flex overflow-x-auto pb-4 mb-8 gap-2 scrollbar-hide justify-start md:justify-center">
              <button
                onClick={() => setSearchParams({})}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap flex-shrink-0 ${
                  selectedCategory === 'all'
                    ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/25'
                    : 'bg-muted hover:bg-muted/80 text-foreground border border-border'
                }`}
              >
                {t('articlesPage.allArticles')}
              </button>
              {articleCategories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSearchParams({ category: cat })}
                  className={`px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap flex-shrink-0 ${
                    selectedCategory === cat
                      ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/25'
                      : 'bg-muted hover:bg-muted/80 text-foreground border border-border'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Featured Hero */}
        {heroArticle && selectedCategory === 'all' && !searchQuery && (
          <section className="pb-12">
            <div className="container mx-auto px-4">
              <div className="grid lg:grid-cols-3 gap-6">
                {/* Main Featured Article */}
                <div className="lg:col-span-2">
                  <Link
                    to={`/article/${heroArticle.slug}`}
                    className="group block relative rounded-2xl overflow-hidden aspect-[16/10] lg:aspect-[16/9]"
                  >
                    <img
                      src={heroArticle.image}
                      alt={heroArticle.title}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    
                    <div className="absolute inset-0 p-6 md:p-8 flex flex-col justify-end">
                      <div className="flex items-center gap-3 mb-4">
                        <Badge className="bg-primary text-primary-foreground">
                          <Sparkles className="h-3 w-3 mr-1" />
                          Featured
                        </Badge>
                        <Badge variant="secondary" className="text-xs">
                          {heroArticle.category}
                        </Badge>
                      </div>
                      
                      <h2 className="font-display text-2xl md:text-3xl lg:text-4xl font-bold text-white mb-3 line-clamp-2 group-hover:text-primary-300 transition-colors">
                        {heroArticle.title}
                      </h2>
                      
                      <p className="text-white/80 text-sm md:text-base mb-4 line-clamp-2 max-w-2xl">
                        {heroArticle.description}
                      </p>
                      
                      <div className="flex items-center gap-4 text-white/70 text-sm">
                        <span className="flex items-center gap-1">
                          <User className="h-4 w-4" />
                          {heroArticle.author}
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="h-4 w-4" />
                          {formatDate(heroArticle.date)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-4 w-4" />
                          {heroArticle.readTime || 5} {t('articlesPage.minuteRead')}
                        </span>
                      </div>
                    </div>
                  </Link>
                </div>

                {/* Side Articles */}
                <div className="lg:col-span-1 flex flex-col gap-4">
                  {sideArticles.map((article) => (
                    <Link
                      key={article.slug}
                      to={`/article/${article.slug}`}
                      className="group flex gap-4 p-4 rounded-xl bg-card border hover:border-primary/50 transition-all"
                    >
                      <div className="w-24 h-24 flex-shrink-0 rounded-lg overflow-hidden">
                        <img
                          src={article.image}
                          alt={article.title}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                        />
                      </div>
                      <div className="flex-1 flex flex-col justify-center">
                        <Badge variant="secondary" className="w-fit mb-2 text-xs">
                          {article.category}
                        </Badge>
                        <h3 className="font-semibold text-foreground text-sm line-clamp-2 group-hover:text-primary transition-colors mb-2">
                          {article.title}
                        </h3>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {article.readTime || 5} {t('articlesPage.minute')}
                        </div>
                      </div>
                    </Link>
                  ))}
                  
                  {/* Newsletter CTA */}
                  <div className="p-4 rounded-xl bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20">
                    <div className="flex items-center gap-2 mb-2">
                      <TrendingUp className="h-5 w-5 text-primary" />
                      <span className="font-semibold text-foreground">{t('articlesPage.popularArticles')}</span>
                    </div>
                    <p className="text-sm text-muted-foreground mb-3">
                      {t('articlesPage.popularArticlesDesc')}
                    </p>
                    <Link to="/products">
                      <Button variant="outline" size="sm" className="w-full">
                        {t('articlesPage.viewProducts')}
                        <ArrowRight className="h-4 w-4 ml-2" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Latest Articles Grid */}
        <section className="py-12">
          <div className="container mx-auto px-4">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground mb-1">
                  {searchQuery ? `${t('articlesPage.searchResults')} "${searchQuery}"` : 
                   selectedCategory !== 'all' ? selectedCategory : 
                   t('articlesPage.latestArticles')}
                </h2>
                <p className="text-muted-foreground text-sm">
                  {t('articlesPage.articlesAvailable', { count: filteredArticles.length })}
                </p>
              </div>
              
              {(searchQuery || selectedCategory !== 'all') && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setSearchQuery("");
                    setSearchParams({});
                  }}
                >
                  {t('articlesPage.showAll')}
                </Button>
              )}
            </div>

            {filteredArticles.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredArticles.map((article) => (
                  <Link
                    key={article.slug}
                    to={`/article/${article.slug}`}
                    className="group flex flex-col bg-card rounded-xl overflow-hidden border hover:border-primary/50 hover:shadow-lg transition-all duration-300"
                  >
                    {/* Image */}
                    <div className="relative aspect-[16/10] overflow-hidden">
                      <img
                        src={article.image}
                        alt={article.title}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                      
                      <div className="absolute top-3 left-3">
                        <Badge variant="secondary" className="text-xs backdrop-blur-sm bg-white/90">
                          {article.category}
                        </Badge>
                      </div>
                      
                      {article.featured && (
                        <div className="absolute top-3 right-3">
                          <Badge className="bg-primary text-primary-foreground text-xs">
                            <Sparkles className="h-3 w-3 mr-1" />
                            Featured
                          </Badge>
                        </div>
                      )}
                    </div>

                    {/* Content */}
                    <div className="flex flex-col flex-1 p-5">
                      <h3 className="font-semibold text-foreground text-lg mb-2 line-clamp-2 group-hover:text-primary transition-colors">
                        {article.title}
                      </h3>
                      
                      <p className="text-sm text-muted-foreground mb-4 line-clamp-2 flex-1">
                        {article.description}
                      </p>
                      
                      <div className="flex items-center justify-between pt-4 border-t">
                        <div className="flex items-center gap-3 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {formatDate(article.date)}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {article.readTime || 5}m
                          </span>
                        </div>
                        
                        <span className="text-sm font-medium text-primary flex items-center gap-1 group-hover:gap-2 transition-all">
                          {t('articlesPage.readMore')}
                          <ArrowRight className="h-4 w-4" />
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="text-center py-20">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
                  <Search className="h-8 w-8 text-muted-foreground" />
                </div>
                <h3 className="font-semibold text-foreground text-lg mb-2">
                  {t('articlesPage.noArticlesFound')}
                </h3>
                <p className="text-muted-foreground">
                  {t('articlesPage.noArticlesHint')}
                </p>
                <Button
                  variant="outline"
                  className="mt-4"
                  onClick={() => {
                    setSearchQuery("");
                    setSearchParams({});
                  }}
                >
                  {t('articlesPage.resetFilter')}
                </Button>
              </div>
            )}
          </div>
        </section>

        {/* Tags Section */}
        <section className="py-12 border-t bg-muted/30">
          <div className="container mx-auto px-4">
            <div className="flex items-center gap-2 mb-4">
              <Tag className="h-5 w-5 text-primary" />
              <h3 className="font-semibold text-foreground">{t('articlesPage.popularTags')}</h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {popularTags.map((tag) => (
                <button
                  key={tag}
                  onClick={() => setSearchQuery(tag)}
                  className="px-3 py-1.5 rounded-full text-sm bg-background border hover:border-primary/50 hover:text-primary transition-colors"
                >
                  #{tag}
                </button>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
