import { useState, useEffect, useCallback } from "react";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { StarRating } from "./StarRating";
import ReviewForm from "./ReviewForm";
import { reviewsService, Review } from "@/services/reviewsService";
import { useAuth } from "@/features/auth";
import { useToast } from "@/shared/hooks";
import {
  ThumbsUp,
  CheckCircle,
  ChevronDown,
  Filter,
  Loader2,
  MessageSquare,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ProductReviewsProps {
  productId: string;
  productName: string;
}

type SortOption = "newest" | "highest" | "lowest" | "helpful";

export default function ProductReviews({ productId, productName }: ProductReviewsProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);
  const [selectedRating, setSelectedRating] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [showForm, setShowForm] = useState(false);
  const [userReview, setUserReview] = useState<Review | null>(null);
  const [helpfulVotes, setHelpfulVotes] = useState<Set<string>>(new Set());

  const limit = 5;

  const fetchReviews = useCallback(async (reset = false) => {
    if (reset) {
      setIsLoading(true);
    } else {
      setIsLoadingMore(true);
    }

    try {
      const currentOffset = reset ? 0 : offset;
      
      const [reviewsData, userReviewData] = await Promise.all([
        reviewsService.getProductReviews(productId, {
          limit,
          offset: currentOffset,
          rating: selectedRating || undefined,
          sortBy,
        }),
        user ? reviewsService.getUserReview(productId) : Promise.resolve(null),
      ]);

      if (reset) {
        setReviews(reviewsData.reviews);
        setOffset(limit);
      } else {
        setReviews((prev) => [...prev, ...reviewsData.reviews]);
        setOffset((prev) => prev + limit);
      }

      setHasMore(reviewsData.reviews.length === limit);
      setUserReview(userReviewData);
    } catch (error) {
      console.error("Error fetching reviews:", error);
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  }, [productId, selectedRating, sortBy, offset, user]);

  useEffect(() => {
    fetchReviews(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, selectedRating, sortBy]);

  const handleLoadMore = () => {
    fetchReviews(false);
  };

  const handleMarkHelpful = async (reviewId: string) => {
    if (!user) {
      toast({
        title: "Login diperlukan",
        description: "Silakan login untuk menandai review sebagai helpful",
        variant: "destructive",
      });
      return;
    }

    try {
      const isAlreadyVoted = helpfulVotes.has(reviewId);

      if (isAlreadyVoted) {
        await reviewsService.removeHelpful(reviewId);
        setHelpfulVotes((prev) => {
          const newSet = new Set(prev);
          newSet.delete(reviewId);
          return newSet;
        });
        toast({ title: "Vote dihapus" });
      } else {
        await reviewsService.markHelpful(reviewId);
        setHelpfulVotes((prev) => new Set(prev).add(reviewId));
        toast({ title: "Review ditandai sebagai helpful" });
      }

      // Update helpful count in local state
      setReviews((prev) =>
        prev.map((review) =>
          review.id === reviewId
            ? {
                ...review,
                helpful_count: isAlreadyVoted
                  ? review.helpful_count - 1
                  : review.helpful_count + 1,
              }
            : review
        )
      );
    } catch (error) {
      toast({
        title: "Gagal",
        description: "Terjadi kesalahan. Silakan coba lagi.",
        variant: "destructive",
      });
    }
  };

  const handleReviewSubmitted = () => {
    setShowForm(false);
    fetchReviews(true);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-[#685AFF]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filters and Write Review Button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-gray-500" />
          <Tabs value={selectedRating?.toString() || "all"} onValueChange={(v) => setSelectedRating(v === "all" ? null : parseInt(v))}>
            <TabsList>
              <TabsTrigger value="all">Semua</TabsTrigger>
              <TabsTrigger value="5">5★</TabsTrigger>
              <TabsTrigger value="4">4★</TabsTrigger>
              <TabsTrigger value="3">3★</TabsTrigger>
              <TabsTrigger value="2">2★</TabsTrigger>
              <TabsTrigger value="1">1★</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="px-3 py-2 rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm"
          >
            <option value="newest">Terbaru</option>
            <option value="highest">Rating Tertinggi</option>
            <option value="lowest">Rating Terendah</option>
            <option value="helpful">Paling Bermanfaat</option>
          </select>

          <Button
            onClick={() => setShowForm(!showForm)}
            variant={showForm ? "outline" : "default"}
            className={!showForm ? "bg-[#685AFF] hover:bg-[#574AE2]" : ""}
          >
            {showForm ? "Batal" : userReview ? "Edit Review" : "Tulis Review"}
          </Button>
        </div>
      </div>

      {/* Review Form */}
      {showForm && (
        <ReviewForm
          productId={productId}
          productName={productName}
          onReviewSubmitted={handleReviewSubmitted}
          existingReview={userReview}
        />
      )}

      {/* Reviews List */}
      <div className="space-y-4">
        {reviews.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <MessageSquare className="h-12 w-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                Belum ada review
              </h3>
              <p className="text-gray-500 mb-4">
                Jadilah yang pertama memberikan review untuk produk ini!
              </p>
              {!showForm && (
                <Button
                  onClick={() => setShowForm(true)}
                  className="bg-[#685AFF] hover:bg-[#574AE2]"
                >
                  Tulis Review
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <>
            {reviews.map((review) => (
              <Card key={review.id}>
                <CardContent className="p-6">
                  {/* Header */}
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#685AFF] to-purple-500 flex items-center justify-center text-white font-bold">
                        {review.user_name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium">{review.user_name}</p>
                        <StarRating rating={review.rating} size="sm" />
                      </div>
                    </div>
                    <span className="text-sm text-gray-500">
                      {new Date(review.created_at).toLocaleDateString("id-ID", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>

                  {/* Title */}
                  {review.title && (
                    <h4 className="font-semibold mb-2">{review.title}</h4>
                  )}

                  {/* Comment */}
                  <p className="text-gray-700 dark:text-gray-300 mb-4">
                    {review.comment}
                  </p>

                  {/* Helpful Button & Verified Purchase */}
                  <div className="flex items-center justify-between">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleMarkHelpful(review.id)}
                      className={cn(
                        "text-gray-500 h-8",
                        helpfulVotes.has(review.id) && "text-[#685AFF] bg-[#685AFF]/10"
                      )}
                    >
                      <ThumbsUp className={cn("h-4 w-4 mr-1", helpfulVotes.has(review.id) && "fill-current")} />
                      Helpful ({review.helpful_count})
                    </Button>
                    {review.is_verified_purchase ? (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 border border-emerald-200">
                        <CheckCircle className="h-3 w-3" />
                        Verified Purchase
                      </span>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            ))}

            {/* Load More */}
            {hasMore && (
              <div className="text-center pt-4">
                <Button
                  variant="outline"
                  onClick={handleLoadMore}
                  disabled={isLoadingMore}
                  className="w-full sm:w-auto"
                >
                  {isLoadingMore ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Memuat...
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-4 w-4 mr-2" />
                      Lihat Review Lainnya
                    </>
                  )}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
