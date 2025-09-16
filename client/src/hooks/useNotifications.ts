import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useAuth } from './useAuth';
import { useToast } from './use-toast';
import { useWebSocket } from './useWebSocket';

interface Notification {
  id: string;
  userId: string;
  type: 'message' | 'mention' | 'reaction' | 'announcement' | 'system';
  title: string;
  content?: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  isRead: boolean;
  channelId?: string;
  messageId?: string;
  senderId?: string;
  metadata?: any;
  createdAt: string;
}

interface NotificationPreferences {
  userId: string;
  emailNotifications: boolean;
  pushNotifications: boolean;
  desktopNotifications: boolean;
  soundNotifications: boolean;
  directMessages: boolean;
  channelMessages: boolean;
  mentions: boolean;
  reactions: boolean;
  announcements: boolean;
  focusMode: boolean;
  focusStartTime?: string;
  focusEndTime?: string;
  priorityFilter: 'all' | 'high' | 'urgent';
}

export function useNotifications() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { lastMessage } = useWebSocket();
  const [permission, setPermission] = useState<NotificationPermission>('default');

  // Request browser notification permission on load
  useEffect(() => {
    if ('Notification' in window) {
      setPermission(Notification.permission);
      
      if (Notification.permission === 'default') {
        Notification.requestPermission().then(setPermission);
      }
    }
  }, []);

  // Handle real-time notification events via WebSocket
  useEffect(() => {
    if (lastMessage?.type === 'new_notification') {
      // Invalidate notification queries to refresh the data
      queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
      queryClient.invalidateQueries({ queryKey: ['/api/notifications/unread-count'] });
      
      // Show browser notification for the new notification
      const notification = lastMessage.data;
      showBrowserNotification(notification);
    }
  }, [lastMessage, queryClient, showBrowserNotification]);

  // Fetch notification preferences
  const { data: preferences, isLoading: preferencesLoading } = useQuery<NotificationPreferences>({
    queryKey: ['/api/notifications/preferences'],
    enabled: !!user,
    retry: false,
  });

  // Fetch notifications
  const { data: notifications = [], isLoading: notificationsLoading } = useQuery<Notification[]>({
    queryKey: ['/api/notifications'],
    enabled: !!user,
    retry: false,
  });

  // Fetch unread count
  const { data: unreadCountData } = useQuery<{ count: number }>({
    queryKey: ['/api/notifications/unread-count'],
    enabled: !!user,
    retry: false,
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Check focus mode status
  const { data: focusModeData } = useQuery<{ isInFocus: boolean }>({
    queryKey: ['/api/notifications/focus-mode'],
    enabled: !!user,
    retry: false,
  });

  const unreadCount = unreadCountData?.count || 0;
  const isInFocusMode = focusModeData?.isInFocus || false;

  // Update notification preferences
  const updatePreferencesMutation = useMutation({
    mutationFn: (newPreferences: Partial<NotificationPreferences>) =>
      apiRequest('PUT', '/api/notifications/preferences', newPreferences),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notifications/preferences'] });
      queryClient.invalidateQueries({ queryKey: ['/api/notifications/focus-mode'] });
      toast({
        title: 'Success',
        description: 'Notification preferences updated',
      });
    },
    onError: () => {
      toast({
        title: 'Error',
        description: 'Failed to update notification preferences',
        variant: 'destructive',
      });
    },
  });

  // Mark notification as read
  const markAsReadMutation = useMutation({
    mutationFn: (notificationId: string) =>
      apiRequest('POST', `/api/notifications/${notificationId}/read`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
      queryClient.invalidateQueries({ queryKey: ['/api/notifications/unread-count'] });
    },
  });

  // Mark all notifications as read
  const markAllAsReadMutation = useMutation({
    mutationFn: () => apiRequest('POST', '/api/notifications/read-all'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
      queryClient.invalidateQueries({ queryKey: ['/api/notifications/unread-count'] });
      toast({
        title: 'Success',
        description: 'All notifications marked as read',
      });
    },
    onError: () => {
      toast({
        title: 'Error',
        description: 'Failed to mark notifications as read',
        variant: 'destructive',
      });
    },
  });

  // Show browser notification
  const showBrowserNotification = useCallback((notification: Notification) => {
    if (!preferences?.desktopNotifications || permission !== 'granted' || isInFocusMode) {
      return;
    }

    // Filter based on priority
    if (preferences.priorityFilter === 'high' && !['high', 'urgent'].includes(notification.priority)) {
      return;
    }
    if (preferences.priorityFilter === 'urgent' && notification.priority !== 'urgent') {
      return;
    }

    // Filter based on notification type preferences
    const typeEnabled = {
      message: preferences.directMessages || preferences.channelMessages,
      mention: preferences.mentions,
      reaction: preferences.reactions,
      announcement: preferences.announcements,
      system: true, // Always show system notifications
    };

    if (!typeEnabled[notification.type]) {
      return;
    }

    const browserNotification = new Notification(notification.title, {
      body: notification.content,
      icon: '/favicon.ico',
      tag: notification.id,
      requireInteraction: notification.priority === 'urgent',
    });

    browserNotification.onclick = () => {
      window.focus();
      markAsReadMutation.mutate(notification.id);
      browserNotification.close();
    };

    // Auto-close after 5 seconds unless urgent
    if (notification.priority !== 'urgent') {
      setTimeout(() => browserNotification.close(), 5000);
    }
  }, [preferences, permission, isInFocusMode, markAsReadMutation]);

  // Create new notification (for real-time events)
  const createNotification = useCallback(async (notification: Omit<Notification, 'id' | 'createdAt'>) => {
    try {
      await apiRequest('POST', '/api/notifications', notification);
      queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
      queryClient.invalidateQueries({ queryKey: ['/api/notifications/unread-count'] });
      
      // Show browser notification for new notifications
      showBrowserNotification(notification as Notification);
    } catch (error) {
      console.error('Failed to create notification:', error);
    }
  }, [queryClient, showBrowserNotification]);

  return {
    // Data
    notifications,
    preferences,
    unreadCount,
    isInFocusMode,
    permission,
    
    // Loading states
    notificationsLoading,
    preferencesLoading,
    
    // Actions
    updatePreferences: updatePreferencesMutation.mutate,
    markAsRead: markAsReadMutation.mutate,
    markAllAsRead: markAllAsReadMutation.mutate,
    createNotification,
    showBrowserNotification,
    
    // Mutation states
    isUpdatingPreferences: updatePreferencesMutation.isPending,
    isMarkingAsRead: markAsReadMutation.isPending,
    isMarkingAllAsRead: markAllAsReadMutation.isPending,
  };
}