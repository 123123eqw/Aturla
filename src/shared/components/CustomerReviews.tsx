import { Star, Quote } from 'lucide-react';

const reviews = [
  {
    id: 1,
    name: "Alex Johnson",
    avatar: "AJ",
    rating: 5,
    comment: "Excellent service! The digital products are top quality and delivery was instant. Very satisfied with my purchase.",
    product: "Adobe Creative Cloud"
  },
  {
    id: 2,
    name: "Sarah Chen",
    avatar: "SC",
    rating: 5,
    comment: "Best digital store I've found. Great prices, fast delivery, and amazing customer support. Highly recommend!",
    product: "Netflix Premium"
  },
  {
    id: 3,
    name: "Michael Rodriguez",
    avatar: "MR",
    rating: 5,
    comment: "Smooth transaction and instant delivery. The product works perfectly. Will definitely buy again!",
    product: "Spotify Premium"
  },
  {
    id: 4,
    name: "Emma Wilson",
    avatar: "EW",
    rating: 5,
    comment: "Outstanding service! The team is very responsive and the products are genuine. 5 stars!",
    product: "Canva Pro"
  },
  {
    id: 5,
    name: "David Kim",
    avatar: "DK",
    rating: 5,
    comment: "Fast delivery and great customer support. The subscription works perfectly. Very happy customer!",
    product: "YouTube Premium"
  },
  {
    id: 6,
    name: "Lisa Anderson",
    avatar: "LA",
    rating: 5,
    comment: "Amazing experience! The process was smooth and the product quality exceeded my expectations.",
    product: "Microsoft 365"
  }
];

export default function CustomerReviews() {
  // Duplicate reviews for infinite scroll
  const duplicatedReviewsLeft = [...reviews, ...reviews];
  const duplicatedReviewsRight = [...reviews, ...reviews];

  return (
    <section className="py-20 relative overflow-hidden">
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-primary/5" />
      
      <div className="container relative z-10">
        {/* Header */}
        <div className="text-center mb-16">
          <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground mb-4">
            What Our <span className="text-gradient">Customers Say</span>
          </h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Trusted by thousands of happy users worldwide
          </p>
        </div>

        {/* Top Slider - Moving Left */}
        <div className="mb-8">
          <div className="relative overflow-hidden">
            <div className="flex track-left">
              {duplicatedReviewsLeft.map((review, index) => (
                <div
                  key={`${review.id}-left-${index}`}
                  className="flex-shrink-0 w-80 mx-4"
                >
                  <div className="glass rounded-2xl p-6 h-full glow-primary">
                    {/* Quote Icon */}
                    <div className="flex items-center gap-3 mb-4">
                      <Quote className="w-5 h-5 text-primary" />
                      <div className="flex gap-1">
                        {[...Array(review.rating)].map((_, i) => (
                          <Star key={i} className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                        ))}
                      </div>
                    </div>
                    
                    {/* Comment */}
                    <p className="text-foreground mb-4 line-clamp-3">
                      "{review.comment}"
                    </p>
                    
                    {/* Customer Info */}
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center">
                        <span className="text-sm font-display font-semibold text-primary">
                          {review.avatar}
                        </span>
                      </div>
                      <div>
                        <p className="font-display font-semibold text-foreground text-sm">
                          {review.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {review.product}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Slider - Moving Right */}
        <div>
          <div className="relative overflow-hidden">
            <div className="flex track-right">
              {duplicatedReviewsRight.map((review, index) => (
                <div
                  key={`${review.id}-right-${index}`}
                  className="flex-shrink-0 w-80 mx-4"
                >
                  <div className="glass rounded-2xl p-6 h-full glow-primary">
                    {/* Quote Icon */}
                    <div className="flex items-center gap-3 mb-4">
                      <Quote className="w-5 h-5 text-primary" />
                      <div className="flex gap-1">
                        {[...Array(review.rating)].map((_, i) => (
                          <Star key={i} className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                        ))}
                      </div>
                    </div>
                    
                    {/* Comment */}
                    <p className="text-foreground mb-4 line-clamp-3">
                      "{review.comment}"
                    </p>
                    
                    {/* Customer Info */}
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center">
                        <span className="text-sm font-display font-semibold text-primary">
                          {review.avatar}
                        </span>
                      </div>
                      <div>
                        <p className="font-display font-semibold text-foreground text-sm">
                          {review.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {review.product}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
