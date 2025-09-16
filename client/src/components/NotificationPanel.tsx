import { useState } from 'react';
import { Bell, BellOff, Settings, Check, CheckCheck, Clock, AlertTriangle, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useNotifications } from '@/hooks/useNotifications';
import { formatDistanceToNow } from 'date-fns';

interface Notification {
  id: string;
  type: 'message' | 'mention' | 'reaction' | 'announcement' | 'system';
  title: string;
  content?: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  isRead: boolean;
  channelId?: string;
  messageId?: string;
  senderId?: string;
  createdAt: string;
}

interface NotificationPanelProps {
  onNotificationPreferences?: () => void;
}

export function NotificationPanel({ onNotificationPreferences }: NotificationPanelProps) {
  const [open, setOpen] = useState(false);
  const {
    notifications,
    unreadCount,
    isInFocusMode,
    markAsRead,
    markAllAsRead,
    notificationsLoading,
    isMarkingAsRead,
    isMarkingAllAsRead,
  } = useNotifications();

  const getPriorityIcon = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return <AlertTriangle className="w-4 h-4 text-red-500" />;
      case 'high':
        return <AlertTriangle className="w-4 h-4 text-orange-500" />;
      case 'medium':
        return <Info className="w-4 h-4 text-blue-500" />;
      case 'low':
        return <Info className="w-4 h-4 text-gray-500" />;
      default:
        return <Info className="w-4 h-4 text-blue-500" />;
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'message':
        return '💬';
      case 'mention':
        return '👤';
      case 'reaction':
        return '😊';
      case 'announcement':
        return '📢';
      case 'system':
        return '⚙️';
      default:
        return '📝';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return 'border-l-red-500 bg-red-50 dark:bg-red-950';
      case 'high':
        return 'border-l-orange-500 bg-orange-50 dark:bg-orange-950';
      case 'medium':
        return 'border-l-blue-500 bg-blue-50 dark:bg-blue-950';
      case 'low':
        return 'border-l-gray-500 bg-gray-50 dark:bg-gray-950';
      default:
        return 'border-l-blue-500 bg-blue-50 dark:bg-blue-950';
    }
  };

  const handleNotificationClick = (notification: Notification) => {
    if (!notification.isRead) {
      markAsRead(notification.id);
    }
    
    // Navigate to the relevant location (channel, message, etc.)
    if (notification.channelId) {
      // You can add navigation logic here
      console.log('Navigate to channel:', notification.channelId);
    }
  };

  const unreadNotifications = notifications.filter(n => !n.isRead);
  const readNotifications = notifications.filter(n => n.isRead);

  const NotificationItem = ({ notification }: { notification: Notification }) => (
    <div
      className={`p-3 border-l-4 rounded-lg cursor-pointer transition-all hover:shadow-md ${
        notification.isRead 
          ? 'bg-card border-l-gray-300' 
          : getPriorityColor(notification.priority)
      }`}
      onClick={() => handleNotificationClick(notification)}
      data-testid={`notification-${notification.id}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2 flex-1 min-w-0">
          <span className="text-lg">{getTypeIcon(notification.type)}</span>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <p className={`text-sm font-medium truncate ${
                notification.isRead ? 'text-muted-foreground' : 'text-foreground'
              }`}>
                {notification.title}
              </p>
              {getPriorityIcon(notification.priority)}
            </div>
            {notification.content && (
              <p className={`text-xs line-clamp-2 ${
                notification.isRead ? 'text-muted-foreground' : 'text-muted-foreground'
              }`}>
                {notification.content}
              </p>
            )}
            <div className="flex items-center gap-2 mt-2">
              <span className="text-xs text-muted-foreground">
                {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
              </span>
              {!notification.isRead && (
                <Badge variant="secondary" className="text-xs px-1 py-0">
                  New
                </Badge>
              )}
            </div>
          </div>
        </div>
        {!notification.isRead && (
          <Button
            variant="ghost"
            size="sm"
            className="p-1 h-auto"
            onClick={(e) => {
              e.stopPropagation();
              markAsRead(notification.id);
            }}
            data-testid={`button-mark-read-${notification.id}`}
          >
            <Check className="w-3 h-3" />
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="relative"
          data-testid="button-notifications"
        >
          {isInFocusMode ? (
            <BellOff className="w-5 h-5" />
          ) : (
            <Bell className="w-5 h-5" />
          )}
          {unreadCount > 0 && (
            <Badge 
              variant="destructive" 
              className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center text-xs p-0"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </Badge>
          )}
        </Button>
      </SheetTrigger>
      
      <SheetContent className="w-full sm:w-96">
        <SheetHeader className="space-y-4">
          <div className="flex items-center justify-between">
            <SheetTitle className="flex items-center gap-2">
              <Bell className="w-5 h-5" />
              Notifications
              {isInFocusMode && (
                <Badge variant="outline" className="text-xs">
                  Focus Mode
                </Badge>
              )}
            </SheetTitle>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => markAllAsRead()}
                  disabled={isMarkingAllAsRead}
                  data-testid="button-mark-all-read"
                >
                  <CheckCheck className="w-4 h-4" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={onNotificationPreferences}
                data-testid="button-notification-settings"
              >
                <Settings className="w-4 h-4" />
              </Button>
            </div>
          </div>
          
          {unreadCount > 0 && (
            <div className="text-sm text-muted-foreground">
              {unreadCount} unread notification{unreadCount !== 1 ? 's' : ''}
            </div>
          )}
        </SheetHeader>

        <div className="mt-6">
          {notificationsLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-sm text-muted-foreground">Loading notifications...</div>
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Bell className="w-12 h-12 text-muted-foreground mb-4" />
              <p className="text-sm text-muted-foreground">No notifications yet</p>
              <p className="text-xs text-muted-foreground mt-1">
                You'll see notifications here when you receive messages, mentions, and updates
              </p>
            </div>
          ) : (
            <Tabs defaultValue="unread" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="unread" className="relative">
                  Unread
                  {unreadNotifications.length > 0 && (
                    <Badge variant="secondary" className="ml-2 h-5 px-2 text-xs">
                      {unreadNotifications.length}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="all">All</TabsTrigger>
              </TabsList>
              
              <TabsContent value="unread" className="mt-4">
                <ScrollArea className="h-[400px]">
                  {unreadNotifications.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-8 text-center">
                      <Check className="w-8 h-8 text-green-500 mb-2" />
                      <p className="text-sm text-muted-foreground">All caught up!</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        No unread notifications
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {unreadNotifications.map((notification) => (
                        <NotificationItem key={notification.id} notification={notification} />
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </TabsContent>
              
              <TabsContent value="all" className="mt-4">
                <ScrollArea className="h-[400px]">
                  <div className="space-y-3">
                    {unreadNotifications.map((notification) => (
                      <NotificationItem key={notification.id} notification={notification} />
                    ))}
                    {unreadNotifications.length > 0 && readNotifications.length > 0 && (
                      <Separator className="my-4" />
                    )}
                    {readNotifications.map((notification) => (
                      <NotificationItem key={notification.id} notification={notification} />
                    ))}
                  </div>
                </ScrollArea>
              </TabsContent>
            </Tabs>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}