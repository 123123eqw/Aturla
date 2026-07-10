import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/shared/components/ui/dialog";
import {
  MessageCircle,
  Plus,
  Clock,
  CheckCircle,
  AlertCircle,
  Send,
  ArrowLeft,
  Loader2,
  Inbox,
} from "lucide-react";
import { useToast } from "@/shared/hooks/use-toast";
import { TicketService, type SupportTicket, type TicketMessage, type TicketCategory } from "@/services/ticket.service";
import { format } from "date-fns";

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  open: { label: 'Open', color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300', icon: AlertCircle },
  in_progress: { label: 'In Progress', color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300', icon: Clock },
  waiting_customer: { label: 'Menunggu Balasan Anda', color: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300', icon: MessageCircle },
  waiting_admin: { label: 'Menunggu Admin', color: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300', icon: Clock },
  resolved: { label: 'Resolved', color: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300', icon: CheckCircle },
  closed: { label: 'Closed', color: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400', icon: CheckCircle },
};

const CATEGORY_LABELS: Record<TicketCategory, string> = {
  order: '📦 Pesanan',
  payment: '💳 Pembayaran',
  account: '👤 Akun',
  product: '📱 Produk',
  refund: '💰 Refund',
  technical: '🔧 Teknis',
  other: '❓ Lainnya',
};

export default function DashboardTickets() {
  const { toast } = useToast();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [selectedTicket, setSelectedTicket] = useState<string | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newMessage, setNewMessage] = useState("");
  const [createForm, setCreateForm] = useState({
    subject: '',
    category: 'order' as TicketCategory,
    priority: 'medium' as 'low' | 'medium' | 'high',
    message: '',
  });

  // Fetch tickets
  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['my-tickets'],
    queryFn: () => TicketService.getMyTickets(),
  });

  // Fetch ticket detail
  const { data: ticketDetail, isLoading: loadingDetail } = useQuery({
    queryKey: ['ticket-detail', selectedTicket],
    queryFn: () => selectedTicket ? TicketService.getTicketDetail(selectedTicket) : null,
    enabled: !!selectedTicket,
  });

  // Create ticket mutation
  const createMutation = useMutation({
    mutationFn: () => TicketService.createTicket(createForm),
    onSuccess: (result) => {
      if (result.success) {
        toast({ title: '✅ Tiket Dibuat', description: `Nomor tiket: ${result.ticketNumber}` });
        setShowCreateDialog(false);
        setCreateForm({ subject: '', category: 'order', priority: 'medium', message: '' });
        queryClient.invalidateQueries({ queryKey: ['my-tickets'] });
      } else {
        toast({ title: 'Error', description: result.error, variant: 'destructive' });
      }
    },
  });

  // Send message mutation
  const sendMutation = useMutation({
    mutationFn: () => TicketService.sendMessage(selectedTicket!, newMessage),
    onSuccess: (result) => {
      if (result.success) {
        setNewMessage("");
        queryClient.invalidateQueries({ queryKey: ['ticket-detail', selectedTicket] });
      }
    },
  });

  // Ticket detail view
  if (selectedTicket && ticketDetail) {
    const { ticket, messages } = ticketDetail;
    const statusConfig = STATUS_CONFIG[ticket.status];

    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => setSelectedTicket(null)} className="mb-2">
          <ArrowLeft className="h-4 w-4 mr-2" />{t('common.back')}
        </Button>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{ticket.ticketNumber}</p>
                <CardTitle className="text-lg">{ticket.subject}</CardTitle>
              </div>
              <Badge className={statusConfig.color}>{statusConfig.label}</Badge>
            </div>
            <div className="flex gap-4 text-sm text-muted-foreground">
              <span>{CATEGORY_LABELS[ticket.category]}</span>
              <span>•</span>
              <span>{format(new Date(ticket.createdAt), 'dd MMM yyyy HH:mm')}</span>
            </div>
          </CardHeader>
        </Card>

        {/* Messages */}
        <Card>
          <CardContent className="p-4 space-y-4 max-h-[400px] overflow-y-auto">
            {messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.isAdmin ? 'justify-start' : 'justify-end'}`}>
                <div className={`max-w-[80%] p-3 rounded-xl ${msg.isAdmin ? 'bg-slate-100 dark:bg-slate-700' : 'bg-[#685AFF] text-white'}`}>
                  <p className={`text-xs mb-1 ${msg.isAdmin ? 'text-muted-foreground' : 'text-purple-200'}`}>
                    {msg.isAdmin ? `🛡️ ${msg.senderName || 'Admin'}` : 'Anda'} • {format(new Date(msg.createdAt), 'HH:mm')}
                  </p>
                  <p className="text-sm whitespace-pre-wrap">{msg.message}</p>
                </div>
              </div>
            ))}
            {messages.length === 0 && (
              <p className="text-center text-muted-foreground py-8">{t('dashboardTickets.noMessages')}</p>
            )}
          </CardContent>
        </Card>

        {/* Reply input */}
        {!['closed', 'resolved'].includes(ticket.status) && (
          <Card>
            <CardContent className="p-4">
              <div className="flex gap-2">
                <Textarea
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder={t('dashboardTickets.writeReply')}
                  className="min-h-[80px]"
                />
                <Button
                  onClick={() => sendMutation.mutate()}
                  disabled={!newMessage.trim() || sendMutation.isPending}
                  className="bg-[#685AFF] hover:bg-[#574AE2] self-end"
                >
                  {sendMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{t('dashboardTickets.title')}</h1>
          <p className="text-muted-foreground">{t('dashboardTickets.subtitle')}</p>
        </div>
        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogTrigger asChild>
            <Button className="bg-[#685AFF] hover:bg-[#574AE2]">
              <Plus className="h-4 w-4 mr-2" />{t('dashboardTickets.createTicket')}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('dashboardTickets.createNewTicket')}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium">{t('dashboardTickets.subject')}</label>
                <Input
                  value={createForm.subject}
                  onChange={(e) => setCreateForm(f => ({ ...f, subject: e.target.value }))}
                  placeholder={t('dashboardTickets.subjectPlaceholder')}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">{t('dashboardTickets.category')}</label>
                  <Select value={createForm.category} onValueChange={(v) => setCreateForm(f => ({ ...f, category: v as TicketCategory }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                        <SelectItem key={key} value={key}>{label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium">{t('dashboardTickets.priority')}</label>
                  <Select value={createForm.priority} onValueChange={(v) => setCreateForm(f => ({ ...f, priority: v as any }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">🟢 Low</SelectItem>
                      <SelectItem value="medium">🟡 Medium</SelectItem>
                      <SelectItem value="high">🔴 High</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <label className="text-sm font-medium">{t('dashboardTickets.message')}</label>
                <Textarea
                  value={createForm.message}
                  onChange={(e) => setCreateForm(f => ({ ...f, message: e.target.value }))}
                  placeholder={t('dashboardTickets.messagePlaceholder')}
                  className="min-h-[120px]"
                />
              </div>
              <Button
                className="w-full bg-[#685AFF] hover:bg-[#574AE2]"
                onClick={() => createMutation.mutate()}
                disabled={!createForm.subject || !createForm.message || createMutation.isPending}
              >
                {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                {t('dashboardTickets.submitTicket')}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Ticket List */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="animate-pulse"><CardContent className="p-4"><div className="h-16 bg-slate-200 dark:bg-slate-700 rounded" /></CardContent></Card>
          ))}
        </div>
      ) : tickets.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Inbox className="h-16 w-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">{t('dashboardTickets.noTickets')}</h3>
            <p className="text-muted-foreground mb-4">{t('dashboardTickets.noTicketsDesc')}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {tickets.map((ticket) => {
            const statusConfig = STATUS_CONFIG[ticket.status];
            const StatusIcon = statusConfig.icon;
            return (
              <Card key={ticket.id} className="cursor-pointer hover:border-[#685AFF]/30 transition-all" onClick={() => setSelectedTicket(ticket.id)}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs text-muted-foreground font-mono">{ticket.ticketNumber}</span>
                        <Badge className={statusConfig.color + ' text-xs'}>{statusConfig.label}</Badge>
                      </div>
                      <h3 className="font-medium">{ticket.subject}</h3>
                      <div className="flex gap-3 text-xs text-muted-foreground mt-1">
                        <span>{CATEGORY_LABELS[ticket.category]}</span>
                        <span>{format(new Date(ticket.createdAt), 'dd MMM yyyy')}</span>
                      </div>
                    </div>
                    <MessageCircle className="h-5 w-5 text-muted-foreground" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
