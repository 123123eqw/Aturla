import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useAuth } from '@/features/auth';
import { useNotifications, AppNotification } from '@/hooks/useNotifications';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { 
  Bell, 
  Check, 
  Trash2, 
  ArrowLeft, 
  Package, 
  CreditCard, 
  Wallet, 
  Coins,
  Info,
  CheckCheck
} from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { formatDistanceToNow } from 'date-fns';

const iconMap: Record<string, typeof Package> = {
  order: Package,
  payment: CreditCard,
  wallet: Wallet,
  coin: Coins,
  default: Info,
};

function NotificationItem({ 
  notification, 
  onRead 
}: { 
  notification: AppNotification; 
  onRead: (id: string) => void;
}) {
  const Icon = iconMap[notification.type] || iconMap.default;
  const navigate = useNavigate();

  const handleClick = () => {
    if (!notification.is_read) {
      onRead(notification.id);
    }
    if (notification.link) {
      navigate(notification.link);
    }
  };

  return (
    <div
      onClick={handleClick}
      className={`
        flex items-start gap-4 p-4 rounded-lg cursor-pointer transition-colors
        ${notification.is_read ? 'bg-card/50' : 'bg-card border-l-4 border-l-primary'}
        hover:bg-accent
      `}
    >
      <div className={`
        w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0
        ${notification.is_read ? 'bg-muted' : 'bg-primary/10'}
      `}>
        <Icon className={`w-5 h-5 ${notification.is_read ? 'text-muted-foreground' : 'text-primary'}`} />
      </div>
      
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <h4 className={`font-medium ${notification.is_read ? 'text-foreground' : 'text-foreground font-semibold'}`}>
            {notification.title}
          </h4>
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {formatDistanceToNow(notification.created_at)}
          </span>
        </div>
        <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
          {notification.body}
        </p>
      </div>

      {!notification.is_read && (
        <div className="w-2 h-2 rounded-full bg-primary flex-shrink-0 mt-2" />
      )}
    </div>
  );
}

export default function DashboardNotifications() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { items, unread, isLoading, markRead: markAsReadHook, markAllRead, refetch } = useNotifications(user?.id);

  const markAsRead = async (id: string) => {
    await markAsReadHook(id);
    refetch();
  };

  const handleMarkAllRead = async () => {
    await markAllRead();
    toast.success(t('dashboardNotifications.allMarkedRead'));
  };

  const deleteAll = async () => {
    if (!user) return;
    
    const { error } = await supabase
      .from('notifications')
      .delete()
      .eq('user_id', user.id);

    if (!error) {
      toast.success(t('dashboardNotifications.allDeleted'));
      refetch();
    }
  };

  return (
    <div className="p-4 md:p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate('/dashboard')}
            className="hidden md:flex"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Bell className="w-6 h-6" />
              {t('dashboardNotifications.title')}
              {unread > 0 && (
                <span className="px-2 py-0.5 text-xs bg-primary text-primary-foreground rounded-full">
                  {unread}
                </span>
              )}
            </h1>
            <p className="text-sm text-muted-foreground">
              {unread > 0 ? `${unread} ${t('dashboardNotifications.unread')}` : t('dashboardNotifications.allRead')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {unread > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleMarkAllRead}
              className="hidden sm:flex items-center gap-2"
            >
              <CheckCheck className="w-4 h-4" />
              {t('dashboardNotifications.markAllRead')}
            </Button>
          )}
          {items.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={deleteAll}
              className="text-destructive hover:text-destructive"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-12">
          <Bell className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium">{t('dashboardNotifications.noNotifications')}</h3>
          <p className="text-muted-foreground mt-1">
            {t('dashboardNotifications.noNotificationsDesc')}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((notification) => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              onRead={markAsRead}
            />
          ))}
        </div>
      )}
    </div>
  );
}
