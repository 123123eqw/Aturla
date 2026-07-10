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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import {
  Shield,
  AlertTriangle,
  Eye,
  CheckCircle,
  XCircle,
  Search,
  TrendingUp,
  Users,
  Activity,
  Fingerprint,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { format } from "date-fns";
import { useToast } from "@/shared/hooks/use-toast";

type AlertSeverity = 'low' | 'medium' | 'high' | 'critical';
type AlertStatus = 'new' | 'investigating' | 'confirmed_fraud' | 'false_positive' | 'resolved';

interface FraudAlert {
  id: string;
  userId: string | null;
  orderId: string | null;
  alertType: string;
  severity: AlertSeverity;
  status: AlertStatus;
  description: string;
  evidence: Record<string, any>;
  resolvedBy: string | null;
  resolvedAt: string | null;
  resolutionNotes: string | null;
  createdAt: string;
  userName?: string;
  userEmail?: string;
}

const SEVERITY_CONFIG: Record<AlertSeverity, { label: string; color: string; bg: string }> = {
  low: { label: 'Low', color: 'text-blue-700', bg: 'bg-blue-100' },
  medium: { label: 'Medium', color: 'text-yellow-700', bg: 'bg-yellow-100' },
  high: { label: 'High', color: 'text-orange-700', bg: 'bg-orange-100' },
  critical: { label: 'Critical', color: 'text-red-700', bg: 'bg-red-100' },
};

const STATUS_CONFIG: Record<AlertStatus, { label: string; color: string }> = {
  new: { label: 'New', color: 'bg-blue-100 text-blue-700' },
  investigating: { label: 'Investigating', color: 'bg-yellow-100 text-yellow-700' },
  confirmed_fraud: { label: 'Confirmed Fraud', color: 'bg-red-100 text-red-700' },
  false_positive: { label: 'False Positive', color: 'bg-green-100 text-green-700' },
  resolved: { label: 'Resolved', color: 'bg-gray-100 text-gray-700' },
};

const ALERT_TYPE_LABELS: Record<string, string> = {
  multi_account: '👥 Multi Account',
  suspicious_ip: '🌐 Suspicious IP',
  rapid_orders: '⚡ Rapid Orders',
  voucher_abuse: '🎫 Voucher Abuse',
  chargeback: '💳 Chargeback',
  device_fingerprint: '📱 Device Fingerprint',
  velocity: '🚀 Velocity',
  other: '❓ Other',
};

export default function AdminFraudDetection() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [selectedAlert, setSelectedAlert] = useState<FraudAlert | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState("");

  // Fetch fraud alerts
  const { data: alerts = [], isLoading } = useQuery({
    queryKey: ['fraud-alerts', statusFilter, severityFilter],
    queryFn: async () => {
      let query = supabase
        .from('fraud_alerts')
        .select('*, user:profiles!fraud_alerts_user_id_fkey(name, email)')
        .order('created_at', { ascending: false })
        .limit(100);

      if (statusFilter !== 'all') query = query.eq('status', statusFilter);
      if (severityFilter !== 'all') query = query.eq('severity', severityFilter);

      const { data } = await query;
      return (data || []).map((a: any) => ({
        id: a.id,
        userId: a.user_id,
        orderId: a.order_id,
        alertType: a.alert_type,
        severity: a.severity,
        status: a.status,
        description: a.description,
        evidence: a.evidence || {},
        resolvedBy: a.resolved_by,
        resolvedAt: a.resolved_at,
        resolutionNotes: a.resolution_notes,
        createdAt: a.created_at,
        userName: a.user?.name,
        userEmail: a.user?.email,
      }));
    },
  });

  // Stats
  const { data: stats } = useQuery({
    queryKey: ['fraud-stats'],
    queryFn: async () => {
      // Single query — count stats client-side from the same data we already fetch
      const { data } = await supabase
        .from('fraud_alerts')
        .select('status, severity')
        .limit(5000); // Safety cap

      const alerts = data || [];
      return {
        total: alerts.length,
        newAlerts: alerts.filter(a => a.status === 'new').length,
        critical: alerts.filter(a => a.severity === 'critical').length,
        confirmed: alerts.filter(a => a.status === 'confirmed_fraud').length,
      };
    },
    staleTime: 30_000, // 30s — fraud stats don't need to be real-time
  });

  // Update alert status
  const updateMutation = useMutation({
    mutationFn: async ({ alertId, status, notes }: { alertId: string; status: AlertStatus; notes?: string }) => {
      const user = (await supabase.auth.getUser()).data.user;
      await supabase.from('fraud_alerts').update({
        status,
        resolution_notes: notes || null,
        resolved_by: ['confirmed_fraud', 'false_positive', 'resolved'].includes(status) ? user?.id : null,
        resolved_at: ['confirmed_fraud', 'false_positive', 'resolved'].includes(status) ? new Date().toISOString() : null,
      }).eq('id', alertId);
    },
    onSuccess: () => {
      toast({ title: '✅ Alert updated' });
      queryClient.invalidateQueries({ queryKey: ['fraud-alerts'] });
      queryClient.invalidateQueries({ queryKey: ['fraud-stats'] });
      setSelectedAlert(null);
      setResolutionNotes("");
    },
  });

  return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Shield className="h-6 w-6 text-red-500" />Fraud Detection
          </h1>
          <p className="text-muted-foreground">Monitor dan investigasi aktivitas mencurigakan</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 text-center">
              <AlertTriangle className="h-8 w-8 text-blue-500 mx-auto mb-2" />
              <p className="text-2xl font-bold">{stats?.total || 0}</p>
              <p className="text-xs text-muted-foreground">Total Alerts</p>
            </CardContent>
          </Card>
          <Card className="border-red-200">
            <CardContent className="p-4 text-center">
              <Activity className="h-8 w-8 text-red-500 mx-auto mb-2" />
              <p className="text-2xl font-bold text-red-600">{stats?.newAlerts || 0}</p>
              <p className="text-xs text-muted-foreground">New (Unreviewed)</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <AlertTriangle className="h-8 w-8 text-orange-500 mx-auto mb-2" />
              <p className="text-2xl font-bold text-orange-600">{stats?.critical || 0}</p>
              <p className="text-xs text-muted-foreground">Critical</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <XCircle className="h-8 w-8 text-red-500 mx-auto mb-2" />
              <p className="text-2xl font-bold">{stats?.confirmed || 0}</p>
              <p className="text-xs text-muted-foreground">Confirmed Fraud</p>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <div className="flex gap-4">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[180px]"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
                <SelectItem key={key} value={key}>{cfg.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={severityFilter} onValueChange={setSeverityFilter}>
            <SelectTrigger className="w-[180px]"><SelectValue placeholder="Severity" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Severity</SelectItem>
              {Object.entries(SEVERITY_CONFIG).map(([key, cfg]) => (
                <SelectItem key={key} value={key}>{cfg.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Alerts Table */}
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-800">
                  <tr>
                    <th className="px-4 py-3 text-left">Alert</th>
                    <th className="px-4 py-3 text-left">User</th>
                    <th className="px-4 py-3 text-left">Type</th>
                    <th className="px-4 py-3 text-left">Severity</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Date</th>
                    <th className="px-4 py-3 text-left">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {isLoading ? (
                    <tr><td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">Loading...</td></tr>
                  ) : alerts.length === 0 ? (
                    <tr><td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                      <Shield className="h-12 w-12 mx-auto mb-2 text-gray-300" />
                      No fraud alerts found
                    </td></tr>
                  ) : alerts.map((alert) => (
                    <tr key={alert.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                      <td className="px-4 py-3">
                        <p className="font-medium line-clamp-1">{alert.description}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs">{alert.userName || '-'}</p>
                        <p className="text-xs text-muted-foreground">{alert.userEmail}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs">{ALERT_TYPE_LABELS[alert.alertType] || alert.alertType}</span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge className={`${SEVERITY_CONFIG[alert.severity].bg} ${SEVERITY_CONFIG[alert.severity].color} text-xs`}>
                          {SEVERITY_CONFIG[alert.severity].label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge className={`${STATUS_CONFIG[alert.status].color} text-xs`}>
                          {STATUS_CONFIG[alert.status].label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {format(new Date(alert.createdAt), 'dd/MM/yy HH:mm')}
                      </td>
                      <td className="px-4 py-3">
                        <Button size="sm" variant="ghost" onClick={() => setSelectedAlert(alert)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Alert Detail Dialog */}
        <Dialog open={!!selectedAlert} onOpenChange={() => setSelectedAlert(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-red-500" />
                Fraud Alert Detail
              </DialogTitle>
            </DialogHeader>
            {selectedAlert && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Type</p>
                    <p className="font-medium">{ALERT_TYPE_LABELS[selectedAlert.alertType]}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Severity</p>
                    <Badge className={`${SEVERITY_CONFIG[selectedAlert.severity].bg} ${SEVERITY_CONFIG[selectedAlert.severity].color}`}>
                      {SEVERITY_CONFIG[selectedAlert.severity].label}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-muted-foreground">User</p>
                    <p className="font-medium">{selectedAlert.userName || '-'}</p>
                    <p className="text-xs text-muted-foreground">{selectedAlert.userEmail}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Date</p>
                    <p className="font-medium">{format(new Date(selectedAlert.createdAt), 'dd MMM yyyy HH:mm')}</p>
                  </div>
                </div>

                <div>
                  <p className="text-sm text-muted-foreground mb-1">Description</p>
                  <p className="text-sm bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">{selectedAlert.description}</p>
                </div>

                {Object.keys(selectedAlert.evidence).length > 0 && (
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Evidence</p>
                    <pre className="text-xs bg-gray-50 dark:bg-gray-800 p-3 rounded-lg overflow-auto max-h-[200px]">
                      {JSON.stringify(selectedAlert.evidence, null, 2)}
                    </pre>
                  </div>
                )}

                {selectedAlert.status === 'new' || selectedAlert.status === 'investigating' ? (
                  <div className="space-y-3 border-t pt-4">
                    <Textarea
                      value={resolutionNotes}
                      onChange={(e) => setResolutionNotes(e.target.value)}
                      placeholder="Resolution notes..."
                    />
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline"
                        onClick={() => updateMutation.mutate({ alertId: selectedAlert.id, status: 'investigating' })}>
                        🔍 Investigate
                      </Button>
                      <Button size="sm" className="bg-red-500 hover:bg-red-600 text-white"
                        onClick={() => updateMutation.mutate({ alertId: selectedAlert.id, status: 'confirmed_fraud', notes: resolutionNotes })}>
                        ⚠️ Confirm Fraud
                      </Button>
                      <Button size="sm" className="bg-green-500 hover:bg-green-600 text-white"
                        onClick={() => updateMutation.mutate({ alertId: selectedAlert.id, status: 'false_positive', notes: resolutionNotes })}>
                        ✅ False Positive
                      </Button>
                    </div>
                  </div>
                ) : (
                  selectedAlert.resolutionNotes && (
                    <div>
                      <p className="text-sm text-muted-foreground mb-1">Resolution</p>
                      <p className="text-sm bg-green-50 dark:bg-green-950/20 p-3 rounded-lg">{selectedAlert.resolutionNotes}</p>
                    </div>
                  )
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
  );
}