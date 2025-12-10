import {
  users,
  channels,
  messages,
  channelMembers,
  leaveRequests,
  attendance,
  announcements,
  userPresence,
  messageReactions,
  notificationPreferences,
  notifications,
  type User,
  type UpsertUser,
  type Channel,
  type Message,
  type LeaveRequest,
  type Announcement,
  type Attendance,
  type NotificationPreferences,
  type Notification,
  type InsertMessage,
  type InsertChannel,
  type InsertLeaveRequest,
  type InsertAnnouncement,
  type InsertNotificationPreferences,
  type InsertNotification,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, asc, or, like, inArray, sql, gt } from "drizzle-orm";

export interface IStorage {
  // User operations (required for custom auth)
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  createUser(user: Omit<UpsertUser, 'id'>): Promise<User>;
  
  // Channel operations
  createChannel(channel: InsertChannel): Promise<Channel>;
  getUserChannels(userId: string): Promise<Channel[]>;
  getChannelById(channelId: string): Promise<Channel | undefined>;
  addChannelMember(channelId: string, userId: string, role?: string): Promise<void>;
  isUserChannelMember(channelId: string, userId: string): Promise<boolean>;
  findDirectMessageChannel(user1Id: string, user2Id: string): Promise<Channel | undefined>;
  
  // Message operations
  createMessage(message: InsertMessage): Promise<Message>;
  getMessageById(messageId: string): Promise<Message | undefined>;
  getChannelMessages(channelId: string, limit?: number, offset?: number): Promise<Message[]>;
  getThreadReplies(parentMessageId: string): Promise<Message[]>;
  pinMessage(messageId: string): Promise<void>;
  unpinMessage(messageId: string): Promise<void>;
  searchMessages(query: string, userId: string): Promise<Message[]>;
  // Reaction operations
  addReaction(messageId: string, userId: string, emoji: string): Promise<void>;
  removeReaction(messageId: string, userId: string, emoji: string): Promise<void>;
  getMessageReactions(messageId: string): Promise<any[]>;
  
  // HRMS operations
  createLeaveRequest(request: InsertLeaveRequest): Promise<LeaveRequest>;
  getLeaveRequests(employeeId?: string): Promise<LeaveRequest[]>;
  approveLeaveRequest(requestId: string, approverId: string): Promise<void>;
  rejectLeaveRequest(requestId: string, approverId: string): Promise<void>;
  
  // Announcement operations
  createAnnouncement(announcement: InsertAnnouncement): Promise<Announcement>;
  getAnnouncements(userId: string): Promise<Announcement[]>;
  
  // User directory
  searchUsers(query: string): Promise<User[]>;
  updateUserPresence(userId: string, status: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserById(id: string): Promise<User | undefined> {
    return this.getUser(id);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async createUser(userData: Omit<UpsertUser, 'id'>): Promise<User> {
    const [user] = await db.insert(users).values(userData).returning();
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  // Channel operations
  async createChannel(channel: InsertChannel): Promise<Channel> {
    const [newChannel] = await db.insert(channels).values(channel).returning();
    
    // Add creator as admin member
    if (channel.createdBy) {
      await this.addChannelMember(newChannel.id, channel.createdBy, "admin");
    }
    
    return newChannel;
  }

  async getUserChannels(userId: string): Promise<Channel[]> {
    const userChannels = await db
      .select({
        id: channels.id,
        name: channels.name,
        description: channels.description,
        type: channels.type,
        isPrivate: channels.isPrivate,
        createdBy: channels.createdBy,
        createdAt: channels.createdAt,
        updatedAt: channels.updatedAt,
      })
      .from(channels)
      .innerJoin(channelMembers, eq(channels.id, channelMembers.channelId))
      .where(eq(channelMembers.userId, userId))
      .orderBy(desc(channels.updatedAt));
    
    return userChannels;
  }

  async getChannelById(channelId: string): Promise<Channel | undefined> {
    const [channel] = await db.select().from(channels).where(eq(channels.id, channelId));
    return channel;
  }

  async addChannelMember(channelId: string, userId: string, role = "member"): Promise<void> {
    await db.insert(channelMembers).values({
      channelId,
      userId,
      role,
    });
  }

  async isUserChannelMember(channelId: string, userId: string): Promise<boolean> {
    const [member] = await db
      .select()
      .from(channelMembers)
      .where(and(
        eq(channelMembers.channelId, channelId),
        eq(channelMembers.userId, userId)
      ));
    
    return !!member;
  }

  async findDirectMessageChannel(user1Id: string, user2Id: string): Promise<Channel | undefined> {
    // Find direct channels where both users are members
    const directChannels = await db
      .select({
        id: channels.id,
        name: channels.name,
        description: channels.description,
        type: channels.type,
        isPrivate: channels.isPrivate,
        createdBy: channels.createdBy,
        createdAt: channels.createdAt,
        updatedAt: channels.updatedAt,
      })
      .from(channels)
      .innerJoin(channelMembers, eq(channels.id, channelMembers.channelId))
      .where(and(
        eq(channels.type, 'direct'),
        eq(channelMembers.userId, user1Id)
      ));

    // Check if user2 is also a member of any of these channels
    for (const channel of directChannels) {
      const isUser2Member = await this.isUserChannelMember(channel.id, user2Id);
      if (isUser2Member) {
        return channel;
      }
    }

    return undefined;
  }

  // Message operations
  async createMessage(message: InsertMessage): Promise<Message> {
    const [newMessage] = await db.insert(messages).values(message).returning();
    
    // Update channel's updatedAt timestamp
    await db
      .update(channels)
      .set({ updatedAt: new Date() })
      .where(eq(channels.id, message.channelId!));
    
    // Create notifications for relevant recipients
    await this.createMessageNotifications(newMessage);
    
    return newMessage;
  }

  private async createMessageNotifications(message: Message): Promise<void> {
    try {
      // Get channel details
      const channel = await this.getChannelById(message.channelId!);
      if (!channel) return;

      // Get sender details for notification content
      const sender = await this.getUserById(message.senderId);
      const senderName = sender?.name || 'Someone';

      // Check if this is a direct message channel
      const isDirect = channel.type === 'direct';

      // Extract mentions from message content
      const mentionRegex = /@(\w+)/g;
      const mentions: string[] = [];
      let match;
      while ((match = mentionRegex.exec(message.content)) !== null) {
        mentions.push(match[1]);
      }

      // Check for urgent keywords to set priority
      const urgentKeywords = ['urgent', 'emergency', 'asap', 'critical', 'immediate'];
      const isUrgent = urgentKeywords.some(keyword => 
        message.content.toLowerCase().includes(keyword)
      );
      const priority = isUrgent ? 'urgent' : (isDirect ? 'high' : 'medium');

      if (isDirect) {
        // For direct messages, notify the other participant
        const members = await this.getChannelMembers(channel.id);
        const recipient = members.find(member => member.userId !== message.senderId);
        
        if (recipient) {
          const preferences = await this.getNotificationPreferences(recipient.userId);
          
          // Check if user wants direct message notifications and is not in focus mode
          if (preferences?.directMessages !== false) {
            const shouldSkip = await this.shouldSkipNotification(recipient.userId, priority);
            
            if (!shouldSkip) {
              await this.createNotification({
                userId: recipient.userId,
                type: 'message',
                title: `New message from ${senderName}`,
                content: message.content.length > 100 
                  ? `${message.content.substring(0, 100)}...` 
                  : message.content,
                priority: priority as 'low' | 'medium' | 'high' | 'urgent',
                channelId: channel.id,
                messageId: message.id,
                senderId: message.senderId,
                metadata: {
                  senderName,
                  channelName: channel.name,
                  isDirect: true,
                },
              });
            }
          }
        }
      } else {
        // For channel messages, handle mentions and channel notifications
        const members = await this.getChannelMembers(channel.id);
        
        for (const member of members) {
          // Skip notifications for the sender
          if (member.userId === message.senderId) continue;
          
          const preferences = await this.getNotificationPreferences(member.userId);
          const user = await this.getUserById(member.userId);
          
          // Check if this user is mentioned
          const isMentioned = user?.name && mentions.includes(user.name);
          
          let shouldNotify = false;
          let notificationType: 'message' | 'mention' = 'message';
          let notificationTitle = '';
          let notificationPriority = priority;
          
          if (isMentioned) {
            // Always notify on mentions (unless focus mode blocks it)
            shouldNotify = preferences?.mentions !== false;
            notificationType = 'mention';
            notificationTitle = `${senderName} mentioned you in ${channel.name}`;
            notificationPriority = 'high'; // Mentions are high priority
          } else if (preferences?.channelMessages !== false) {
            // Regular channel message notification
            shouldNotify = true;
            notificationTitle = `New message in ${channel.name}`;
          }
          
          if (shouldNotify) {
            const shouldSkip = await this.shouldSkipNotification(member.userId, notificationPriority);
            
            if (!shouldSkip) {
              await this.createNotification({
                userId: member.userId,
                type: notificationType,
                title: notificationTitle,
                content: message.content.length > 100 
                  ? `${message.content.substring(0, 100)}...` 
                  : message.content,
                priority: notificationPriority as 'low' | 'medium' | 'high' | 'urgent',
                channelId: channel.id,
                messageId: message.id,
                senderId: message.senderId,
                metadata: {
                  senderName,
                  channelName: channel.name,
                  isDirect: false,
                  isMention: isMentioned,
                },
              });
            }
          }
        }
      }
    } catch (error) {
      console.error('Error creating message notifications:', error);
      // Don't throw - notification failure shouldn't prevent message creation
    }
  }

  private async shouldSkipNotification(userId: string, priority: string): Promise<boolean> {
    // Check if user is in focus mode
    const isInFocus = await this.isInFocusMode(userId);
    
    // Urgent notifications always go through, even in focus mode
    if (priority === 'urgent') {
      return false;
    }
    
    // In focus mode, skip non-urgent notifications
    if (isInFocus) {
      return true;
    }
    
    // Check priority filter preferences
    const preferences = await this.getNotificationPreferences(userId);
    if (preferences?.priorityFilter) {
      if (preferences.priorityFilter === 'urgent' && priority !== 'urgent') {
        return true;
      }
      if (preferences.priorityFilter === 'high' && !['high', 'urgent'].includes(priority)) {
        return true;
      }
    }
    
    return false;
  }

  async getMessageById(messageId: string): Promise<Message | undefined> {
    const [message] = await db
      .select()
      .from(messages)
      .where(eq(messages.id, messageId));
    
    return message;
  }

  async getChannelMessages(channelId: string, limit = 50, offset = 0): Promise<Message[]> {
    const channelMessages = await db
      .select()
      .from(messages)
      .where(eq(messages.channelId, channelId))
      .orderBy(desc(messages.createdAt))
      .limit(limit)
      .offset(offset);
    
    return channelMessages.reverse(); // Return in chronological order
  }

  async pinMessage(messageId: string): Promise<void> {
    await db
      .update(messages)
      .set({ isPinned: true })
      .where(eq(messages.id, messageId));
  }

  async unpinMessage(messageId: string): Promise<void> {
    await db
      .update(messages)
      .set({ isPinned: false })
      .where(eq(messages.id, messageId));
  }

  async getThreadReplies(parentMessageId: string): Promise<Message[]> {
    const replies = await db
      .select()
      .from(messages)
      .where(eq(messages.parentMessageId, parentMessageId))
      .orderBy(asc(messages.createdAt));
    
    return replies;
  }

  async searchMessages(query: string, userId: string): Promise<Message[]> {
    // Get user's channels first
    const userChannelIds = await db
      .select({ channelId: channelMembers.channelId })
      .from(channelMembers)
      .where(eq(channelMembers.userId, userId));
    
    const channelIds = userChannelIds.map(c => c.channelId!);
    
    if (channelIds.length === 0) return [];
    
    const searchResults = await db
      .select()
      .from(messages)
      .where(
        and(
          inArray(messages.channelId, channelIds),
          like(messages.content, `%${query}%`)
        )
      )
      .orderBy(desc(messages.createdAt))
      .limit(50);
    
    return searchResults;
  }

  // Reaction operations
  async addReaction(messageId: string, userId: string, emoji: string): Promise<void> {
    // Check if reaction already exists (idempotent behavior)
    const existing = await db
      .select()
      .from(messageReactions)
      .where(and(
        eq(messageReactions.messageId, messageId),
        eq(messageReactions.userId, userId),
        eq(messageReactions.emoji, emoji)
      ));

    if (existing.length === 0) {
      await db.insert(messageReactions).values({
        messageId,
        userId,
        emoji,
      });

      // Create notification for reaction
      const message = await this.getMessageById(messageId);
      if (message && message.senderId !== userId) {
        // Only notify if someone else reacted to your message
        const reactingUser = await this.getUserById(userId);
        const reactorName = reactingUser?.firstName || 'Someone';
        
        await this.createNotification({
          userId: message.senderId,
          type: 'reaction' as const,
          title: 'New reaction',
          content: `${reactorName} reacted ${emoji} to your message`,
          priority: 'low' as const,
          isRead: false,
          channelId: message.channelId!,
          messageId: messageId,
          senderId: userId,
        });
      }
    }
  }

  async removeReaction(messageId: string, userId: string, emoji: string): Promise<void> {
    await db
      .delete(messageReactions)
      .where(and(
        eq(messageReactions.messageId, messageId),
        eq(messageReactions.userId, userId),
        eq(messageReactions.emoji, emoji)
      ));
  }

  async getMessageReactions(messageId: string): Promise<any[]> {
    const reactions = await db
      .select({
        emoji: messageReactions.emoji,
        userId: messageReactions.userId,
        createdAt: messageReactions.createdAt,
      })
      .from(messageReactions)
      .where(eq(messageReactions.messageId, messageId));
    
    return reactions;
  }

  // HRMS operations
  async createLeaveRequest(request: InsertLeaveRequest): Promise<LeaveRequest> {
    const [newRequest] = await db.insert(leaveRequests).values(request).returning();
    return newRequest;
  }

  async getLeaveRequests(employeeId?: string): Promise<LeaveRequest[]> {
    const query = db.select().from(leaveRequests);
    
    if (employeeId) {
      return await query.where(eq(leaveRequests.employeeId, employeeId)).orderBy(desc(leaveRequests.createdAt));
    }
    
    return await query.orderBy(desc(leaveRequests.createdAt));
  }

  async approveLeaveRequest(requestId: string, approverId: string): Promise<void> {
    await db
      .update(leaveRequests)
      .set({
        status: "approved",
        approvedBy: approverId,
        approvedAt: new Date(),
      })
      .where(eq(leaveRequests.id, requestId));
  }

  async rejectLeaveRequest(requestId: string, approverId: string): Promise<void> {
    await db
      .update(leaveRequests)
      .set({
        status: "rejected",
        approvedBy: approverId,
        approvedAt: new Date(),
      })
      .where(eq(leaveRequests.id, requestId));
  }

  // Announcement operations
  async createAnnouncement(announcement: InsertAnnouncement): Promise<Announcement> {
    const [newAnnouncement] = await db.insert(announcements).values(announcement).returning();
    
    // Create notifications for announcement
    await this.createAnnouncementNotifications(newAnnouncement);
    
    return newAnnouncement;
  }

  private async createAnnouncementNotifications(announcement: Announcement): Promise<void> {
    try {
      // Get all users who should receive this announcement
      const targetUsers = await db
        .select()
        .from(users)
        .where(
          and(
            eq(users.isActive, true),
            or(
              eq(announcement.targetRoles, null),
              sql`${announcement.targetRoles} ? ${users.role}`,
              sql`${announcement.targetDepartments} ? ${users.department}`
            )
          )
        );

      // Create notification for each target user
      const notificationPromises = targetUsers.map(user => 
        this.createNotification({
          userId: user.id,
          type: 'announcement' as const,
          title: 'New announcement',
          content: announcement.title,
          priority: announcement.isPinned ? 'high' as const : 'medium' as const,
          isRead: false,
          senderId: announcement.createdBy,
          metadata: {
            announcementId: announcement.id,
          },
        })
      );

      await Promise.all(notificationPromises);
    } catch (error) {
      console.error('Failed to create announcement notifications:', error);
    }
  }

  async getAnnouncements(userId: string): Promise<Announcement[]> {
    // Get user info to filter by role/department
    const user = await this.getUser(userId);
    if (!user) return [];
    
    const userAnnouncements = await db
      .select()
      .from(announcements)
      .where(
        or(
          eq(announcements.targetRoles, null),
          sql`${announcements.targetRoles} ? ${user.role}`,
          sql`${announcements.targetDepartments} ? ${user.department}`
        )
      )
      .orderBy(desc(announcements.isPinned), desc(announcements.createdAt));
    
    return userAnnouncements;
  }

  // User directory
  async searchUsers(query: string): Promise<User[]> {
    const searchResults = await db
      .select()
      .from(users)
      .where(
        and(
          eq(users.isActive, true),
          or(
            like(users.firstName, `%${query}%`),
            like(users.lastName, `%${query}%`),
            like(users.email, `%${query}%`),
            like(users.employeeId, `%${query}%`)
          )
        )
      )
      .orderBy(asc(users.firstName))
      .limit(20);
    
    return searchResults;
  }

  async getAllUsers(): Promise<User[]> {
    const allUsers = await db
      .select()
      .from(users)
      .where(eq(users.isActive, true))
      .orderBy(asc(users.firstName))
      .limit(50);
    
    return allUsers;
  }

  async updateUserPresence(userId: string, status: string): Promise<void> {
    await db
      .insert(userPresence)
      .values({
        userId,
        status: status as "online" | "offline" | "away" | "busy",
        lastSeen: new Date(),
      })
      .onConflictDoUpdate({
        target: userPresence.userId,
        set: {
          status: status as "online" | "offline" | "away" | "busy",
          lastSeen: new Date(),
        },
      });
  }

  // Notification operations
  async getNotificationPreferences(userId: string): Promise<NotificationPreferences | undefined> {
    const [preferences] = await db
      .select()
      .from(notificationPreferences)
      .where(eq(notificationPreferences.userId, userId))
      .limit(1);
    
    return preferences;
  }

  async upsertNotificationPreferences(preferences: InsertNotificationPreferences): Promise<NotificationPreferences> {
    const [result] = await db
      .insert(notificationPreferences)
      .values(preferences)
      .onConflictDoUpdate({
        target: notificationPreferences.userId,
        set: {
          emailNotifications: preferences.emailNotifications,
          pushNotifications: preferences.pushNotifications,
          desktopNotifications: preferences.desktopNotifications,
          soundNotifications: preferences.soundNotifications,
          directMessages: preferences.directMessages,
          channelMessages: preferences.channelMessages,
          mentions: preferences.mentions,
          reactions: preferences.reactions,
          announcements: preferences.announcements,
          focusMode: preferences.focusMode,
          focusStartTime: preferences.focusStartTime,
          focusEndTime: preferences.focusEndTime,
          priorityFilter: preferences.priorityFilter,
          updatedAt: new Date(),
        },
      })
      .returning();
    
    return result;
  }

  async createNotification(notification: InsertNotification): Promise<Notification> {
    const [newNotification] = await db
      .insert(notifications)
      .values(notification)
      .returning();
    
    return newNotification;
  }

  async getUserNotifications(userId: string, limit = 50, offset = 0): Promise<Notification[]> {
    return await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async markNotificationAsRead(notificationId: string, userId: string): Promise<void> {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(
        eq(notifications.id, notificationId),
        eq(notifications.userId, userId)
      ));
  }

  async markAllNotificationsAsRead(userId: string): Promise<void> {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(
        eq(notifications.userId, userId),
        eq(notifications.isRead, false)
      ));
  }

  async getUnreadNotificationCount(userId: string): Promise<number> {
    const [result] = await db
      .select({ count: sql<number>`count(*)` })
      .from(notifications)
      .where(and(
        eq(notifications.userId, userId),
        eq(notifications.isRead, false)
      ));
    
    return result.count;
  }

  async isInFocusMode(userId: string): Promise<boolean> {
    const preferences = await this.getNotificationPreferences(userId);
    if (!preferences?.focusMode) return false;

    // Check if current time is within focus mode hours
    if (preferences.focusStartTime && preferences.focusEndTime) {
      const now = new Date();
      const currentTime = now.toTimeString().slice(0, 5); // HH:MM format
      
      return currentTime >= preferences.focusStartTime && currentTime <= preferences.focusEndTime;
    }

    return preferences.focusMode;
  }
}

export const storage = new DatabaseStorage();
