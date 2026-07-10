import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Textarea } from "@/shared/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import {
  MessageCircle,
  CheckCircle,
  Send,
  ArrowLeft,
  Loader2,
  UserCheck,
  Clock,
  AlertCircle,
  XCircle,
} from "lucide-react";
import { useToast } from "@/shared/hooks/use-toast";
import { TicketService, type TicketStatus, type SupportTicket } from "@/services/ticket.service";
import { supabase } from "@/lib/supabase";
import { format } from "date-fns";
import { DataTable, type ColumnDef } from "@/shared/components/DataTable";

const STATUS_CONFIG: Record<TicketStatus, { label: string; color: string }> = {
  open: { label: 'Open', color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' },
  in_progress: { label: 'In Progress', color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300' },
  waiting_customer: { label: 'Waiting Customer', color: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300' },
  waiting_admin: { label: 'Waiting Admin', color: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300' },
  resolved: { label: 'Resolved', color: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' },
  closed: { label: 'Closed', color: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400' },
};

const PRIORITY_CONFIG: Record<string, { label: string; color: string }> = {
  low: { label: 'Low', color: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400' },
  medium: { label: 'Medium', color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' },
  high: { label: 'High', color: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300' },
  urgent: { label: 'Urgent', color: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300' },
};

export default function AdminTickets() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [replyMessage, setReplyMessage] = useState("");
  const [isInternalNote, setIsInternalNote] = useState(false);

  // ── Fetch tickets with smart polling ─────────────────────────────────────
  // Polling 30s saat tab visible, stop saat tab hidden.
  // Instant refresh via queryClient.invalidateQueries dari mutations.
  const { data: ticketsData, isLoading } = useQuery({
    queryKey: ['admin-tickets', statusFilter],
    queryFn: () => TicketService.getAllTickets({
      status: statusFilter !== 'all' ? statusFilter as TicketStatus : undefined,
      limit: 50,
    }),
    refetchInterval: 30_000,              // Poll every 30s
    refetchIntervalInBackground: false,   // Stop polling saat tab hidden
    refetchOnWindowFocus: true,           // Refresh saat kembali ke tab
    staleTime: 30_000,                    // Data fresh 30s
  });

  // ── Fetch ticket detail ───────────────────────────────────────────────────
  const { data: ticketDetail } = useQuery({
    queryKey: ['admin-ticket-detail', selectedTicketId],
    queryFn: async () => {
      if (!selectedTicketId) return null;
      const { data: ticket } = await supabase
        .from('support_tickets')
        .select('*, user:profiles!support_tickets_user_id_fkey(name, email)')
        .eq('id', selectedTicketId)
        .single();

      const { data: messages } = await supabase
        .from('ticket_messages')
        .select('*, sender:profiles(name, avatar_url)')
        .eq('ticket_id', selectedTicketId)
        .order('created_at', { ascending: true });

      return { ticket, messages: messages || [] };
    },
    enabled: !!selectedTicketId,
  });

  // ── Mutations ─────────────────────────────────────────────────────────────
  const replyMutation = useMutation({
    mutationFn: () => TicketService.adminReply(selectedTicketId!, replyMessage, isInternalNote),
    onSuccess: () => {
      setReplyMessage("");
      queryClient.invalidateQueries({ queryKey: ['admin-ticket-detail', selectedTicketId] });
      queryClient.invalidateQueries({ queryKey: ['admin-tickets'] });
      toast({ title: isInternalNote ? '📝 Internal note added' : '✅ Reply sent' });
    },
    onError: (err: Error) => {
      toast({ title: 'Gagal kirim balasan', description: err.message, variant: 'destructive' });
    },
  });

  const resolveMutation = useMutation({
    mutationFn: () => TicketService.resolveTicket(selectedTicketId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-tickets'] });
      queryClient.invalidateQueries({ queryKey: ['admin-ticket-detail', selectedTicketId] });
      toast({ title: '✅ Ticket resolved' });
    },
    onError: (err: Error) => {
      toast({ title: 'Gagal resolve ticket', description: err.message, variant: 'destructive' });
    },
  });

  const assignMutation = useMutation({
    mutationFn: async () => {
      const user = (await supabase.auth.getUser()).data.user;
      if (user) await TicketService.assignTicket(selectedTicketId!, user.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-tickets'] });
      queryClient.invalidateQueries({ queryKey: ['admin-ticket-detail', selectedTicketId] });
      toast({ title: '✅ Ticket assigned to you' });
    },
    onError: (err: Error) => {
      toast({ title: 'Gagal assign ticket', description: err.message, variant: 'destructive' });
    },
  });

  const tickets = ticketsData?.tickets || [];

  // ── TanStack Table columns ──────────────────────────────────────────────────
  const columns = useMemo<ColumnDef<SupportTicket, unknown>[]>(() => [
    {
      id: 'ticket',
      header: 'Ticket',
      accessorKey: 'subject',
      cell: ({ row }) => (
        <div>
          <p className="text-xs text-muted-foreground font-mono">{row.original.ticketNumber}</p>
          <p className="font-medium line-clamp-1">{row.original.subject}</p>
        </div>
      ),
    },
    {
      id: 'customer',
      header: 'Customer',
      accessorKey: 'userId',
      cell: ({ row }) => <CustomerCell userId={row.original.userId} />,
    },
    {
      id: 'category',
      header: 'Category',
      accessorKey: 'category',
      cell: ({ row }) => <span className="capitalize text-xs">{row.original.category}</span>,
    },
    {
      id: 'priority',
      header: 'Priority',
      accessorKey: 'priority',
      cell: ({ row }) => (
        <Badge className={`${PRIORITY_CONFIG[row.original.priority]?.color} text-xs`}>
          {row.original.priority}
        </Badge>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'status',
      cell: ({ row }) => (
        <Badge className={`${STATUS_CONFIG[row.original.status as TicketStatus]?.color} text-xs`}>
          {STATUS_CONFIG[row.original.status as TicketStatus]?.label}
        </Badge>
      ),
    },
    {
      id: 'assigned',
      header: 'Assigned',
      accessorKey: 'assignedName',
      cell: ({ row }) => <span className="text-xs">{row.original.assignedName || '—'}</span>,
    },
    {
      id: 'date',
      header: 'Date',
      accessorKey: 'createdAt',
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {format(new Date(row.original.createdAt), 'dd/MM/yy HH:mm')}
        </span>
      ),
    },
  ], []);

  // ── Stats ─────────────────────────────────────────────────────────────────
  const allTickets = tickets; // when statusFilter is 'all' this covers all loaded tickets
  const openCount = allTickets.filter(t => t.status === 'open').length;
  const pendingCount = allTickets.filter(t => t.status === 'waiting_admin').length;
  const progressCount = allTickets.filter(t => t.status === 'in_progress').length;
  const resolvedCount = allTickets.filter(t => t.status === 'resolved' || t.status === 'closed').length;
  const urgentCount = allTickets.filter(t => t.priority === 'urgent' || t.priority === 'high').length;

  // ── Ticket detail view ────────────────────────────────────────────────────
  if (selectedTicketId && ticketDetail?.ticket) {
    const { ticket, messages } = ticketDetail as { ticket: any; messages: any[] };
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => setSelectedTicketId(null)}>
          <ArrowLeft className="h-4 w-4 mr-2" />Back
        </Button>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground font-mono">{ticket.ticket_number}</p>
                <h2 className="text-lg font-bold">{ticket.subject}</h2>
                <p className="text-sm text-muted-foreground">
                  by{' '}
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {ticket.user?.name || 'Unknown'}
                  </span>
                  {ticket.user?.email && (
                    <span className="text-slate-400"> ({ticket.user.email})</span>
                  )}
                  {' • '}
                  {format(new Date(ticket.created_at), 'dd MMM yyyy HH:mm')}
                </p>
              </div>
              <div className="flex gap-2 flex-shrink-0">
                <Badge className={STATUS_CONFIG[ticket.status as TicketStatus]?.color}>
                  {STATUS_CONFIG[ticket.status as TicketStatus]?.label}
                </Badge>
                <Badge className={PRIORITY_CONFIG[ticket.priority]?.color}>
                  {PRIORITY_CONFIG[ticket.priority]?.label}
                </Badge>
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <Button
                size="sm"
                variant="outline"
                onClick={() => assignMutation.mutate()}
                disabled={assignMutation.isPending}
              >
                {assignMutation.isPending
                  ? <Loader2 className="h-4 w-4 animate-spin mr-1" />
                  : <UserCheck className="h-4 w-4 mr-1" />
                }
                Assign to Me
              </Button>
              <Button
                size="sm"
                className="bg-green-500 hover:bg-green-600 text-white"
                onClick={() => resolveMutation.mutate()}
                disabled={resolveMutation.isPending || ticket.status === 'resolved' || ticket.status === 'closed'}
              >
                {resolveMutation.isPending
                  ? <Loader2 className="h-4 w-4 animate-spin mr-1" />
                  : <CheckCircle className="h-4 w-4 mr-1" />
                }
                Resolve
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Messages */}
        <Card>
          <CardContent className="p-4 space-y-4 max-h-[400px] overflow-y-auto">
            {messages.length === 0 ? (
              <p className="text-center text-sm text-muted-foreground py-4">No messages yet</p>
            ) : (
              messages.map((msg: any) => (
                <div key={msg.id} className={`flex ${msg.is_admin ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] p-3 rounded-xl ${msg.is_internal_note
                    ? 'bg-yellow-50 dark:bg-yellow-950/30 border border-yellow-200 dark:border-yellow-800'
                    : msg.is_admin
                      ? 'bg-[#685AFF] text-white'
                      : 'bg-slate-100 dark:bg-slate-700'
                    }`}>
                    <p className={`text-xs mb-1 ${msg.is_admin
                      ? msg.is_internal_note ? 'text-yellow-600' : 'text-purple-200'
                      : 'text-muted-foreground'
                      }`}>
                      {msg.is_internal_note ? '🔒 Internal Note · ' : ''}
                      {msg.sender?.name || 'Unknown'} · {format(new Date(msg.created_at), 'HH:mm')}
                    </p>
                    <p className="text-sm whitespace-pre-wrap">{msg.message}</p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Reply */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={isInternalNote}
                  onChange={(e) => setIsInternalNote(e.target.checked)}
                  className="rounded"
                />
                Internal note (not visible to customer)
              </label>
            </div>
            <div className="flex gap-2">
              <Textarea
                value={replyMessage}
                onChange={(e) => setReplyMessage(e.target.value)}
                placeholder={isInternalNote ? "Internal note..." : "Reply to customer..."}
                className="min-h-[80px]"
              />
              <Button
                onClick={() => replyMutation.mutate()}
                disabled={!replyMessage.trim() || replyMutation.isPending}
                className="bg-[#685AFF] hover:bg-[#574AE2] self-end"
              >
                {replyMutation.isPending
                  ? <Loader2 className="h-4 w-4 animate-spin" />
                  : <Send className="h-4 w-4" />
                }
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ── Ticket list view ──────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <MessageCircle className="h-6 w-6 text-[#685AFF]" />Support Tickets
          </h1>
          <p className="text-muted-foreground">Manage customer support tickets</p>
        </div>
        {(openCount + pendingCount) > 0 && (
          <Badge className="bg-red-100 text-red-700 text-sm px-3 py-1">
            {openCount + pendingCount} need attention
          </Badge>
        )}
      </div>

      {/* Stats row */}
      {statusFilter === 'all' && tickets.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: 'Open', val: openCount, icon: AlertCircle, color: 'text-blue-600', bg: 'bg-blue-50 dark:bg-blue-900/20', border: 'border-blue-200 dark:border-blue-800/50' },
            { label: 'Waiting', val: pendingCount, icon: Clock, color: 'text-purple-600', bg: 'bg-purple-50 dark:bg-purple-900/20', border: 'border-purple-200 dark:border-purple-800/50' },
            { label: 'In Progress', val: progressCount, icon: Loader2, color: 'text-yellow-600', bg: 'bg-yellow-50 dark:bg-yellow-900/20', border: 'border-yellow-200 dark:border-yellow-800/50' },
            { label: 'Resolved', val: resolvedCount, icon: CheckCircle, color: 'text-green-600', bg: 'bg-green-50 dark:bg-green-900/20', border: 'border-green-200 dark:border-green-800/50' },
            { label: 'High/Urgent', val: urgentCount, icon: XCircle, color: 'text-red-600', bg: 'bg-red-50 dark:bg-red-900/20', border: 'border-red-200 dark:border-red-800/50' },
          ].map(({ label, val, icon: Icon, color, bg, border }) => (
            <div key={label} className={`${bg} border ${border} rounded-xl p-3 flex items-center gap-3`}>
              <Icon className={`w-5 h-5 flex-shrink-0 ${color}`} />
              <div>
                <p className={`text-xl font-bold ${color}`}>{val}</p>
                <p className="text-xs text-slate-500">{label}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tickets Table — TanStack DataTable with sorting + pagination */}
      {isLoading ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-primary" />
            <p className="text-sm text-muted-foreground">Loading tickets...</p>
          </CardContent>
        </Card>
      ) : (
        <DataTable
          columns={columns}
          data={tickets}
          enableGlobalFilter={false}
          enablePagination={true}
          defaultPageSize={20}
          pageSizeOptions={[10, 20, 50, 100]}
          totalLabel={`${tickets.length} tickets`}
          emptyState={<p className="text-muted-foreground">No tickets found</p>}
          toolbar={
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Filter status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
                  <SelectItem key={key} value={key}>{cfg.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          }
          onRowClick={(ticket) => setSelectedTicketId(ticket.id)}
        />
      )}
    </div>
  );
}

// ── CustomerCell ───────────────────────────────────────────────────────────────
// Fetches and displays customer name+email for a given userId.
// Uses a simple local cache (React Query) to avoid N+1 queries for the same user.
function CustomerCell({ userId }: { userId: string }) {
  const { data } = useQuery({
    queryKey: ['profile-mini', userId],
    queryFn: async () => {
      const { data } = await supabase
        .from('profiles')
        .select('name, email')
        .eq('id', userId)
        .single();
      return data as { name: string | null; email: string | null } | null;
    },
    staleTime: 5 * 60 * 1000, // cache 5 min
  });

  if (!data) {
    // Show a truncated UUID while loading / if profile not found
    return <span className="text-xs text-muted-foreground font-mono">{userId.slice(0, 8)}…</span>;
  }

  return (
    <div className="min-w-0">
      <p className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate max-w-[140px]">
        {data.name || '—'}
      </p>
      {data.email && (
        <p className="text-[11px] text-muted-foreground truncate max-w-[140px]">{data.email}</p>
      )}
    </div>
  );
}
