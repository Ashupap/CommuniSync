import { apiRequest } from '@/lib/queryClient';

interface CreateNotificationParams {
  userId: string;
  type: 'message' | 'mention' | 'reaction' | 'announcement' | 'system';
  title: string;
  content?: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  channelId?: string;
  messageId?: string;
  senderId?: string;
  metadata?: any;
}

class NotificationService {
  // Create a notification for a new message
  async createMessageNotification(params: {
    recipientId: string;
    senderId: string;
    senderName: string;
    channelId: string;
    channelName: string;
    messageContent: string;
    isDirect: boolean;
    messageId: string;
  }) {
    const { recipientId, senderId, senderName, channelId, channelName, messageContent, isDirect, messageId } = params;
    
    // Don't notify users about their own messages
    if (recipientId === senderId) return;

    const notification: CreateNotificationParams = {
      userId: recipientId,
      type: 'message',
      title: isDirect 
        ? `New message from ${senderName}` 
        : `New message in ${channelName}`,
      content: messageContent.length > 100 
        ? `${messageContent.substring(0, 100)}...` 
        : messageContent,
      priority: isDirect ? 'high' : 'medium',
      channelId,
      messageId,
      senderId,
      metadata: {
        senderName,
        channelName,
        isDirect,
      },
    };

    await this.createNotification(notification);
  }

  // Create a notification for a mention
  async createMentionNotification(params: {
    recipientId: string;
    senderId: string;
    senderName: string;
    channelId: string;
    channelName: string;
    messageContent: string;
    messageId: string;
  }) {
    const { recipientId, senderId, senderName, channelId, channelName, messageContent, messageId } = params;
    
    // Don't notify users about their own mentions
    if (recipientId === senderId) return;

    const notification: CreateNotificationParams = {
      userId: recipientId,
      type: 'mention',
      title: `${senderName} mentioned you in ${channelName}`,
      content: messageContent.length > 100 
        ? `${messageContent.substring(0, 100)}...` 
        : messageContent,
      priority: 'high',
      channelId,
      messageId,
      senderId,
      metadata: {
        senderName,
        channelName,
      },
    };

    await this.createNotification(notification);
  }

  // Create a notification for a reaction
  async createReactionNotification(params: {
    recipientId: string;
    reactorId: string;
    reactorName: string;
    emoji: string;
    messageId: string;
    channelId?: string;
    channelName?: string;
  }) {
    const { recipientId, reactorId, reactorName, emoji, messageId, channelId, channelName } = params;
    
    // Don't notify users about their own reactions
    if (recipientId === reactorId) return;

    const notification: CreateNotificationParams = {
      userId: recipientId,
      type: 'reaction',
      title: `${reactorName} reacted with ${emoji}`,
      content: channelName ? `in ${channelName}` : 'to your message',
      priority: 'low',
      channelId,
      messageId,
      senderId: reactorId,
      metadata: {
        reactorName,
        emoji,
        channelName,
      },
    };

    await this.createNotification(notification);
  }

  // Create a notification for announcements
  async createAnnouncementNotification(params: {
    recipientId: string;
    title: string;
    content: string;
    priority?: 'low' | 'medium' | 'high' | 'urgent';
    authorId: string;
    authorName: string;
  }) {
    const { recipientId, title, content, priority = 'high', authorId, authorName } = params;

    const notification: CreateNotificationParams = {
      userId: recipientId,
      type: 'announcement',
      title: `New announcement: ${title}`,
      content: content.length > 100 
        ? `${content.substring(0, 100)}...` 
        : content,
      priority,
      senderId: authorId,
      metadata: {
        authorName,
        announcementTitle: title,
      },
    };

    await this.createNotification(notification);
  }

  // Create a system notification
  async createSystemNotification(params: {
    recipientId: string;
    title: string;
    content?: string;
    priority?: 'low' | 'medium' | 'high' | 'urgent';
    metadata?: any;
  }) {
    const { recipientId, title, content, priority = 'medium', metadata } = params;

    const notification: CreateNotificationParams = {
      userId: recipientId,
      type: 'system',
      title,
      content,
      priority,
      metadata,
    };

    await this.createNotification(notification);
  }

  // Base method to create notifications
  private async createNotification(notification: CreateNotificationParams) {
    try {
      await apiRequest('POST', '/api/notifications', notification);
    } catch (error) {
      console.error('Failed to create notification:', error);
    }
  }

  // Extract mentions from message content
  extractMentions(content: string): string[] {
    const mentionRegex = /@(\w+)/g;
    const mentions: string[] = [];
    let match;
    
    while ((match = mentionRegex.exec(content)) !== null) {
      mentions.push(match[1]);
    }
    
    return mentions;
  }

  // Check if message content has urgent keywords
  isUrgentMessage(content: string): boolean {
    const urgentKeywords = ['urgent', 'emergency', 'asap', 'critical', 'immediate', '🚨'];
    const lowerContent = content.toLowerCase();
    
    return urgentKeywords.some(keyword => lowerContent.includes(keyword));
  }
}

export const notificationService = new NotificationService();