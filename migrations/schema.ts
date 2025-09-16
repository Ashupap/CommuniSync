import { pgTable, foreignKey, varchar, timestamp, integer, text, boolean, index, jsonb, unique, primaryKey } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"



export const attendance = pgTable("attendance", {
	id: varchar().default(gen_random_uuid()).primaryKey().notNull(),
	employeeId: varchar("employee_id").notNull(),
	date: timestamp({ mode: 'string' }).notNull(),
	checkIn: timestamp("check_in", { mode: 'string' }),
	checkOut: timestamp("check_out", { mode: 'string' }),
	status: varchar().notNull(),
	workingHours: integer("working_hours"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	foreignKey({
			columns: [table.employeeId],
			foreignColumns: [users.id],
			name: "attendance_employee_id_users_id_fk"
		}),
]);

export const channels = pgTable("channels", {
	id: varchar().default(gen_random_uuid()).primaryKey().notNull(),
	name: varchar().notNull(),
	description: text(),
	type: varchar().notNull(),
	isPrivate: boolean("is_private").default(false),
	createdBy: varchar("created_by"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "channels_created_by_users_id_fk"
		}),
]);

export const leaveRequests = pgTable("leave_requests", {
	id: varchar().default(gen_random_uuid()).primaryKey().notNull(),
	employeeId: varchar("employee_id").notNull(),
	leaveType: varchar("leave_type").notNull(),
	startDate: timestamp("start_date", { mode: 'string' }).notNull(),
	endDate: timestamp("end_date", { mode: 'string' }).notNull(),
	reason: text(),
	status: varchar().default('pending'),
	approvedBy: varchar("approved_by"),
	approvedAt: timestamp("approved_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	foreignKey({
			columns: [table.employeeId],
			foreignColumns: [users.id],
			name: "leave_requests_employee_id_users_id_fk"
		}),
	foreignKey({
			columns: [table.approvedBy],
			foreignColumns: [users.id],
			name: "leave_requests_approved_by_users_id_fk"
		}),
]);

export const messages = pgTable("messages", {
	id: varchar().default(gen_random_uuid()).primaryKey().notNull(),
	channelId: varchar("channel_id"),
	senderId: varchar("sender_id").notNull(),
	content: text(),
	messageType: varchar("message_type").default('text'),
	fileUrl: varchar("file_url"),
	fileName: varchar("file_name"),
	fileSize: integer("file_size"),
	parentMessageId: varchar("parent_message_id"),
	isPinned: boolean("is_pinned").default(false),
	isUrgent: boolean("is_urgent").default(false),
	editedAt: timestamp("edited_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	foreignKey({
			columns: [table.channelId],
			foreignColumns: [channels.id],
			name: "messages_channel_id_channels_id_fk"
		}),
	foreignKey({
			columns: [table.senderId],
			foreignColumns: [users.id],
			name: "messages_sender_id_users_id_fk"
		}),
	foreignKey({
			columns: [table.parentMessageId],
			foreignColumns: [table.id],
			name: "messages_parent_message_id_messages_id_fk"
		}),
]);

export const userPresence = pgTable("user_presence", {
	userId: varchar("user_id").primaryKey().notNull(),
	status: varchar().default('offline'),
	lastSeen: timestamp("last_seen", { mode: 'string' }).defaultNow(),
	customStatus: varchar("custom_status"),
}, (table) => [
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "user_presence_user_id_users_id_fk"
		}),
]);

export const sessions = pgTable("sessions", {
	sid: varchar().primaryKey().notNull(),
	sess: jsonb().notNull(),
	expire: timestamp({ mode: 'string' }).notNull(),
}, (table) => [
	index("IDX_session_expire").using("btree", table.expire.asc().nullsLast().op("timestamp_ops")),
]);

export const users = pgTable("users", {
	id: varchar().default(gen_random_uuid()).primaryKey().notNull(),
	email: varchar(),
	firstName: varchar("first_name"),
	lastName: varchar("last_name"),
	profileImageUrl: varchar("profile_image_url"),
	role: varchar().default('user'),
	department: varchar(),
	position: varchar(),
	employeeId: varchar("employee_id"),
	joinDate: timestamp("join_date", { mode: 'string' }),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	unique("users_email_unique").on(table.email),
	unique("users_employee_id_unique").on(table.employeeId),
]);

export const announcements = pgTable("announcements", {
	id: varchar().default(gen_random_uuid()).primaryKey().notNull(),
	title: varchar().notNull(),
	content: text().notNull(),
	authorId: varchar("author_id").notNull(),
	priority: varchar().default('medium'),
	isPinned: boolean("is_pinned").default(false),
	expiryDate: timestamp("expiry_date", { mode: 'string' }),
	targetRoles: jsonb("target_roles"),
	targetDepartments: jsonb("target_departments"),
	attachmentUrl: varchar("attachment_url"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	foreignKey({
			columns: [table.authorId],
			foreignColumns: [users.id],
			name: "announcements_author_id_users_id_fk"
		}),
]);

export const notificationPreferences = pgTable("notification_preferences", {
	userId: varchar("user_id").primaryKey().notNull(),
	emailNotifications: boolean("email_notifications").default(true),
	pushNotifications: boolean("push_notifications").default(true),
	desktopNotifications: boolean("desktop_notifications").default(true),
	soundNotifications: boolean("sound_notifications").default(true),
	directMessages: boolean("direct_messages").default(true),
	channelMessages: boolean("channel_messages").default(false),
	mentions: boolean().default(true),
	reactions: boolean().default(true),
	announcements: boolean().default(true),
	focusMode: boolean("focus_mode").default(false),
	focusStartTime: varchar("focus_start_time"),
	focusEndTime: varchar("focus_end_time"),
	priorityFilter: varchar("priority_filter").default('all'),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
});

export const notifications = pgTable("notifications", {
	id: varchar().default(gen_random_uuid()).primaryKey().notNull(),
	userId: varchar("user_id").notNull(),
	type: varchar().notNull(),
	title: varchar().notNull(),
	content: text(),
	priority: varchar().default('medium'),
	isRead: boolean("is_read").default(false),
	channelId: varchar("channel_id"),
	messageId: varchar("message_id"),
	senderId: varchar("sender_id"),
	metadata: jsonb(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
});

export const messageReactions = pgTable("message_reactions", {
	messageId: varchar("message_id").notNull(),
	userId: varchar("user_id").notNull(),
	emoji: varchar({ length: 10 }).notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	foreignKey({
			columns: [table.messageId],
			foreignColumns: [messages.id],
			name: "message_reactions_message_id_messages_id_fk"
		}),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "message_reactions_user_id_users_id_fk"
		}),
	primaryKey({ columns: [table.messageId, table.userId, table.emoji], name: "message_reactions_message_id_user_id_emoji_pk"}),
]);

export const channelMembers = pgTable("channel_members", {
	channelId: varchar("channel_id").notNull(),
	userId: varchar("user_id").notNull(),
	role: varchar().default('member'),
	joinedAt: timestamp("joined_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	foreignKey({
			columns: [table.channelId],
			foreignColumns: [channels.id],
			name: "channel_members_channel_id_channels_id_fk"
		}),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "channel_members_user_id_users_id_fk"
		}),
	primaryKey({ columns: [table.channelId, table.userId], name: "channel_members_channel_id_user_id_pk"}),
]);
