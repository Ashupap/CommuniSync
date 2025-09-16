import { relations } from "drizzle-orm/relations";
import { users, attendance, channels, leaveRequests, messages, userPresence, announcements, messageReactions, channelMembers } from "./schema";

export const attendanceRelations = relations(attendance, ({one}) => ({
	user: one(users, {
		fields: [attendance.employeeId],
		references: [users.id]
	}),
}));

export const usersRelations = relations(users, ({many}) => ({
	attendances: many(attendance),
	channels: many(channels),
	leaveRequests_employeeId: many(leaveRequests, {
		relationName: "leaveRequests_employeeId_users_id"
	}),
	leaveRequests_approvedBy: many(leaveRequests, {
		relationName: "leaveRequests_approvedBy_users_id"
	}),
	messages: many(messages),
	userPresences: many(userPresence),
	announcements: many(announcements),
	messageReactions: many(messageReactions),
	channelMembers: many(channelMembers),
}));

export const channelsRelations = relations(channels, ({one, many}) => ({
	user: one(users, {
		fields: [channels.createdBy],
		references: [users.id]
	}),
	messages: many(messages),
	channelMembers: many(channelMembers),
}));

export const leaveRequestsRelations = relations(leaveRequests, ({one}) => ({
	user_employeeId: one(users, {
		fields: [leaveRequests.employeeId],
		references: [users.id],
		relationName: "leaveRequests_employeeId_users_id"
	}),
	user_approvedBy: one(users, {
		fields: [leaveRequests.approvedBy],
		references: [users.id],
		relationName: "leaveRequests_approvedBy_users_id"
	}),
}));

export const messagesRelations = relations(messages, ({one, many}) => ({
	channel: one(channels, {
		fields: [messages.channelId],
		references: [channels.id]
	}),
	user: one(users, {
		fields: [messages.senderId],
		references: [users.id]
	}),
	message: one(messages, {
		fields: [messages.parentMessageId],
		references: [messages.id],
		relationName: "messages_parentMessageId_messages_id"
	}),
	messages: many(messages, {
		relationName: "messages_parentMessageId_messages_id"
	}),
	messageReactions: many(messageReactions),
}));

export const userPresenceRelations = relations(userPresence, ({one}) => ({
	user: one(users, {
		fields: [userPresence.userId],
		references: [users.id]
	}),
}));

export const announcementsRelations = relations(announcements, ({one}) => ({
	user: one(users, {
		fields: [announcements.authorId],
		references: [users.id]
	}),
}));

export const messageReactionsRelations = relations(messageReactions, ({one}) => ({
	message: one(messages, {
		fields: [messageReactions.messageId],
		references: [messages.id]
	}),
	user: one(users, {
		fields: [messageReactions.userId],
		references: [users.id]
	}),
}));

export const channelMembersRelations = relations(channelMembers, ({one}) => ({
	channel: one(channels, {
		fields: [channelMembers.channelId],
		references: [channels.id]
	}),
	user: one(users, {
		fields: [channelMembers.userId],
		references: [users.id]
	}),
}));