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
  type User,
  type UpsertUser,
  type Channel,
  type Message,
  type LeaveRequest,
  type Announcement,
  type Attendance,
  type InsertMessage,
  type InsertChannel,
  type InsertLeaveRequest,
  type InsertAnnouncement,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, asc, or, like, inArray, sql } from "drizzle-orm";

export interface IStorage {
  // User operations (required for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  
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
    
    return newMessage;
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
    return newAnnouncement;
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
        status,
        lastSeen: new Date(),
      })
      .onConflictDoUpdate({
        target: userPresence.userId,
        set: {
          status,
          lastSeen: new Date(),
        },
      });
  }
}

export const storage = new DatabaseStorage();
