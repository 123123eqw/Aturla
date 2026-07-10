import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import {
  Zap,
  Play,
  Pause,
  RefreshCw,
  ArrowRight,
  Clock,
  Users,
  Tag,
  Bell,
  MessageSquare,
  Target,
} from "lucide-react";
import { CrmService, type CrmAutomationRule } from "@/services/crm.service";
import { format } from "date-fns";
import { useToast } from "@/shared/hooks/use-toast";

const TRIGGER_CONFIG: Record<string, { label: string; icon: any; color: string }> = {
  segment_change: { label: 'Segment Change', icon: Users, color: 'bg-blue-100 text-blue-700' },
  health_drop: { label: 'Health Drop', icon: Target, color: 'bg-red-100 text-red-700' },
  inactivity: { label: 'Inactivity', icon: Clock, color: 'bg-orange-100 text-orange-700' },
  order_completed: { label: 'Order Completed', icon: Zap, color: 'bg-green-100 text-green-700' },
  new_customer: { label: 'New Customer', icon: Users, color: 'bg-emerald-100 text-emerald-700' },
  vip_threshold: { label: 'VIP Threshold', icon: Target, color: 'bg-purple-100 text-purple-700' },
};

const ACTION_CONFIG: Record<string, { label: string; icon: any; color: string }> = {
  change_segment: { label: 'Change Segment', icon: Users, color: 'bg-blue-100 text-blue-700' },
  add_tag: { label: 'Add Tag', icon: Tag, color: 'bg-yellow-100 text-yellow-700' },
  send_notification: { label: 'Send Notification', icon: Bell, color: 'bg-green-100 text-green-700' },
  create_task: { label: 'Create Task', icon: Zap, color: 'bg-purple-100 text-purple-700' },
  send_whatsapp: { label: 'Send WhatsApp', icon: MessageSquare, color: 'bg-emerald-100 text-emerald-700' },
};

export default function CrmAutomationTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch rules
  const { data: rules = [], isLoading } = useQuery({
    queryKey: ['crm-automation-rules'],
    queryFn: () => CrmService.getAutomationRules(),
  });

  // Toggle rule
  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      CrmService.toggleAutomationRule(id, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm-automation-rules'] });
      toast({ title: '✅ Rule updated' });
    },
  });

  // Run auto-segment
  const autoSegmentMutation = useMutation({
    mutationFn: () => CrmService.runAutoSegment(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm-automation-rules'] });
      queryClient.invalidateQueries({ queryKey: ['crm-customers'] });
      queryClient.invalidateQueries({ queryKey: ['crm-stats'] });
      toast({ title: '✅ Auto-segmentation completed' });
    },
  });

  // Run RFM
  const rfmMutation = useMutation({
    mutationFn: () => CrmService.calculateRfm(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm-customers'] });
      toast({ title: '✅ RFM scores recalculated' });
    },
  });

  const activeRules = rules.filter(r => r.isActive).length;

  return (
    <div className="space-y-6">
      {/* Quick Actions */}
      <div className="grid md:grid-cols-3 gap-4">
        <Card className="border-dashed hover:border-[#685AFF]/50 transition-colors cursor-pointer" onClick={() => autoSegmentMutation.mutate()}>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#685AFF]/10 flex items-center justify-center">
              <RefreshCw className={`h-5 w-5 text-[#685AFF] ${autoSegmentMutation.isPending ? 'animate-spin' : ''}`} />
            </div>
            <div>
              <p className="font-medium text-sm">Run Auto-Segment</p>
              <p className="text-xs text-muted-foreground">Recalculate all customer segments</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-dashed hover:border-[#685AFF]/50 transition-colors cursor-pointer" onClick={() => rfmMutation.mutate()}>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
              <Target className={`h-5 w-5 text-purple-600 ${rfmMutation.isPending ? 'animate-spin' : ''}`} />
            </div>
            <div>
              <p className="font-medium text-sm">Recalculate RFM</p>
              <p className="text-xs text-muted-foreground">Update RFM & health scores</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <Zap className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="font-medium text-sm">{activeRules} Active Rules</p>
              <p className="text-xs text-muted-foreground">{rules.length} total automation rules</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Segmentation Rules Info */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Target className="h-4 w-4" />Auto-Segmentation Rules
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="p-3 bg-purple-50 dark:bg-purple-900/10 rounded-lg border border-purple-200 dark:border-purple-800">
              <p className="font-medium text-sm text-purple-700 dark:text-purple-300">👑 VIP</p>
              <p className="text-xs text-muted-foreground mt-1">LTV ≥ Rp 500.000 ATAU Orders ≥ 10</p>
            </div>
            <div className="p-3 bg-orange-50 dark:bg-orange-900/10 rounded-lg border border-orange-200 dark:border-orange-800">
              <p className="font-medium text-sm text-orange-700 dark:text-orange-300">⚠️ At Risk</p>
              <p className="text-xs text-muted-foreground mt-1">Last order 30-90 hari lalu</p>
            </div>
            <div className="p-3 bg-red-50 dark:bg-red-900/10 rounded-lg border border-red-200 dark:border-red-800">
              <p className="font-medium text-sm text-red-700 dark:text-red-300">💔 Churned</p>
              <p className="text-xs text-muted-foreground mt-1">Last order &gt; 90 hari lalu</p>
            </div>
            <div className="p-3 bg-green-50 dark:bg-green-900/10 rounded-lg border border-green-200 dark:border-green-800">
              <p className="font-medium text-sm text-green-700 dark:text-green-300">🆕 New</p>
              <p className="text-xs text-muted-foreground mt-1">Daftar &lt; 7 hari, belum order</p>
            </div>
            <div className="p-3 bg-blue-50 dark:bg-blue-900/10 rounded-lg border border-blue-200 dark:border-blue-800">
              <p className="font-medium text-sm text-blue-700 dark:text-blue-300">👤 Regular</p>
              <p className="text-xs text-muted-foreground mt-1">Semua yang tidak masuk kategori lain</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Automation Rules List */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm flex items-center gap-2">
              <Zap className="h-4 w-4" />Automation Rules
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-center text-muted-foreground py-8 text-sm">Loading rules...</p>
          ) : rules.length === 0 ? (
            <div className="text-center py-8">
              <Zap className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
              <p className="text-muted-foreground text-sm">No automation rules configured</p>
            </div>
          ) : (
            <div className="space-y-3">
              {rules.map((rule) => {
                const trigger = TRIGGER_CONFIG[rule.triggerType] || { label: rule.triggerType, icon: Zap, color: 'bg-slate-100 text-slate-700' };
                const action = ACTION_CONFIG[rule.actionType] || { label: rule.actionType, icon: Zap, color: 'bg-slate-100 text-slate-700' };
                const TriggerIcon = trigger.icon;
                const ActionIcon = action.icon;

                return (
                  <div
                    key={rule.id}
                    className={`flex items-center justify-between p-4 rounded-lg border transition-colors ${
                      rule.isActive
                        ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                        : 'bg-slate-50 dark:bg-slate-800/50 border-slate-100 dark:border-slate-800 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      {/* Trigger */}
                      <div className="flex items-center gap-2">
                        <div className={`w-8 h-8 rounded flex items-center justify-center ${trigger.color}`}>
                          <TriggerIcon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-muted-foreground">WHEN</p>
                          <p className="text-sm font-medium truncate">{trigger.label}</p>
                        </div>
                      </div>

                      <ArrowRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />

                      {/* Action */}
                      <div className="flex items-center gap-2">
                        <div className={`w-8 h-8 rounded flex items-center justify-center ${action.color}`}>
                          <ActionIcon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-muted-foreground">THEN</p>
                          <p className="text-sm font-medium truncate">{action.label}</p>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 flex-shrink-0">
                      {/* Stats */}
                      <div className="text-right hidden md:block">
                        <p className="text-xs text-muted-foreground">Runs: {rule.runCount}</p>
                        {rule.lastRunAt && (
                          <p className="text-[10px] text-muted-foreground">
                            Last: {format(new Date(rule.lastRunAt), 'dd/MM HH:mm')}
                          </p>
                        )}
                      </div>

                      {/* Toggle */}
                      <Button
                        variant={rule.isActive ? "default" : "outline"}
                        size="sm"
                        className="h-8 w-8 p-0"
                        onClick={() => toggleMutation.mutate({ id: rule.id, isActive: !rule.isActive })}
                      >
                        {rule.isActive ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* RFM Scoring Info */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Target className="h-4 w-4" />RFM Scoring System
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-3 gap-4">
            <div>
              <h4 className="font-medium text-sm mb-2 text-blue-600">Recency (R)</h4>
              <div className="space-y-1 text-xs text-muted-foreground">
                <p>5 = Last order ≤ 7 hari</p>
                <p>4 = Last order ≤ 14 hari</p>
                <p>3 = Last order ≤ 30 hari</p>
                <p>2 = Last order ≤ 60 hari</p>
                <p>1 = Last order &gt; 60 hari</p>
              </div>
            </div>
            <div>
              <h4 className="font-medium text-sm mb-2 text-green-600">Frequency (F)</h4>
              <div className="space-y-1 text-xs text-muted-foreground">
                <p>5 = Orders ≥ 20</p>
                <p>4 = Orders ≥ 10</p>
                <p>3 = Orders ≥ 5</p>
                <p>2 = Orders ≥ 2</p>
                <p>1 = Orders &lt; 2</p>
              </div>
            </div>
            <div>
              <h4 className="font-medium text-sm mb-2 text-purple-600">Monetary (M)</h4>
              <div className="space-y-1 text-xs text-muted-foreground">
                <p>5 = LTV ≥ Rp 1.000.000</p>
                <p>4 = LTV ≥ Rp 500.000</p>
                <p>3 = LTV ≥ Rp 200.000</p>
                <p>2 = LTV ≥ Rp 50.000</p>
                <p>1 = LTV &lt; Rp 50.000</p>
              </div>
            </div>
          </div>
          <div className="mt-4 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-100 dark:border-slate-700">
            <p className="text-xs text-muted-foreground">
              <strong>Health Score</strong> = (RFM Total × 7) + Recency Bonus (15) + Frequency Bonus (10) — Max 100
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
