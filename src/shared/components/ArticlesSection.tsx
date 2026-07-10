import { Link } from "react-router-dom";
import { articles } from "@/data/articles";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { ArrowRight, Calendar, Clock } from "lucide-react";

export default function ArticlesSection() {
  // Get featured articles first, then others
  const featuredArticles = articles.filter(a => a.featured);
  const otherArticles = articles.filter(a => !a.featured);
  const displayArticles = [...featuredArticles, ...otherArticles].slice(0, 12);

  return (
    <section id="articles" className="py-4 bg-gray-50/50 dark:bg-gray-900/50">
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-xl md:text-2xl font-bold text-foreground mb-1">
              Artikel & <span className="text-primary">Tips</span>
            </h2>
            <p className="text-sm text-muted-foreground max-w-md">
              Panduan dan tutorial untuk produk digital terbaik.
            </p>
          </div>
          
          <Link to="/articles">
            <Button variant="outline" size="sm" className="gap-1">
              Lihat Semua
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>


        {/* Articles Slider */}
        <div className="relative">
          <div
            className="flex gap-4 overflow-x-auto scroll-smooth pb-4 scrollbar-hide snap-x snap-mandatory"
            style={{
              scrollbarWidth: "none",
              msOverflowStyle: "none",
              WebkitOverflowScrolling: "touch"
            }}
          >
            {displayArticles.map((article, index) => (
              <article
                key={article.id}
                className="group flex-shrink-0 w-[260px] md:w-[280px] snap-start"
              >
                <Link
                  to={`/article/${article.slug}`}
                  className="block h-full rounded-2xl overflow-hidden bg-card border transition-all duration-300 hover:border-primary/50 hover:shadow-lg"
                >
                  {/* Article Image */}
                  <div className="relative h-36 overflow-hidden">
                    <img
                      src={article.image}
                      alt={article.title}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                    
                    {/* Category Badge */}
                    <div className="absolute top-3 left-3">
                      <Badge variant="secondary" className="text-xs">
                        {article.category}
                      </Badge>
                    </div>
                    
                    {/* Featured Badge */}
                    {article.featured && (
                      <div className="absolute top-3 right-3">
                        <Badge className="bg-primary text-primary-foreground text-xs">
                          Featured
                        </Badge>
                      </div>
                    )}
                    
                    {/* Read Time */}
                    <div className="absolute bottom-3 left-3 flex items-center gap-1 text-white/90 text-xs">
                      <Clock className="h-3 w-3" />
                      {article.readTime || 5} menit
                    </div>
                  </div>

                  {/* Article Content */}
                  <div className="p-4">
                    <h3 className="font-semibold text-foreground text-sm mb-1 line-clamp-2 group-hover:text-primary transition-colors">
                      {article.title}
                    </h3>
                    <p className="text-xs text-muted-foreground mb-3 line-clamp-2">
                      {article.description}
                    </p>

                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {article.date}
                      </span>
                      <span className="inline-flex items-center text-xs font-medium text-primary">
                        Baca
                        <ArrowRight className="ml-1 h-3 w-3" />
                      </span>
                    </div>
                  </div>
                </Link>
              </article>
            ))}
          </div>
        </div>
        
      </div>

      {/* Hide scrollbar CSS */}
      <style>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
      `}</style>
    </section>
  );
}
