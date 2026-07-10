import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import {
  ArrowLeft,
  Tag,
  StickyNote,
  ShoppingBag,
  Wallet,
  Heart,
  Activity,
  MessageSquare,
  Phone,
  Mail,
  ListTodo,
  Plus,
  CheckCircle,
  Clock,
  XCircle,
  Send,
} from "lucide-react";
import { CrmService, type CrmCustomer, type CrmSegment, type CrmInteraction } from "@/services/crm.service";
import { format } from "date-fns";
import { useToast } from "@/shared/hooks/use-toast";

const SEGMENT_CONFIG: Record<CrmSegment, { label: string; color: string; icon: string; bgColor: string }> = {
  vip: { label: 'VIP', color: 'text-purple-700 dark:text-purple-300', icon: '👑', bgColor: 'bg-purple-100 dark:bg-purple-900/30' },
  regular: { label: 'Regular', color: 'text-blue-700 dark:text-blue-300', icon: '👤', bgColor: 'bg-blue-100 dark:bg-blue-900/30' },
  at_risk: { label: 'At Risk', color: 'text-orange-700 dark:text-orange-300', icon: '⚠️', bgColor: 'bg-orange-100 dark:bg-orange-900/30' },
  churned: { label: 'Churned', color: 'text-red-700 dark:text-red-300', icon: '💔', bgColor: 'bg-red-100 dark:bg-red-900/30' },
  new: { label: 'New', color: 'text-green-700 dark:text-green-300', icon: '🆕', bgColor: 'bg-green-100 dark:bg-green-900/30' },
};

interface Props {
  customer: CrmCustomer;
  onBack: () => void;
  onUpdate: (customer: CrmCustomer) => void;
}

export default function CrmCustomerDetail({ customer, onBack, onUpdate }: Props) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [newNote, setNewNote] = useState("");
  const [newTag, setNewTag] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskType, setTaskType] = useState("follow_up");

  // Fetch interactions
  const { data: interactions = [] } = useQuery({
    queryKey: ['crm-interactions', customer.id],
    queryFn: () => CrmService.getInteractions(customer.id),
  });

  // Fetch orders
  const { data: orders = [], isLoading: ordersLoading, error: ordersError } = useQuery({
    queryKey: ['crm-customer-orders', customer.id],
    queryFn: () => CrmService.getCustomerOrders(customer.id),
  });

  // Fetch wallet
  const { data: wallet, isLoading: walletLoading } = useQuery({
    queryKey: ['crm-customer-wallet', customer.id],
    queryFn: () => CrmService.getCustomerWallet(customer.id),
  });

  // Fetch tasks
  const { data: tasks = [], isLoading: tasksLoading } = useQuery({
    queryKey: ['crm-customer-tasks', customer.id],
    queryFn: () => CrmService.getTasks({ userId: customer.id }),
  });

  // Mutations
  const addNoteMutation = useMutation({
    mutationFn: () => CrmService.addInteraction(customer.id, 'note', newNote),
    onSuccess: () => {
      setNewNote("");
      queryClient.invalidateQueries({ queryKey: ['crm-interactions', customer.id] });
      toast({ title: '✅ Note ditambahkan' });
    },
  });

  const updateSegmentMutation = useMutation({
    mutationFn: (segment: CrmSegment) => CrmService.updateSegment(customer.id, segment),
    onSuccess: (_, segment) => {
      onUpdate({ ...customer, crmSegment: segment });
      queryClient.invalidateQueries({ queryKey: ['crm-interactions', customer.id] });
      toast({ title: '✅ Segment updated' });
    },
  });

  const updateTagsMutation = useMutation({
    mutationFn: (tags: string[]) => CrmService.updateTags(customer.id, tags),
    onSuccess: (_, tags) => {
      onUpdate({ ...customer, crmTags: tags });
      toast({ title: '✅ Tags updated' });
    },
  });

  const createTaskMutation = useMutation({
    mutationFn: () => CrmService.createTask({
      userId: customer.id,
      title: taskTitle,
      type: taskType,
    }),
    onSuccess: () => {
      setTaskTitle("");
      queryClient.invalidateQueries({ queryKey: ['crm-customer-tasks', customer.id] });
      toast({ title: '✅ Task created' });
    },
  });

  const completeTaskMutation = useMutation({
    mutationFn: (taskId: string) => CrmService.updateTaskStatus(taskId, 'completed'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm-customer-tasks', customer.id] });
      toast({ title: '✅ Task completed' });
    },
  });

  const getHealthColor = (score: number) => {
    if (score >= 70) return 'text-green-600';
    if (score >= 40) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getHealthLabel = (score: number) => {
    if (score >= 70) return 'Healthy';
    if (score >= 40) return 'Moderate';
    return 'Critical';
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'paid': case 'completed':
        return <Badge className="bg-green-100 text-green-700 border-0 text-xs"><CheckCircle className="h-3 w-3 mr-1" />Paid</Badge>;
      case 'pending':
        return <Badge className="bg-yellow-100 text-yellow-700 border-0 text-xs"><Clock className="h-3 w-3 mr-1" />Pending</Badge>;
      case 'expired': case 'cancelled':
        return <Badge className="bg-red-100 text-red-700 border-0 text-xs"><XCircle className="h-3 w-3 mr-1" />{status}</Badge>;
      default:
        return <Badge variant="outline" className="text-xs">{status}</Badge>;
    }
  };

  const getInteractionIcon = (type: string) => {
    switch (type) {
      case 'note': return '📝';
      case 'order': return '📦';
      case 'tag_change': return '🏷️';
      case 'segment_change': return '🔄';
      case 'whatsapp': return '💬';
      case 'email': return '📧';
      case 'call': return '📞';
      case 'ticket': return '🎫';
      default: return '💬';
    }
  };

  return (
    <div className="space-y-6">
      {/* Back Button */}
      <Button variant="ghost" onClick={onBack} className="gap-2">
        <ArrowLeft className="h-4 w-4" />Back to Customers
      </Button>

      {/* Customer Header Card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#685AFF]/20 to-[#685AFF]/5 flex items-center justify-center text-2xl font-bold flex-shrink-0">
                {customer.avatarUrl ? (
                  <img src={customer.avatarUrl} alt="" className="w-full h-full rounded-full object-cover" />
                ) : (
                  <span className="text-[#685AFF]">{customer.name.charAt(0).toUpperCase()}</span>
                )}
              </div>
              <div>
                <h2 className="text-xl font-bold">{customer.name}</h2>
                <p className="text-muted-foreground text-sm">{customer.email}</p>
                {customer.phone && (
                  <p className="text-sm text-muted-foreground flex items-center gap-1 mt-0.5">
                    <Phone className="h-3 w-3" />{customer.phone}
                  </p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  Member since {format(new Date(customer.createdAt), 'dd MMM yyyy')}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge className={`${SEGMENT_CONFIG[customer.crmSegment].bgColor} ${SEGMENT_CONFIG[customer.crmSegment].color} border-0`}>
                {SEGMENT_CONFIG[customer.crmSegment].icon} {SEGMENT_CONFIG[customer.crmSegment].label}
              </Badge>
              <Select value={customer.crmSegment} onValueChange={(v) => updateSegmentMutation.mutate(v as CrmSegment)}>
                <SelectTrigger className="w-[130px] h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(SEGMENT_CONFIG).map(([key, cfg]) => (
                    <SelectItem key={key} value={key}>{cfg.icon} {cfg.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Key Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3 mt-6">
            <div className="text-center p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-100 dark:border-slate-700">
              <p className="text-lg font-bold text-slate-900 dark:text-white">Rp {customer.lifetimeValue.toLocaleString()}</p>
              <p className="text-[11px] text-slate-500">Lifetime Value</p>
            </div>
            <div className="text-center p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-100 dark:border-slate-700">
              <p className="text-lg font-bold text-slate-900 dark:text-white">{customer.totalOrders}</p>
              <p className="text-[11px] text-slate-500">Total Orders</p>
            </div>
            <div className="text-center p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-100 dark:border-slate-700">
              <p className="text-lg font-bold text-slate-900 dark:text-white">Rp {customer.avgOrderValue.toLocaleString()}</p>
              <p className="text-[11px] text-slate-500">Avg Order</p>
            </div>
            <div className="text-center p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-100 dark:border-slate-700">
              <p className={`text-lg font-bold ${getHealthColor(customer.healthScore)}`}>{customer.healthScore}/100</p>
              <p className="text-[11px] text-slate-500">Health Score</p>
            </div>
            <div className="text-center p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-100 dark:border-slate-700">
              <p className="text-lg font-bold text-slate-900 dark:text-white capitalize">{customer.loyaltyTier}</p>
              <p className="text-[11px] text-slate-500">Loyalty Tier</p>
            </div>
            <div className="text-center p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-100 dark:border-slate-700">
              <p className="text-lg font-bold text-slate-900 dark:text-white">{customer.rfmTotalScore}/15</p>
              <p className="text-[11px] text-slate-500">RFM Score</p>
            </div>
          </div>

          {/* RFM Breakdown */}
          <div className="flex items-center gap-4 mt-4 text-xs">
            <span className="text-slate-500">RFM:</span>
            <div className="flex items-center gap-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">R</span>
              <div className="flex gap-0.5">
                {[1,2,3,4,5].map(i => (
                  <div key={i} className={`w-3 h-3 rounded-sm ${i <= customer.rfmRecencyScore ? 'bg-blue-500' : 'bg-slate-200 dark:bg-slate-600'}`} />
                ))}
              </div>
            </div>
            <div className="flex items-center gap-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">F</span>
              <div className="flex gap-0.5">
                {[1,2,3,4,5].map(i => (
                  <div key={i} className={`w-3 h-3 rounded-sm ${i <= customer.rfmFrequencyScore ? 'bg-green-500' : 'bg-slate-200 dark:bg-slate-600'}`} />
                ))}
              </div>
            </div>
            <div className="flex items-center gap-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">M</span>
              <div className="flex gap-0.5">
                {[1,2,3,4,5].map(i => (
                  <div key={i} className={`w-3 h-3 rounded-sm ${i <= customer.rfmMonetaryScore ? 'bg-purple-500' : 'bg-slate-200 dark:bg-slate-600'}`} />
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Detail Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview" className="gap-1"><Activity className="h-3.5 w-3.5" />Overview</TabsTrigger>
          <TabsTrigger value="orders" className="gap-1"><ShoppingBag className="h-3.5 w-3.5" />Orders</TabsTrigger>
          <TabsTrigger value="wallet" className="gap-1"><Wallet className="h-3.5 w-3.5" />Wallet</TabsTrigger>
          <TabsTrigger value="tasks" className="gap-1"><ListTodo className="h-3.5 w-3.5" />Tasks</TabsTrigger>
        </TabsList>

        {/* OVERVIEW TAB */}
        <TabsContent value="overview" className="space-y-4 mt-4">
          <div className="grid lg:grid-cols-2 gap-4">
            {/* Tags */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2"><Tag className="h-4 w-4" />Tags</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2 mb-3 min-h-[32px]">
                  {customer.crmTags.length === 0 && (
                    <span className="text-xs text-muted-foreground">No tags yet</span>
                  )}
                  {customer.crmTags.map((tag) => (
                    <Badge
                      key={tag}
                      variant="secondary"
                      className="cursor-pointer hover:bg-red-100 hover:text-red-700 transition-colors"
                      onClick={() => {
                        const newTags = customer.crmTags.filter(t => t !== tag);
                        updateTagsMutation.mutate(newTags);
                      }}
                    >
                      {tag} ×
                    </Badge>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    placeholder="Add tag..."
                    className="flex-1 h-8 text-sm"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newTag.trim()) {
                        const tags = [...customer.crmTags, newTag.trim()];
                        updateTagsMutation.mutate(tags);
                        setNewTag("");
                      }
                    }}
                  />
                  <Button size="sm" className="h-8" onClick={() => {
                    if (newTag.trim()) {
                      const tags = [...customer.crmTags, newTag.trim()];
                      updateTagsMutation.mutate(tags);
                      setNewTag("");
                    }
                  }}>
                    <Plus className="h-3 w-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Add Note */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2"><StickyNote className="h-4 w-4" />Add Note</CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Tulis catatan tentang customer ini..."
                  className="mb-3 text-sm min-h-[80px]"
                />
                <Button
                  size="sm"
                  onClick={() => addNoteMutation.mutate()}
                  disabled={!newNote.trim() || addNoteMutation.isPending}
                >
                  <Send className="h-3 w-3 mr-1" />Save Note
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Activity Timeline */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Activity className="h-4 w-4" />Activity Timeline
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
                {interactions.length === 0 && (
                  <p className="text-center text-muted-foreground py-8 text-sm">No interactions yet</p>
                )}
                {interactions.map((interaction) => (
                  <div key={interaction.id} className="flex gap-3 text-sm group">
                    <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-sm flex-shrink-0">
                      {getInteractionIcon(interaction.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm">{interaction.content}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">{interaction.type}</Badge>
                        <span className="text-[11px] text-muted-foreground">
                          {interaction.adminName && `${interaction.adminName} • `}
                          {format(new Date(interaction.createdAt), 'dd MMM yyyy HH:mm')}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ORDERS TAB */}
        <TabsContent value="orders" className="mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <ShoppingBag className="h-4 w-4" />Order History ({orders.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {ordersLoading ? (
                <p className="text-center text-muted-foreground py-8 text-sm">Loading orders...</p>
              ) : ordersError ? (
                <p className="text-center text-red-500 py-8 text-sm">Error loading orders: {String(ordersError)}</p>
              ) : orders.length === 0 ? (
                <p className="text-center text-muted-foreground py-8 text-sm">Belum ada order</p>
              ) : (
                <div className="space-y-2">
                  {orders.map((order: any) => (
                    <div key={order.id} className="flex items-center justify-between p-3 bg-white dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center">
                          <ShoppingBag className="h-4 w-4 text-blue-600" />
                        </div>
                        <div>
                          <p className="font-mono text-xs font-medium">{order.invoice_code}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {order.created_at ? format(new Date(order.created_at), 'dd MMM yyyy HH:mm') : '-'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <p className="font-medium text-sm">Rp {(order.final_amount || 0).toLocaleString()}</p>
                        {getStatusBadge(order.status)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* WALLET TAB */}
        <TabsContent value="wallet" className="mt-4">
          {walletLoading ? (
            <p className="text-center text-muted-foreground py-8 text-sm">Loading wallet...</p>
          ) : (
            <>
              <div className="grid md:grid-cols-3 gap-4">
                <Card>
                  <CardContent className="p-4 text-center">
                    <Wallet className="h-8 w-8 text-blue-500 mx-auto mb-2" />
                    <p className="text-2xl font-bold">Rp {(wallet?.balance || 0).toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground">Current Balance</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4 text-center">
                    <Plus className="h-8 w-8 text-green-500 mx-auto mb-2" />
                    <p className="text-2xl font-bold">Rp {(wallet?.totalTopups || 0).toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground">Total Top Up</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4 text-center">
                    <ShoppingBag className="h-8 w-8 text-orange-500 mx-auto mb-2" />
                    <p className="text-2xl font-bold">Rp {(wallet?.totalSpent || 0).toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground">Total Spent</p>
                  </CardContent>
                </Card>
              </div>

              <Card className="mt-4">
                <CardContent className="p-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                    <div>
                      <p className="text-lg font-bold">{customer.totalCoinsEarned.toLocaleString()}</p>
                      <p className="text-xs text-muted-foreground">Coins Earned</p>
                    </div>
                    <div>
                      <p className="text-lg font-bold">{customer.currentStreak}</p>
                      <p className="text-xs text-muted-foreground">Current Streak</p>
                    </div>
                    <div>
                      <p className="text-lg font-bold capitalize">{customer.loyaltyTier}</p>
                      <p className="text-xs text-muted-foreground">Loyalty Tier</p>
                    </div>
                    <div>
                      <p className="text-lg font-bold">{customer.totalTickets}</p>
                      <p className="text-xs text-muted-foreground">Support Tickets</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        {/* TASKS TAB */}
        <TabsContent value="tasks" className="mt-4 space-y-4">
          {/* Create Task */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Create Task</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2">
                <Input
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="Task title..."
                  className="flex-1 h-8 text-sm"
                />
                <Select value={taskType} onValueChange={setTaskType}>
                  <SelectTrigger className="w-[120px] h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="follow_up">Follow Up</SelectItem>
                    <SelectItem value="call">Call</SelectItem>
                    <SelectItem value="email">Email</SelectItem>
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                    <SelectItem value="review">Review</SelectItem>
                  </SelectContent>
                </Select>
                <Button size="sm" className="h-8" onClick={() => createTaskMutation.mutate()} disabled={!taskTitle.trim()}>
                  <Plus className="h-3 w-3 mr-1" />Add
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Task List */}
          <Card>
            <CardContent className="p-4">
              {tasksLoading ? (
                <p className="text-center text-muted-foreground py-6 text-sm">Loading tasks...</p>
              ) : tasks.length === 0 ? (
                <p className="text-center text-muted-foreground py-6 text-sm">No tasks for this customer</p>
              ) : (
                <div className="space-y-2">
                  {tasks.map((task) => (
                    <div key={task.id} className="flex items-center justify-between p-3 bg-white dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => task.status !== 'completed' && completeTaskMutation.mutate(task.id)}
                          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                            task.status === 'completed'
                              ? 'bg-green-500 border-green-500 text-white'
                              : 'border-gray-300 hover:border-green-400'
                          }`}
                        >
                          {task.status === 'completed' && <CheckCircle className="h-3 w-3" />}
                        </button>
                        <div>
                          <p className={`text-sm font-medium ${task.status === 'completed' ? 'line-through text-muted-foreground' : ''}`}>
                            {task.title}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0">{task.type}</Badge>
                            <Badge
                              variant="outline"
                              className={`text-[10px] px-1.5 py-0 ${
                                task.priority === 'urgent' ? 'border-red-300 text-red-600' :
                                task.priority === 'high' ? 'border-orange-300 text-orange-600' :
                                ''
                              }`}
                            >
                              {task.priority}
                            </Badge>
                            {task.dueDate && (
                              <span className="text-[10px] text-muted-foreground">
                                Due: {format(new Date(task.dueDate), 'dd/MM/yy')}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
