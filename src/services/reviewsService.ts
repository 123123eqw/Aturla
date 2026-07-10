import { supabase } from "@/lib/supabase";
import { getUserWithLock } from "@/lib/supabase-lock";

export interface Review {
  id: string;
  product_id: string;
  user_id?: string;
  user_name: string;
  user_email?: string;
  rating: number;
  title?: string;
  comment: string;
  is_verified_purchase: boolean;
  is_approved: boolean;
  helpful_count: number;
  images?: string[];
  created_at: string;
  updated_at: string;
}

export interface CreateReviewInput {
  product_id: string;
  user_name: string;
  user_email?: string;
  rating: number;
  title?: string;
  comment: string;
  images?: string[];
  user_id?: string | null;
}

class ReviewsService {
  // Get reviews for a product
  async getProductReviews(productId: string, options?: {
    limit?: number;
    offset?: number;
    rating?: number;
    verifiedOnly?: boolean;
    sortBy?: 'newest' | 'highest' | 'lowest' | 'helpful';
  }): Promise<{ reviews: Review[]; count: number }> {
    const { limit = 10, offset = 0, rating, verifiedOnly, sortBy = 'newest' } = options || {};

    let query = supabase
      .from('product_reviews')
      .select('*', { count: 'exact' })
      .eq('product_id', productId)
      .eq('is_approved', true);

    if (rating) {
      query = query.eq('rating', rating);
    }

    if (verifiedOnly) {
      query = query.eq('is_verified_purchase', true);
    }

    // Apply sorting
    switch (sortBy) {
      case 'newest':
        query = query.order('created_at', { ascending: false });
        break;
      case 'highest':
        query = query.order('rating', { ascending: false });
        break;
      case 'lowest':
        query = query.order('rating', { ascending: true });
        break;
      case 'helpful':
        query = query.order('helpful_count', { ascending: false });
        break;
    }

    query = query.range(offset, offset + limit - 1);

    const { data, error, count } = await query;

    if (error) {
      throw error;
    }

    return { reviews: data as Review[], count: count || 0 };
  }

  // Create a new review (goes to pending approval)
  async createReview(input: CreateReviewInput): Promise<Review> {
    const reviewData = {
      ...input,
      is_approved: false, // All reviews require admin approval
    };
    // Remove user_id from input if not provided (service will handle auth)
    if (!reviewData.user_id) {
      delete (reviewData as any).user_id;
    }

    const { data, error } = await supabase
      .from('product_reviews')
      .insert(reviewData)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data as Review;
  }

  // Update a review
  async updateReview(reviewId: string, updates: Partial<CreateReviewInput>): Promise<Review> {
    const { data: user } = await getUserWithLock();
    
    const { data, error } = await supabase
      .from('product_reviews')
      .update(updates)
      .eq('id', reviewId)
      .eq('user_id', user?.user?.id) // Ensure user can only update their own review
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data as Review;
  }

  // Delete a review
  async deleteReview(reviewId: string): Promise<void> {
    const { data: user } = await getUserWithLock();
    
    const { error } = await supabase
      .from('product_reviews')
      .delete()
      .eq('id', reviewId)
      .eq('user_id', user?.user?.id); // Ensure user can only delete their own review

    if (error) {
      throw error;
    }
  }

  // Mark review as helpful
  async markHelpful(reviewId: string): Promise<void> {
    const { data: user } = await getUserWithLock();
    
    if (!user?.user) {
      throw new Error('Must be logged in to mark helpful');
    }

    const { error } = await supabase
      .from('review_votes')
      .insert({
        review_id: reviewId,
        user_id: user.user.id,
        is_helpful: true,
      });

    if (error) {
      // If already voted, ignore the error
      if (error.code === '23505') {
        return;
      }
      throw error;
    }
  }

  // Remove helpful mark
  async removeHelpful(reviewId: string): Promise<void> {
    const { data: user } = await getUserWithLock();
    
    if (!user?.user) {
      throw new Error('Must be logged in to remove helpful mark');
    }

    const { error } = await supabase
      .from('review_votes')
      .delete()
      .eq('review_id', reviewId)
      .eq('user_id', user.user.id);

    if (error) {
      throw error;
    }
  }

  // Check if user has already reviewed a product
  async hasUserReviewed(productId: string): Promise<boolean> {
    const { data: user } = await getUserWithLock();
    
    if (!user?.user) {
      return false;
    }

    const { data, error } = await supabase
      .from('product_reviews')
      .select('id')
      .eq('product_id', productId)
      .eq('user_id', user.user.id)
      .maybeSingle();

    if (error) {
      // Table might not exist or RLS blocking — treat as "not reviewed"
      console.warn('[ReviewsService] hasUserReviewed error:', error.message);
      return false;
    }
    return !!data;
  }

  // Get user's review for a product
  async getUserReview(productId: string): Promise<Review | null> {
    const { data: user } = await getUserWithLock();
    
    if (!user?.user) {
      return null;
    }

    const { data, error } = await supabase
      .from('product_reviews')
      .select('*')
      .eq('product_id', productId)
      .eq('user_id', user.user.id)
      .maybeSingle();

    if (error) {
      // Table might not exist or RLS blocking — treat as "no review"
      console.warn('[ReviewsService] getUserReview error:', error.message);
      return null;
    }

    return data as Review | null;
  }

  // Get pending reviews (for admin)
  async getPendingReviews(): Promise<(Review & { product_name?: string; product_slug?: string; reviewer_type?: string })[]> {
    const { data, error } = await supabase
      .from('pending_reviews')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return data as (Review & { product_name?: string; product_slug?: string; reviewer_type?: string })[];
  }

  // Get all reviews including pending (for admin)
  async getAllReviews(options?: {
    limit?: number;
    offset?: number;
    status?: 'approved' | 'pending' | 'all';
  }): Promise<{ reviews: Review[]; count: number }> {
    const { limit = 50, offset = 0, status = 'all' } = options || {};

    let query = supabase
      .from('product_reviews')
      .select('*', { count: 'exact' });

    if (status === 'approved') {
      query = query.eq('is_approved', true);
    } else if (status === 'pending') {
      query = query.eq('is_approved', false);
    }

    query = query.order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    const { data, error, count } = await query;

    if (error) {
      throw error;
    }

    return { reviews: data as Review[], count: count || 0 };
  }

  // Approve a review (admin only)
  async approveReview(reviewId: string): Promise<Review> {
    const { data, error } = await supabase
      .from('product_reviews')
      .update({ is_approved: true })
      .eq('id', reviewId)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data as Review;
  }

  // Reject/Delete a review (admin only)
  async rejectReview(reviewId: string): Promise<void> {
    const { error } = await supabase
      .from('product_reviews')
      .delete()
      .eq('id', reviewId);

    if (error) {
      throw error;
    }
  }

  // Get review stats for admin dashboard
  async getReviewStatsForAdmin(): Promise<{
    total: number;
    approved: number;
    pending: number;
    today: number;
  }> {
    const { data, error } = await supabase
      .from('product_reviews')
      .select('is_approved, created_at');

    if (error) {
      throw error;
    }

    const today = new Date().toISOString().split('T')[0];
    const reviews = data || [];

    return {
      total: reviews.length,
      approved: reviews.filter(r => r.is_approved).length,
      pending: reviews.filter(r => !r.is_approved).length,
      today: reviews.filter(r => r.created_at?.startsWith(today)).length,
    };
  }
}

export const reviewsService = new ReviewsService();
export default reviewsService;
