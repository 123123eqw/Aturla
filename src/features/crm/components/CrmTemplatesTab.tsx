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
  DialogFooter,
} from "@/shared/components/ui/dialog";
import {
  MessageSquare,
  Plus,
  Edit,
  Trash2,
  Copy,
  Mail,
  Phone,
  Bell,
} from "lucide-react";
import { CrmService, type CrmTemplate } from "@/services/crm.service";
import { useToast } from "@/shared/hooks/use-toast";

const CATEGORY_CONFIG: Record<string, { label: string; color: string }> = {
  general: { label: 'General', color: 'bg-slate-100 text-slate-700' },
  welcome: { label: 'Welcome', color: 'bg-green-100 text-green-700' },
  re_engagement: { label: 'Re-engagement', color: 'bg-orange-100 text-orange-700' },
  promo: { label: 'Promo', color: 'bg-blue-100 text-blue-700' },
  vip: { label: 'VIP', color: 'bg-purple-100 text-purple-700' },
  follow_up: { label: 'Follow Up', color: 'bg-yellow-100 text-yellow-700' },
  thank_you: { label: 'Thank You', color: 'bg-pink-100 text-pink-700' },
};

const TYPE_ICONS: Record<string, any> = {
  whatsapp: Phone,
  email: Mail,
  notification: Bell,
};

export default function CrmTemplatesTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showDialog, setShowDialog] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<CrmTemplate | null>(null);
  const [form, setForm] = useState({
    name: '',
    type: 'whatsapp',
    subject: '',
    body: '',
    category: 'general',
    variables: '',
  });

  // Fetch templates
  const { data: templates = [], isLoading } = useQuery({
    queryKey: ['crm-templates'],
    queryFn: () => CrmService.getTemplates(),
  });

  // Create template
  const createMutation = useMutation({
    mutationFn: () => CrmService.createTemplate({
      name: form.name,
      type: form.type,
      subject: form.subject || undefined,
      body: form.body,
      variables: form.variables ? form.variables.split(',').map(v => v.trim()) : [],
      category: form.category,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm-templates'] });
      setShowDialog(false);
      resetForm();
      toast({ title: '✅ Template created' });
    },
  });

  // Update template
  const updateMutation = useMutation({
    mutationFn: () => CrmService.updateTemplate(editingTemplate!.id, {
      name: form.name,
      type: form.type as any,
      subject: form.subject || null,
      body: form.body,
      variables: form.variables ? form.variables.split(',').map(v => v.trim()) : [],
      category: form.category,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm-templates'] });
      setShowDialog(false);
      setEditingTemplate(null);
      resetForm();
      toast({ title: '✅ Template updated' });
    },
  });

  // Delete template
  const deleteMutation = useMutation({
    mutationFn: (id: string) => CrmService.deleteTemplate(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm-templates'] });
      toast({ title: '✅ Template deleted' });
    },
  });

  const resetForm = () => {
    setForm({ name: '', type: 'whatsapp', subject: '', body: '', category: 'general', variables: '' });
  };

  const openEdit = (template: CrmTemplate) => {
    setEditingTemplate(template);
    setForm({
      name: template.name,
      type: template.type,
      subject: template.subject || '',
      body: template.body,
      category: template.category,
      variables: template.variables.join(', '),
    });
    setShowDialog(true);
  };

  const openCreate = () => {
    setEditingTemplate(null);
    resetForm();
    setShowDialog(true);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: '📋 Copied to clipboard' });
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Message Templates</h3>
          <p className="text-sm text-muted-foreground">Template pesan untuk komunikasi dengan customer</p>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4 mr-1" />New Template
        </Button>
      </div>

      {/* Template Grid */}
      {isLoading ? (
        <p className="text-center text-muted-foreground py-12">Loading templates...</p>
      ) : templates.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <MessageSquare className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
            <p className="text-muted-foreground">No templates yet</p>
            <Button size="sm" className="mt-3" onClick={openCreate}>
              <Plus className="h-4 w-4 mr-1" />Create First Template
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((template) => {
            const TypeIcon = TYPE_ICONS[template.type] || MessageSquare;
            const catConfig = CATEGORY_CONFIG[template.category] || CATEGORY_CONFIG.general;
            return (
              <Card key={template.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-[#685AFF]/10 flex items-center justify-center">
                        <TypeIcon className="h-4 w-4 text-[#685AFF]" />
                      </div>
                      <div>
                        <p className="font-medium text-sm">{template.name}</p>
                        <Badge className={`${catConfig.color} border-0 text-[10px] mt-0.5`}>
                          {catConfig.label}
                        </Badge>
                      </div>
                    </div>
                    <Badge variant="outline" className="text-[10px]">{template.type}</Badge>
                  </div>

                  <p className="text-xs text-muted-foreground line-clamp-3 mb-3 min-h-[48px]">
                    {template.body}
                  </p>

                  {template.variables.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-3">
                      {template.variables.map(v => (
                        <Badge key={v} variant="outline" className="text-[10px] px-1.5 py-0 font-mono">
                          {`{{${v}}}`}
                        </Badge>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t">
                    <span className="text-[10px] text-muted-foreground">Used {template.usageCount}x</span>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => copyToClipboard(template.body)}>
                        <Copy className="h-3 w-3" />
                      </Button>
                      <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => openEdit(template)}>
                        <Edit className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-red-500 hover:text-red-700"
                        onClick={() => {
                          if (confirm('Delete this template?')) deleteMutation.mutate(template.id);
                        }}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingTemplate ? 'Edit Template' : 'Create Template'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-1 block">Name</label>
              <Input
                value={form.name}
                onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="Template name..."
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium mb-1 block">Type</label>
                <Select value={form.type} onValueChange={(v) => setForm(f => ({ ...f, type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                    <SelectItem value="email">Email</SelectItem>
                    <SelectItem value="notification">Notification</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Category</label>
                <Select value={form.category} onValueChange={(v) => setForm(f => ({ ...f, category: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(CATEGORY_CONFIG).map(([key, cfg]) => (
                      <SelectItem key={key} value={key}>{cfg.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {form.type === 'email' && (
              <div>
                <label className="text-sm font-medium mb-1 block">Subject</label>
                <Input
                  value={form.subject}
                  onChange={(e) => setForm(f => ({ ...f, subject: e.target.value }))}
                  placeholder="Email subject..."
                />
              </div>
            )}
            <div>
              <label className="text-sm font-medium mb-1 block">Body</label>
              <Textarea
                value={form.body}
                onChange={(e) => setForm(f => ({ ...f, body: e.target.value }))}
                placeholder="Message body... Use {{variable}} for dynamic content"
                className="min-h-[120px]"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Variables (comma separated)</label>
              <Input
                value={form.variables}
                onChange={(e) => setForm(f => ({ ...f, variables: e.target.value }))}
                placeholder="name, discount, product"
              />
              <p className="text-[11px] text-muted-foreground mt-1">Use {`{{variable}}`} in body to reference these</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>Cancel</Button>
            <Button
              onClick={() => editingTemplate ? updateMutation.mutate() : createMutation.mutate()}
              disabled={!form.name || !form.body || createMutation.isPending || updateMutation.isPending}
            >
              {editingTemplate ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
