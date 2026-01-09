import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useWebSocket } from '@/context/WebSocketContext';
import { API } from '@/App';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Bell, Check, CheckCheck, Clock, Radio, Users, Truck, AlertTriangle } from 'lucide-react';

export default function Notifications() {
  const { user } = useAuth();
  const { lastMessage } = useWebSocket();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNotifications();
  }, []);

  useEffect(() => {
    if (lastMessage?.type === 'notification') {
      setNotifications((prev) => [lastMessage.notification, ...prev]);
    }
  }, [lastMessage]);

  const fetchNotifications = async () => {
    try {
      const response = await fetch(`${API}/notifications`, { credentials: 'include' });
      if (response.ok) {
        const data = await response.json();
        setNotifications(data);
      }
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (notificationId) => {
    try {
      await fetch(`${API}/notifications/${notificationId}/read`, {
        method: 'PUT',
        credentials: 'include',
      });
      setNotifications((prev) =>
        prev.map((n) =>
          n.notification_id === notificationId ? { ...n, is_read: true } : n
        )
      );
    } catch (error) {
      console.error('Failed to mark as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      const unread = notifications.filter((n) => !n.is_read);
      await Promise.all(
        unread.map((n) =>
          fetch(`${API}/notifications/${n.notification_id}/read`, {
            method: 'PUT',
            credentials: 'include',
          })
        )
      );
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      toast.success('All notifications marked as read');
    } catch (error) {
      toast.error('Failed to mark all as read');
    }
  };

  const getIcon = (type) => {
    switch (type) {
      case 'page':
        return <Radio className="w-5 h-5 text-red-400" />;
      case 'staffing_update':
        return <Users className="w-5 h-5 text-emerald-400" />;
      case 'incident':
        return <AlertTriangle className="w-5 h-5 text-amber-400" />;
      case 'approval_request':
        return <Check className="w-5 h-5 text-blue-400" />;
      case 'timer_followup':
        return <Clock className="w-5 h-5 text-purple-400" />;
      default:
        return <Bell className="w-5 h-5 text-zinc-400" />;
    }
  };

  const getTypeLabel = (type) => {
    switch (type) {
      case 'page':
        return { label: 'Page', color: 'bg-red-500/20 text-red-400 border-red-500/30' };
      case 'staffing_update':
        return { label: 'Staffing', color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' };
      case 'incident':
        return { label: 'Incident', color: 'bg-amber-500/20 text-amber-400 border-amber-500/30' };
      case 'approval_request':
        return { label: 'Approval', color: 'bg-blue-500/20 text-blue-400 border-blue-500/30' };
      case 'timer_followup':
        return { label: 'Follow-up', color: 'bg-purple-500/20 text-purple-400 border-purple-500/30' };
      default:
        return { label: 'System', color: 'bg-zinc-500/20 text-zinc-400 border-zinc-500/30' };
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <Layout>
      <div className="space-y-6" data-testid="notifications-page">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-4xl font-heading font-black tracking-tighter text-white uppercase">
              Notifications
            </h1>
            <p className="text-zinc-400 text-sm mt-1">
              {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount > 1 ? 's' : ''}` : 'All caught up'}
            </p>
          </div>

          {unreadCount > 0 && (
            <Button
              onClick={markAllAsRead}
              variant="outline"
              className="bg-zinc-800 border-zinc-700 hover:bg-zinc-700 text-white"
            >
              <CheckCheck className="w-4 h-4 mr-2" />
              Mark all as read
            </Button>
          )}
        </div>

        {/* Notifications List */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : notifications.length === 0 ? (
          <div className="control-card p-12 text-center">
            <Bell className="w-12 h-12 text-zinc-600 mx-auto mb-4" />
            <p className="text-zinc-400">No notifications</p>
            <p className="text-zinc-500 text-sm mt-1">You will see updates here when they arrive</p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((notification) => {
              const typeInfo = getTypeLabel(notification.notification_type);
              
              return (
                <div
                  key={notification.notification_id}
                  className={`control-card p-4 transition-all ${
                    !notification.is_read ? 'border-l-2 border-l-red-500' : ''
                  }`}
                  data-testid={`notification-${notification.notification_id}`}
                >
                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 w-10 h-10 rounded-sm bg-zinc-800 flex items-center justify-center">
                      {getIcon(notification.notification_type)}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge className={typeInfo.color}>{typeInfo.label}</Badge>
                        {!notification.is_read && (
                          <span className="w-2 h-2 rounded-full bg-red-500" />
                        )}
                      </div>

                      <h3 className="font-heading font-bold text-white">{notification.title}</h3>
                      <p className="text-zinc-400 text-sm mt-1">{notification.message}</p>

                      <div className="flex items-center gap-4 mt-3">
                        <span className="text-zinc-500 text-xs flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(notification.created_at).toLocaleString()}
                        </span>

                        {!notification.is_read && (
                          <button
                            onClick={() => markAsRead(notification.notification_id)}
                            className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
                          >
                            Mark as read
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Layout>
  );
}
