import { supabase } from "@/lib/supabase";

export interface NewsletterSubscriber {
  id: string;
  email: string;
  name?: string;
  is_active: boolean;
  source: string;
  subscribed_at: string;
  unsubscribed_at?: string;
  preferences?: Record<string, any>;
}

export interface SubscribeInput {
  email: string;
  name?: string;
  source?: string;
}

class NewsletterService {
  // Subscribe to newsletter
  async subscribe(input: SubscribeInput): Promise<NewsletterSubscriber> {
    const { data, error } = await supabase
      .from('newsletter_subscribers')
      .insert({
        email: input.email.toLowerCase().trim(),
        name: input.name?.trim() || null,
        source: input.source || 'website',
        is_active: true,
      })
      .select()
      .single();

    if (error) {
      // If email already exists, try to reactivate
      if (error.code === '23505') {
        const { data: existing, error: updateError } = await supabase
          .from('newsletter_subscribers')
          .update({
            is_active: true,
            unsubscribed_at: null,
            name: input.name?.trim() || undefined,
            updated_at: new Date().toISOString(),
          })
          .eq('email', input.email.toLowerCase().trim())
          .select()
          .single();

        if (updateError) {
          console.error('Error reactivating subscription:', updateError);
          throw new Error('Email sudah terdaftar dalam newsletter');
        }

        return existing as NewsletterSubscriber;
      }

      console.error('Error subscribing to newsletter:', error);
      throw error;
    }

    return data as NewsletterSubscriber;
  }

  // Unsubscribe using token
  async unsubscribe(token: string): Promise<boolean> {
    const { data, error } = await supabase
      .rpc('unsubscribe_from_newsletter', { p_token: token });

    if (error) {
      console.error('Error unsubscribing:', error);
      throw error;
    }

    return data as boolean;
  }

  // Check if email is subscribed
  async isSubscribed(email: string): Promise<boolean> {
    const { data, error } = await supabase
      .from('newsletter_subscribers')
      .select('is_active')
      .eq('email', email.toLowerCase().trim())
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return false;
      }
      console.error('Error checking subscription:', error);
      throw error;
    }

    return data?.is_active || false;
  }

  // Get subscriber stats (admin only)
  async getStats(): Promise<{
    active_subscribers: number;
    unsubscribed_count: number;
    total_subscribers: number;
    new_this_month: number;
  }> {
    const { data, error } = await supabase
      .from('newsletter_stats')
      .select('*')
      .single();

    if (error) {
      console.error('Error getting newsletter stats:', error);
      throw error;
    }

    return data as any;
  }
}

export const newsletterService = new NewsletterService();
export default newsletterService;
