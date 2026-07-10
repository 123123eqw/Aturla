import { supabase } from '@/lib/supabase';

// ============================================
// TYPES
// ============================================
export type TicketCategory = 'order' | 'payment' | 'account' | 'product' | 'refund' | 'technical' | 'other';
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TicketStatus = 'open' | 'in_progress' | 'waiting_customer' | 'waiting_admin' | 'resolved' | 'closed';

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  userId: string;
  subject: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  orderId: string | null;
  assignedTo: string | null;
  assignedName?: string;
  resolvedAt: string | null;
  closedAt: string | null;
  satisfactionRating: number | null;
  createdAt: string;
  updatedAt: string;
  lastMessage?: string;
  messageCount?: number;
}

export interface TicketMessage {
  id: string;
  ticketId: string;
  senderId: string;
  senderName?: string;
  senderAvatar?: string;
  message: string;
  isAdmin: boolean;
  isInternalNote: boolean;
  attachments: string[];
  createdAt: string;
}

export interface CreateTicketRequest {
  subject: string;
  category: TicketCategory;
  priority?: TicketPriority;
  message: string;
  orderId?: string;
}

// ============================================
// SERVICE
// ============================================
export const TicketService = {
  /**
   * Create a new support ticket
   */
  async createTicket(req: CreateTicketRequest): Promise<{ success: boolean; ticketNumber?: string; error?: string }> {
    try {
      const user = (await supabase.auth.getUser()).data.user;
      if (!user) return { success: false, error: 'Not authenticated' };

      const { data, error } = await supabase.rpc('create_support_ticket', {
        p_user_id: user.id,
        p_subject: req.subject,
        p_category: req.category,
        p_priority: req.priority || 'medium',
        p_message: req.message,
        p_order_id: req.orderId || null,
      });

      if (error) return { success: false, error: error.message };
      return { success: true, ticketNumber: data?.ticket_number };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Unknown error' };
    }
  },

  /**
   * Get user's tickets
   */
  async getMyTickets(status?: TicketStatus): Promise<SupportTicket[]> {
    let query = supabase
      .from('support_tickets')
      .select('*')
      .order('created_at', { ascending: false });

    if (status) {
      query = query.eq('status', status);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    return (data || []).map(this.mapTicket);
  },

  /**
   * Get single ticket with messages
   */
  async getTicketDetail(ticketId: string): Promise<{ ticket: SupportTicket; messages: TicketMessage[] } | null> {
    const { data: ticket } = await supabase
      .from('support_tickets')
      .select('*')
      .eq('id', ticketId)
      .single();

    if (!ticket) return null;

    const { data: messages } = await supabase
      .from('ticket_messages')
      .select('*, sender:profiles(name, avatar_url)')
      .eq('ticket_id', ticketId)
      .eq('is_internal_note', false)
      .order('created_at', { ascending: true });

    return {
      ticket: this.mapTicket(ticket),
      messages: (messages || []).map((m: any) => ({
        id: m.id,
        ticketId: m.ticket_id,
        senderId: m.sender_id,
        senderName: m.sender?.name || 'Unknown',
        senderAvatar: m.sender?.avatar_url,
        message: m.message,
        isAdmin: m.is_admin,
        isInternalNote: m.is_internal_note,
        attachments: m.attachments || [],
        createdAt: m.created_at,
      })),
    };
  },

  /**
   * Send a message on a ticket
   */
  async sendMessage(ticketId: string, message: string): Promise<{ success: boolean; error?: string }> {
    try {
      const user = (await supabase.auth.getUser()).data.user;
      if (!user) return { success: false, error: 'Not authenticated' };

      const { error } = await supabase.from('ticket_messages').insert({
        ticket_id: ticketId,
        sender_id: user.id,
        message,
        is_admin: false,
        is_internal_note: false,
      });

      if (error) return { success: false, error: error.message };

      // Update ticket status to waiting_admin
      await supabase
        .from('support_tickets')
        .update({ status: 'waiting_admin', updated_at: new Date().toISOString() })
        .eq('id', ticketId);

      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Unknown error' };
    }
  },

  /**
   * Rate ticket resolution
   */
  async rateTicket(ticketId: string, rating: number, comment?: string): Promise<{ success: boolean }> {
    const { error } = await supabase
      .from('support_tickets')
      .update({
        satisfaction_rating: rating,
        satisfaction_comment: comment || null,
      })
      .eq('id', ticketId);

    return { success: !error };
  },

  /**
   * Close a ticket (user action)
   */
  async closeTicket(ticketId: string): Promise<{ success: boolean }> {
    const { error } = await supabase
      .from('support_tickets')
      .update({ status: 'closed', closed_at: new Date().toISOString() })
      .eq('id', ticketId);

    return { success: !error };
  },

  // ============================================
  // ADMIN METHODS
  // ============================================

  /**
   * Get all tickets (admin)
   */
  async getAllTickets(filters?: {
    status?: TicketStatus;
    category?: TicketCategory;
    priority?: TicketPriority;
    limit?: number;
    offset?: number;
  }): Promise<{ tickets: SupportTicket[]; total: number }> {
    let query = supabase
      .from('support_tickets')
      .select('*, assigned:profiles!support_tickets_assigned_to_fkey(name)', { count: 'exact' })
      .order('created_at', { ascending: false });

    if (filters?.status) query = query.eq('status', filters.status);
    if (filters?.category) query = query.eq('category', filters.category);
    if (filters?.priority) query = query.eq('priority', filters.priority);
    if (filters?.limit) query = query.limit(filters.limit);
    if (filters?.offset) query = query.range(filters.offset, filters.offset + (filters.limit || 20) - 1);

    const { data, count, error } = await query;
    if (error) throw new Error(error.message);

    return {
      tickets: (data || []).map((t: any) => ({
        ...this.mapTicket(t),
        assignedName: t.assigned?.name,
      })),
      total: count || 0,
    };
  },

  /**
   * Assign ticket to admin
   */
  async assignTicket(ticketId: string, adminId: string): Promise<{ success: boolean }> {
    const { error } = await supabase
      .from('support_tickets')
      .update({ assigned_to: adminId, status: 'in_progress' })
      .eq('id', ticketId);

    return { success: !error };
  },

  /**
   * Admin reply to ticket
   */
  async adminReply(ticketId: string, message: string, isInternalNote = false): Promise<{ success: boolean }> {
    const user = (await supabase.auth.getUser()).data.user;
    if (!user) return { success: false };

    const { error } = await supabase.from('ticket_messages').insert({
      ticket_id: ticketId,
      sender_id: user.id,
      message,
      is_admin: true,
      is_internal_note: isInternalNote,
    });

    if (error) return { success: false };

    // Update ticket status
    if (!isInternalNote) {
      await supabase
        .from('support_tickets')
        .update({ status: 'waiting_customer', updated_at: new Date().toISOString() })
        .eq('id', ticketId);
    }

    return { success: true };
  },

  /**
   * Resolve ticket (admin)
   */
  async resolveTicket(ticketId: string): Promise<{ success: boolean }> {
    const { error } = await supabase
      .from('support_tickets')
      .update({ status: 'resolved', resolved_at: new Date().toISOString() })
      .eq('id', ticketId);

    return { success: !error };
  },

  // Helper
  mapTicket(t: any): SupportTicket {
    return {
      id: t.id,
      ticketNumber: t.ticket_number,
      userId: t.user_id,
      subject: t.subject,
      category: t.category,
      priority: t.priority,
      status: t.status,
      orderId: t.order_id,
      assignedTo: t.assigned_to,
      resolvedAt: t.resolved_at,
      closedAt: t.closed_at,
      satisfactionRating: t.satisfaction_rating,
      createdAt: t.created_at,
      updatedAt: t.updated_at,
    };
  },
};

export default TicketService;
