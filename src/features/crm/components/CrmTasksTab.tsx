import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import {
  ListTodo,
  CheckCircle,
  Clock,
  AlertTriangle,
  Plus,
  Filter,
} from "lucide-react";
import { CrmService, type CrmTask } from "@/services/crm.service";
import { format } from "date-fns";
import { useToast } from "@/shared/hooks/use-toast";

export default function CrmTasksTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("pending");

  // Fetch tasks
  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['crm-tasks', statusFilter],
    queryFn: () => CrmService.getTasks({ status: statusFilter }),
  });

  // Complete task
  const completeTaskMutation = useMutation({
    mutationFn: (taskId: string) => CrmService.updateTaskStatus(taskId, 'completed'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm-tasks'] });
      toast({ title: '✅ Task completed' });
    },
  });

  // Cancel task
  const cancelTaskMutation = useMutation({
    mutationFn: (taskId: string) => CrmService.updateTaskStatus(taskId, 'cancelled'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm-tasks'] });
      toast({ title: 'Task cancelled' });
    },
  });

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent': return 'border-red-300 bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300';
      case 'high': return 'border-orange-300 bg-orange-50 text-orange-700 dark:bg-orange-900/20 dark:text-orange-300';
      case 'medium': return 'border-blue-300 bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300';
      default: return 'border-slate-300 bg-slate-50 text-slate-700 dark:bg-slate-900/20 dark:text-slate-300';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'call': return '📞';
      case 'email': return '📧';
      case 'whatsapp': return '💬';
      case 'follow_up': return '🔄';
      case 'review': return '⭐';
      default: return '📋';
    }
  };

  const pendingCount = tasks.filter(t => t.status === 'pending').length;
  const overdueCount = tasks.filter(t => t.status === 'pending' && t.dueDate && new Date(t.dueDate) < new Date()).length;

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center">
              <Clock className="h-5 w-5 text-yellow-600" />
            </div>
            <div>
              <p className="text-xl font-bold">{pendingCount}</p>
              <p className="text-xs text-muted-foreground">Pending Tasks</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
              <AlertTriangle className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <p className="text-xl font-bold">{overdueCount}</p>
              <p className="text-xs text-muted-foreground">Overdue</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <CheckCircle className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-xl font-bold">{tasks.filter(t => t.status === 'completed').length}</p>
              <p className="text-xs text-muted-foreground">Completed</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter */}
      <div className="flex items-center gap-3">
        <Filter className="h-4 w-4 text-muted-foreground" />
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Tasks</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Task List */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <p className="text-center text-muted-foreground py-12 text-sm">Loading tasks...</p>
          ) : tasks.length === 0 ? (
            <div className="text-center py-12">
              <ListTodo className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
              <p className="text-muted-foreground text-sm">No tasks found</p>
              <p className="text-xs text-muted-foreground mt-1">Tasks will appear here when created from customer detail</p>
            </div>
          ) : (
            <div className="divide-y">
              {tasks.map((task) => {
                const isOverdue = task.status === 'pending' && task.dueDate && new Date(task.dueDate) < new Date();
                return (
                  <div key={task.id} className={`flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors ${isOverdue ? 'bg-red-50/50 dark:bg-red-900/10' : ''}`}>
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <button
                        onClick={() => task.status !== 'completed' && completeTaskMutation.mutate(task.id)}
                        disabled={task.status === 'completed' || task.status === 'cancelled'}
                        className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors flex-shrink-0 ${
                          task.status === 'completed'
                            ? 'bg-green-500 border-green-500 text-white'
                            : task.status === 'cancelled'
                            ? 'bg-slate-300 border-slate-300'
                            : 'border-slate-300 hover:border-green-400'
                        }`}
                      >
                        {task.status === 'completed' && <CheckCircle className="h-3.5 w-3.5" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm">{getTypeIcon(task.type)}</span>
                          <p className={`text-sm font-medium truncate ${task.status === 'completed' ? 'line-through text-muted-foreground' : ''}`}>
                            {task.title}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          {task.customerName && (
                            <span className="text-[11px] text-muted-foreground">
                              👤 {task.customerName}
                            </span>
                          )}
                          <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${getPriorityColor(task.priority)}`}>
                            {task.priority}
                          </Badge>
                          {task.dueDate && (
                            <span className={`text-[11px] ${isOverdue ? 'text-red-600 font-medium' : 'text-muted-foreground'}`}>
                              {isOverdue ? '⚠️ Overdue: ' : 'Due: '}
                              {format(new Date(task.dueDate), 'dd/MM/yy')}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    {task.status === 'pending' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs text-muted-foreground hover:text-red-600"
                        onClick={() => cancelTaskMutation.mutate(task.id)}
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
