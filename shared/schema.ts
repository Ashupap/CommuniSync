import { sql, relations } from 'drizzle-orm';
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  text,
  boolean,
  integer,
  primaryKey,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table (required for Replit Auth)
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table (custom authentication)
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique().notNull(),
  passwordHash: varchar("password_hash").notNull(),
  firstName: varchar("first_name").notNull(),
  lastName: varchar("last_name").notNull(),
  profileImageUrl: varchar("profile_image_url"),
  role: varchar("role", { enum: ["admin", "manager", "user"] }).default("user"),
  department: varchar("department"),
  position: varchar("position"),
  employeeId: varchar("employee_id").unique(),
  joinDate: timestamp("join_date"),
  isActive: boolean("is_active").default(true),
  isEmailVerified: boolean("is_email_verified").default(false),
  resetPasswordToken: varchar("reset_password_token"),
  resetPasswordExpires: timestamp("reset_password_expires"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Channels/Groups
export const channels = pgTable("channels", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name").notNull(),
  description: text("description"),
  type: varchar("type", { enum: ["direct", "group", "announcement"] }).notNull(),
  isPrivate: boolean("is_private").default(false),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Channel Members
export const channelMembers = pgTable("channel_members", {
  channelId: varchar("channel_id").references(() => channels.id),
  userId: varchar("user_id").references(() => users.id),
  role: varchar("role", { enum: ["admin", "moderator", "member"] }).default("member"),
  joinedAt: timestamp("joined_at").defaultNow(),
}, (table) => ({
  pk: primaryKey({ columns: [table.channelId, table.userId] }),
}));

// Messages
export const messages = pgTable("messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  channelId: varchar("channel_id").references(() => channels.id),
  senderId: varchar("sender_id").references(() => users.id).notNull(),
  content: text("content"),
  messageType: varchar("message_type", { enum: ["text", "file", "announcement", "system"] }).default("text"),
  fileUrl: varchar("file_url"),
  fileName: varchar("file_name"),
  fileSize: integer("file_size"),
  parentMessageId: varchar("parent_message_id").references(() => messages.id),
  isPinned: boolean("is_pinned").default(false),
  isUrgent: boolean("is_urgent").default(false),
  editedAt: timestamp("edited_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Message Reactions
export const messageReactions = pgTable("message_reactions", {
  messageId: varchar("message_id").references(() => messages.id),
  userId: varchar("user_id").references(() => users.id),
  emoji: varchar("emoji", { length: 10 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  pk: primaryKey({ columns: [table.messageId, table.userId, table.emoji] }),
}));

// HRMS - Leave Requests
export const leaveRequests = pgTable("leave_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  employeeId: varchar("employee_id").references(() => users.id).notNull(),
  leaveType: varchar("leave_type", { enum: ["annual", "sick", "personal", "maternity", "paternity"] }).notNull(),
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  reason: text("reason"),
  status: varchar("status", { enum: ["pending", "approved", "rejected"] }).default("pending"),
  approvedBy: varchar("approved_by").references(() => users.id),
  approvedAt: timestamp("approved_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// HRMS - Attendance
export const attendance = pgTable("attendance", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  employeeId: varchar("employee_id").references(() => users.id).notNull(),
  date: timestamp("date").notNull(),
  checkIn: timestamp("check_in"),
  checkOut: timestamp("check_out"),
  status: varchar("status", { enum: ["present", "absent", "late", "half_day"] }).notNull(),
  workingHours: integer("working_hours"),
  createdAt: timestamp("created_at").defaultNow(),
});

// HRMS - Announcements
export const announcements = pgTable("announcements", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: varchar("title").notNull(),
  content: text("content").notNull(),
  authorId: varchar("author_id").references(() => users.id).notNull(),
  priority: varchar("priority", { enum: ["low", "medium", "high", "urgent"] }).default("medium"),
  isPinned: boolean("is_pinned").default(false),
  expiryDate: timestamp("expiry_date"),
  targetRoles: jsonb("target_roles"), // Array of roles
  targetDepartments: jsonb("target_departments"), // Array of departments
  attachmentUrl: varchar("attachment_url"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// User presence/status
export const userPresence = pgTable("user_presence", {
  userId: varchar("user_id").primaryKey().references(() => users.id),
  status: varchar("status", { enum: ["online", "offline", "away", "busy"] }).default("offline"),
  lastSeen: timestamp("last_seen").defaultNow(),
  customStatus: varchar("custom_status"),
});

// Notification preferences
export const notificationPreferences = pgTable("notification_preferences", {
  userId: varchar("user_id").primaryKey().references(() => users.id),
  emailNotifications: boolean("email_notifications").default(true),
  pushNotifications: boolean("push_notifications").default(true),
  desktopNotifications: boolean("desktop_notifications").default(true),
  soundNotifications: boolean("sound_notifications").default(true),
  directMessages: boolean("direct_messages").default(true),
  channelMessages: boolean("channel_messages").default(false),
  mentions: boolean("mentions").default(true),
  reactions: boolean("reactions").default(true),
  announcements: boolean("announcements").default(true),
  focusMode: boolean("focus_mode").default(false),
  focusStartTime: varchar("focus_start_time"), // HH:MM format
  focusEndTime: varchar("focus_end_time"), // HH:MM format
  priorityFilter: varchar("priority_filter", { enum: ["all", "high", "urgent"] }).default("all"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Notifications/alerts log
export const notifications = pgTable("notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  type: varchar("type", { enum: ["message", "mention", "reaction", "announcement", "system"] }).notNull(),
  title: varchar("title").notNull(),
  content: text("content"),
  priority: varchar("priority", { enum: ["low", "medium", "high", "urgent"] }).default("medium"),
  isRead: boolean("is_read").default(false),
  channelId: varchar("channel_id").references(() => channels.id),
  messageId: varchar("message_id").references(() => messages.id),
  senderId: varchar("sender_id").references(() => users.id),
  metadata: jsonb("metadata"), // Additional context data
  createdAt: timestamp("created_at").defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  sentMessages: many(messages),
  channelMemberships: many(channelMembers),
  leaveRequests: many(leaveRequests),
  attendanceRecords: many(attendance),
  announcements: many(announcements),
}));

export const channelsRelations = relations(channels, ({ one, many }) => ({
  creator: one(users, {
    fields: [channels.createdBy],
    references: [users.id],
  }),
  members: many(channelMembers),
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one, many }) => ({
  sender: one(users, {
    fields: [messages.senderId],
    references: [users.id],
  }),
  channel: one(channels, {
    fields: [messages.channelId],
    references: [channels.id],
  }),
  parentMessage: one(messages, {
    fields: [messages.parentMessageId],
    references: [messages.id],
  }),
  replies: many(messages),
  reactions: many(messageReactions),
}));

export const channelMembersRelations = relations(channelMembers, ({ one }) => ({
  channel: one(channels, {
    fields: [channelMembers.channelId],
    references: [channels.id],
  }),
  user: one(users, {
    fields: [channelMembers.userId],
    references: [users.id],
  }),
}));

export const leaveRequestsRelations = relations(leaveRequests, ({ one }) => ({
  employee: one(users, {
    fields: [leaveRequests.employeeId],
    references: [users.id],
  }),
  approver: one(users, {
    fields: [leaveRequests.approvedBy],
    references: [users.id],
  }),
}));

export const notificationPreferencesRelations = relations(notificationPreferences, ({ one }) => ({
  user: one(users, {
    fields: [notificationPreferences.userId],
    references: [users.id],
  }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, {
    fields: [notifications.userId],
    references: [users.id],
  }),
  channel: one(channels, {
    fields: [notifications.channelId],
    references: [channels.id],
  }),
  message: one(messages, {
    fields: [notifications.messageId],
    references: [messages.id],
  }),
  sender: one(users, {
    fields: [notifications.senderId],
    references: [users.id],
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Custom schemas for authentication
export const registerUserSchema = createInsertSchema(users)
  .omit({
    id: true,
    passwordHash: true, // We'll handle password separately
    createdAt: true,
    updatedAt: true,
    resetPasswordToken: true,
    resetPasswordExpires: true,
    isEmailVerified: true,
  })
  .extend({
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

export const loginUserSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export const insertChannelSchema = createInsertSchema(channels).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  createdAt: true,
});

export const insertLeaveRequestSchema = createInsertSchema(leaveRequests).omit({
  id: true,
  createdAt: true,
});

export const insertAnnouncementSchema = createInsertSchema(announcements).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertNotificationPreferencesSchema = createInsertSchema(notificationPreferences).omit({
  createdAt: true,
  updatedAt: true,
});

export const insertNotificationSchema = createInsertSchema(notifications).omit({
  id: true,
  createdAt: true,
});

// Types
export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;
// SECURITY: Safe user type without sensitive data for sessions and frontend
export type SafeUser = Omit<User, 'passwordHash' | 'resetPasswordToken' | 'resetPasswordExpires'>;
export type Channel = typeof channels.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type LeaveRequest = typeof leaveRequests.$inferSelect;
export type Announcement = typeof announcements.$inferSelect;
export type Attendance = typeof attendance.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type InsertChannel = z.infer<typeof insertChannelSchema>;
export type InsertLeaveRequest = z.infer<typeof insertLeaveRequestSchema>;
export type InsertAnnouncement = z.infer<typeof insertAnnouncementSchema>;
export type NotificationPreferences = typeof notificationPreferences.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
export type InsertNotificationPreferences = z.infer<typeof insertNotificationPreferencesSchema>;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;

// Authentication types
export type RegisterUser = z.infer<typeof registerUserSchema>;
export type LoginUser = z.infer<typeof loginUserSchema>;
