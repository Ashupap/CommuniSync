import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { setupCustomAuth, isAuthenticated, registerUser, loginUser, type AuthenticatedUser } from "./customAuth";
import { registerUserSchema, loginUserSchema } from "@shared/schema";
import { ObjectStorageService, ObjectNotFoundError } from "./objectStorage";
import { ObjectPermission } from "./objectAcl";
import { insertMessageSchema, insertChannelSchema, insertLeaveRequestSchema, insertAnnouncementSchema, insertNotificationSchema, insertNotificationPreferencesSchema } from "@shared/schema";
import { parse as parseCookie } from "cookie";
import connectPg from "connect-pg-simple";
import session from "express-session";

interface WebSocketClient extends WebSocket {
  userId?: string;
  channelIds?: string[];
}

// Helper function to authenticate WebSocket connections using session store
async function authenticateWebSocketConnection(req: any): Promise<string | null> {
  try {
    const cookies = req.headers.cookie;
    if (!cookies) {
      return null;
    }

    const parsedCookies = parseCookie(cookies);
    const sessionId = parsedCookies['connect.sid'];
    if (!sessionId) {
      return null;
    }

    // Decode the session ID (express-session uses signed cookies)
    const sessionSecret = process.env.SESSION_SECRET!;
    const sessionStore = new (connectPg(session))({
      conString: process.env.DATABASE_URL,
      createTableIfMissing: false,
      tableName: "sessions",
    });

    return new Promise((resolve) => {
      // Parse the session ID to remove the signature
      let sid = sessionId;
      if (sid.startsWith('s:')) {
        sid = sid.slice(2);
        const dotIndex = sid.lastIndexOf('.');
        if (dotIndex !== -1) {
          sid = sid.slice(0, dotIndex);
        }
      }

      sessionStore.get(sid, (err: any, session: any) => {
        if (err || !session || !session.userId) {
          resolve(null);
          return;
        }

        resolve(session.userId);
      });
    });
  } catch (error) {
    console.error('WebSocket authentication error:', error);
    return null;
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupCustomAuth(app);

  const httpServer = createServer(app);
  
  // WebSocket server for real-time messaging
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  
  const clients = new Map<string, WebSocketClient>();

  wss.on('connection', async (ws: WebSocketClient, req) => {
    console.log('WebSocket connection established');

    // SECURITY: Validate Origin header to prevent Cross-Site WebSocket Hijacking (CSWSH)
    const origin = req.headers.origin;
    const allowedOrigins = [
      'http://localhost:5000',
      'http://127.0.0.1:5000',
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      process.env.REPL_SLUG ? `https://${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co` : null,
    ].filter(Boolean);

    if (origin && !allowedOrigins.includes(origin)) {
      console.log('WebSocket connection rejected: Invalid origin', origin);
      ws.close(1008, 'Origin not allowed');
      return;
    }

    // SECURITY FIX: Authenticate using session instead of trusting client data
    const userId = await authenticateWebSocketConnection(req);
    if (!userId) {
      console.log('WebSocket authentication failed');
      ws.close(1008, 'Authentication required');
      return;
    }

    // Set authenticated user ID
    ws.userId = userId;
    clients.set(userId, ws);

    // Get user's channels and subscribe to them (server-side verification)
    const userChannels = await storage.getUserChannels(userId);
    ws.channelIds = userChannels.map(c => c.id);

    // Update user presence
    await storage.updateUserPresence(userId, 'online');

    // Send authentication success
    ws.send(JSON.stringify({ 
      type: 'authenticated', 
      userId: userId 
    }));

    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString());
        
        switch (message.type) {

          case 'send_message':
            if (!ws.userId) {
              ws.send(JSON.stringify({ type: 'error', message: 'Not authenticated' }));
              return;
            }
            
            const channelId = message.data.channelId;
            
            // Security Check: Verify user is a member of the channel
            const isMember = await storage.isUserChannelMember(channelId, ws.userId);
            if (!isMember) {
              ws.send(JSON.stringify({ type: 'error', message: 'Access denied: Not a member of this channel' }));
              return;
            }
            
            const newMessage = await storage.createMessage({
              ...message.data,
              senderId: ws.userId,
            });
            
            // Broadcast to channel members
            broadcastToChannel(channelId, {
              type: 'new_message',
              data: newMessage,
            });
            break;

          case 'join_channel':
            if (!ws.userId) {
              ws.send(JSON.stringify({ type: 'error', message: 'Not authenticated' }));
              return;
            }
            
            const joinChannelId = message.data.channelId;
            
            // Security Check: Verify user is a member of the channel before joining
            const isChannelMember = await storage.isUserChannelMember(joinChannelId, ws.userId);
            if (!isChannelMember) {
              ws.send(JSON.stringify({ type: 'error', message: 'Access denied: Not a member of this channel' }));
              return;
            }
            
            if (!ws.channelIds) ws.channelIds = [];
            
            if (!ws.channelIds.includes(joinChannelId)) {
              ws.channelIds.push(joinChannelId);
            }
            
            ws.send(JSON.stringify({ type: 'channel_joined', channelId: joinChannelId }));
            break;
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
      }
    });

    ws.on('close', async () => {
      if (ws.userId) {
        clients.delete(ws.userId);
        await storage.updateUserPresence(ws.userId, 'offline');
      }
    });
  });

  function broadcastToChannel(channelId: string, message: any) {
    clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN && 
          client.channelIds?.includes(channelId)) {
        client.send(JSON.stringify(message));
      }
    });
  }

  // Authentication routes
  app.post('/api/register', async (req, res) => {
    try {
      const userData = registerUserSchema.parse(req.body);
      const result = await registerUser(userData);
      
      if (result.success && result.user) {
        // SECURITY: Regenerate session on successful registration to prevent session fixation
        req.session.regenerate((err) => {
          if (err) {
            console.error('Session regeneration error:', err);
            return res.status(500).json({ success: false, error: 'Registration failed' });
          }
          
          // Set up new session
          req.session.userId = result.user.id;
          req.session.user = result.user;
          res.json({ success: true, user: result.user });
        });
      } else {
        res.status(400).json({ success: false, error: result.error });
      }
    } catch (error) {
      console.error('Registration error:', error);
      res.status(400).json({ success: false, error: 'Invalid registration data' });
    }
  });

  app.post('/api/login', async (req, res) => {
    try {
      const credentials = loginUserSchema.parse(req.body);
      const result = await loginUser(credentials);
      
      if (result.success && result.user) {
        // SECURITY: Regenerate session on successful login to prevent session fixation attacks
        req.session.regenerate((err) => {
          if (err) {
            console.error('Session regeneration error:', err);
            return res.status(500).json({ success: false, error: 'Login failed' });
          }
          
          // Set up new session
          req.session.userId = result.user.id;
          req.session.user = result.user;
          res.json({ success: true, user: result.user });
        });
      } else {
        res.status(401).json({ success: false, error: result.error });
      }
    } catch (error) {
      console.error('Login error:', error);
      res.status(400).json({ success: false, error: 'Invalid login data' });
    }
  });

  app.post('/api/logout', (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        console.error('Logout error:', err);
        return res.status(500).json({ success: false, error: 'Failed to logout' });
      }
      res.json({ success: true });
    });
  });

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Channel routes
  app.get('/api/channels', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const channels = await storage.getUserChannels(userId);
      res.json(channels);
    } catch (error) {
      console.error('Error fetching channels:', error);
      res.status(500).json({ message: 'Failed to fetch channels' });
    }
  });

  app.post('/api/channels', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const { targetUserId, ...restData } = req.body;
      
      // For direct messages, check if one already exists
      if (restData.type === 'direct' && targetUserId) {
        const existingDM = await storage.findDirectMessageChannel(userId, targetUserId);
        if (existingDM) {
          // Return existing DM instead of creating duplicate
          return res.json(existingDM);
        }
      }
      
      const channelData = insertChannelSchema.parse({
        ...restData,
        createdBy: userId,
      });
      
      const channel = await storage.createChannel(channelData);
      
      // For direct messages, add the target user as a member
      if (channelData.type === 'direct' && targetUserId) {
        await storage.addChannelMember(channel.id, targetUserId, 'member');
      }
      
      res.json(channel);
    } catch (error) {
      console.error('Error creating channel:', error);
      res.status(500).json({ message: 'Failed to create channel' });
    }
  });

  // Message routes
  app.get('/api/channels/:channelId/messages', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const { channelId } = req.params;
      const { limit = 50, offset = 0 } = req.query;
      
      // Security check: Verify user is a member of the channel
      const isMember = await storage.isUserChannelMember(channelId, userId);
      if (!isMember) {
        return res.status(403).json({ message: 'Access denied: Not a member of this channel' });
      }
      
      const messages = await storage.getChannelMessages(channelId, parseInt(limit), parseInt(offset));
      res.json(messages);
    } catch (error) {
      console.error('Error fetching messages:', error);
      res.status(500).json({ message: 'Failed to fetch messages' });
    }
  });

  app.post('/api/sync/messages', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const { channelTimestamps } = req.body; // e.g., { "channel-id-1": "timestamp1", "channel-id-2": "timestamp2" }

      if (!channelTimestamps || typeof channelTimestamps !== 'object') {
        return res.status(400).json({ message: 'Invalid request body' });
      }

      const channelIds = Object.keys(channelTimestamps);

      // Security check: Verify user is a member of all requested channels
      // This new storage method will need to be implemented
      const isMemberOfAll = await storage.isUserMemberOfAllChannels(channelIds, userId);
      if (!isMemberOfAll) {
        return res.status(403).json({ message: 'Access denied: You are not a member of one or more requested channels.' });
      }

      // This new storage method will need to be implemented
      const messages = await storage.getMessagesSince(channelTimestamps);
      res.json(messages);

    } catch (error) {
      console.error('Error syncing messages:', error);
      res.status(500).json({ message: 'Failed to sync messages' });
    }
  });

  app.post('/api/messages', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const messageData = insertMessageSchema.parse({
        ...req.body,
        senderId: userId,
      });
      
      // Security check: Verify user is a member of the channel
      const isMember = await storage.isUserChannelMember(messageData.channelId!, userId);
      if (!isMember) {
        return res.status(403).json({ message: 'Access denied: Not a member of this channel' });
      }
      
      const message = await storage.createMessage(messageData);
      
      // Broadcast via WebSocket
      broadcastToChannel(message.channelId!, {
        type: 'new_message',
        data: message,
      });
      
      res.json(message);
    } catch (error) {
      console.error('Error creating message:', error);
      res.status(500).json({ message: 'Failed to create message' });
    }
  });

  app.put('/api/messages/:messageId/pin', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const { messageId } = req.params;
      
      // Get message to check channel membership
      const message = await storage.getMessageById(messageId);
      if (!message) {
        return res.status(404).json({ message: 'Message not found' });
      }
      
      // Security check: Verify user is a member of the channel
      const isMember = await storage.isUserChannelMember(message.channelId!, userId);
      if (!isMember) {
        return res.status(403).json({ message: 'Access denied: Not a member of this channel' });
      }
      
      await storage.pinMessage(messageId);
      res.json({ success: true });
    } catch (error) {
      console.error('Error pinning message:', error);
      res.status(500).json({ message: 'Failed to pin message' });
    }
  });

  app.delete('/api/messages/:messageId/pin', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const { messageId } = req.params;
      
      // Get message to check channel membership
      const message = await storage.getMessageById(messageId);
      if (!message) {
        return res.status(404).json({ message: 'Message not found' });
      }
      
      // Security check: Verify user is a member of the channel
      const isMember = await storage.isUserChannelMember(message.channelId!, userId);
      if (!isMember) {
        return res.status(403).json({ message: 'Access denied: Not a member of this channel' });
      }
      
      await storage.unpinMessage(messageId);
      res.json({ success: true });
    } catch (error) {
      console.error('Error unpinning message:', error);
      res.status(500).json({ message: 'Failed to unpin message' });
    }
  });

  // Thread/Reply routes
  app.get('/api/messages/:messageId/replies', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const { messageId } = req.params;
      
      // Get parent message to check channel membership
      const parentMessage = await storage.getMessageById(messageId);
      if (!parentMessage) {
        return res.status(404).json({ message: 'Parent message not found' });
      }
      
      // Security check: Verify user is a member of the channel
      const isMember = await storage.isUserChannelMember(parentMessage.channelId!, userId);
      if (!isMember) {
        return res.status(403).json({ message: 'Access denied: Not a member of this channel' });
      }
      
      const replies = await storage.getThreadReplies(messageId);
      res.json(replies);
    } catch (error) {
      console.error('Error fetching thread replies:', error);
      res.status(500).json({ message: 'Failed to fetch thread replies' });
    }
  });

  // Reaction routes
  app.post('/api/messages/:messageId/reactions', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const { messageId } = req.params;
      const { emoji } = req.body;
      
      if (!emoji) {
        return res.status(400).json({ message: 'Emoji is required' });
      }
      
      // Get message to check channel membership
      const message = await storage.getMessageById(messageId);
      if (!message) {
        return res.status(404).json({ message: 'Message not found' });
      }
      
      // Security check: Verify user is a member of the channel
      const isMember = await storage.isUserChannelMember(message.channelId!, userId);
      if (!isMember) {
        return res.status(403).json({ message: 'Access denied: Not a member of this channel' });
      }
      
      await storage.addReaction(messageId, userId, emoji);
      
      // Broadcast reaction update via WebSocket
      broadcastToChannel(message.channelId!, {
        type: 'reaction_added',
        data: { messageId, userId, emoji },
      });
      
      res.json({ success: true });
    } catch (error) {
      console.error('Error adding reaction:', error);
      res.status(500).json({ message: 'Failed to add reaction' });
    }
  });

  app.delete('/api/messages/:messageId/reactions/:emoji', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const { messageId, emoji } = req.params;
      
      // Get message to check channel membership
      const message = await storage.getMessageById(messageId);
      if (!message) {
        return res.status(404).json({ message: 'Message not found' });
      }
      
      // Security check: Verify user is a member of the channel
      const isMember = await storage.isUserChannelMember(message.channelId!, userId);
      if (!isMember) {
        return res.status(403).json({ message: 'Access denied: Not a member of this channel' });
      }
      
      await storage.removeReaction(messageId, userId, emoji);
      
      // Broadcast reaction update via WebSocket
      broadcastToChannel(message.channelId!, {
        type: 'reaction_removed',
        data: { messageId, userId, emoji },
      });
      
      res.json({ success: true });
    } catch (error) {
      console.error('Error removing reaction:', error);
      res.status(500).json({ message: 'Failed to remove reaction' });
    }
  });

  app.get('/api/messages/:messageId/reactions', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const { messageId } = req.params;
      
      // Get message to check channel membership
      const message = await storage.getMessageById(messageId);
      if (!message) {
        return res.status(404).json({ message: 'Message not found' });
      }
      
      // Security check: Verify user is a member of the channel
      const isMember = await storage.isUserChannelMember(message.channelId!, userId);
      if (!isMember) {
        return res.status(403).json({ message: 'Access denied: Not a member of this channel' });
      }
      
      const reactions = await storage.getMessageReactions(messageId);
      res.json(reactions);
    } catch (error) {
      console.error('Error fetching reactions:', error);
      res.status(500).json({ message: 'Failed to fetch reactions' });
    }
  });

  app.get('/api/search/messages', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const { q: query } = req.query;
      
      if (!query) {
        return res.json([]);
      }
      
      const messages = await storage.searchMessages(query, userId);
      res.json(messages);
    } catch (error) {
      console.error('Error searching messages:', error);
      res.status(500).json({ message: 'Failed to search messages' });
    }
  });

  // HRMS routes
  app.get('/api/leave-requests', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const { employee_id } = req.query;
      
      // Users can only see their own requests unless they're admin/manager
      const user = await storage.getUser(userId);
      const employeeId = (user?.role === 'admin' || user?.role === 'manager') 
        ? employee_id 
        : userId;
      
      const requests = await storage.getLeaveRequests(employeeId);
      res.json(requests);
    } catch (error) {
      console.error('Error fetching leave requests:', error);
      res.status(500).json({ message: 'Failed to fetch leave requests' });
    }
  });

  app.post('/api/leave-requests', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const requestData = insertLeaveRequestSchema.parse({
        ...req.body,
        employeeId: userId,
      });
      
      const request = await storage.createLeaveRequest(requestData);
      res.json(request);
    } catch (error) {
      console.error('Error creating leave request:', error);
      res.status(500).json({ message: 'Failed to create leave request' });
    }
  });

  app.put('/api/leave-requests/:requestId/approve', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const { requestId } = req.params;
      
      // Check if user has permission to approve
      const user = await storage.getUser(userId);
      if (user?.role !== 'admin' && user?.role !== 'manager') {
        return res.status(403).json({ message: 'Insufficient permissions' });
      }
      
      await storage.approveLeaveRequest(requestId, userId);
      res.json({ success: true });
    } catch (error) {
      console.error('Error approving leave request:', error);
      res.status(500).json({ message: 'Failed to approve leave request' });
    }
  });

  app.put('/api/leave-requests/:requestId/reject', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const { requestId } = req.params;
      
      // Check if user has permission to reject
      const user = await storage.getUser(userId);
      if (user?.role !== 'admin' && user?.role !== 'manager') {
        return res.status(403).json({ message: 'Insufficient permissions' });
      }
      
      await storage.rejectLeaveRequest(requestId, userId);
      res.json({ success: true });
    } catch (error) {
      console.error('Error rejecting leave request:', error);
      res.status(500).json({ message: 'Failed to reject leave request' });
    }
  });

  // Announcement routes
  app.get('/api/announcements', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const announcements = await storage.getAnnouncements(userId);
      res.json(announcements);
    } catch (error) {
      console.error('Error fetching announcements:', error);
      res.status(500).json({ message: 'Failed to fetch announcements' });
    }
  });

  app.post('/api/announcements', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      
      // Check if user has permission to create announcements
      const user = await storage.getUser(userId);
      if (user?.role !== 'admin' && user?.role !== 'manager') {
        return res.status(403).json({ message: 'Insufficient permissions' });
      }
      
      const announcementData = insertAnnouncementSchema.parse({
        ...req.body,
        authorId: userId,
      });
      
      const announcement = await storage.createAnnouncement(announcementData);
      res.json(announcement);
    } catch (error) {
      console.error('Error creating announcement:', error);
      res.status(500).json({ message: 'Failed to create announcement' });
    }
  });

  // User directory routes
  app.get('/api/users', isAuthenticated, async (req: any, res) => {
    try {
      const users = await storage.getAllUsers();
      res.json(users);
    } catch (error) {
      console.error('Error fetching users:', error);
      res.status(500).json({ message: 'Failed to fetch users' });
    }
  });

  app.get('/api/users/search', isAuthenticated, async (req: any, res) => {
    try {
      const { q: query } = req.query;
      
      if (!query) {
        return res.json([]);
      }
      
      const users = await storage.searchUsers(query);
      res.json(users);
    } catch (error) {
      console.error('Error searching users:', error);
      res.status(500).json({ message: 'Failed to search users' });
    }
  });

  // Object storage routes for file uploads
  app.get("/objects/:objectPath(*)", isAuthenticated, async (req, res) => {
    const userId = req.user?.claims?.sub;
    const objectStorageService = new ObjectStorageService();
    try {
      const objectFile = await objectStorageService.getObjectEntityFile(
        req.path,
      );
      const canAccess = await objectStorageService.canAccessObjectEntity({
        objectFile,
        userId: userId,
        requestedPermission: ObjectPermission.READ,
      });
      if (!canAccess) {
        return res.sendStatus(401);
      }
      objectStorageService.downloadObject(objectFile, res);
    } catch (error) {
      console.error("Error checking object access:", error);
      if (error instanceof ObjectNotFoundError) {
        return res.sendStatus(404);
      }
      return res.sendStatus(500);
    }
  });

  app.post("/api/objects/upload", isAuthenticated, async (req, res) => {
    const objectStorageService = new ObjectStorageService();
    const uploadURL = await objectStorageService.getObjectEntityUploadURL();
    res.json({ uploadURL });
  });

  app.put("/api/files", isAuthenticated, async (req, res) => {
    if (!req.body.fileURL) {
      return res.status(400).json({ error: "fileURL is required" });
    }

    const userId = req.user?.claims?.sub;
    const { channelId } = req.body;

    try {
      const objectStorageService = new ObjectStorageService();
      
      // For channel files, store channel context in metadata and set public visibility
      // Access control will be handled by channel membership checks
      const aclPolicy = channelId ? 
        {
          owner: userId,
          visibility: "public" as const, // Public visibility for channel files
          // Store channel ID in metadata for access control
          metadata: { channelId }
        } : 
        {
          owner: userId,
          visibility: "private" as const, // Private for direct/personal files
        };

      const objectPath = await objectStorageService.trySetObjectEntityAclPolicy(
        req.body.fileURL,
        aclPolicy,
      );

      res.status(200).json({
        objectPath: objectPath,
      });
    } catch (error) {
      console.error("Error setting file:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Notification routes
  app.post('/api/notifications', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      
      // SECURITY: Validate request body using Zod schema
      const validatedData = insertNotificationSchema.parse(req.body);
      
      // SECURITY: Ensure user can only create notifications for themselves
      if (validatedData.userId !== userId) {
        return res.status(403).json({ message: 'Access denied: Cannot create notifications for other users' });
      }
      
      const notification = await storage.createNotification(validatedData);
      
      // Broadcast notification via WebSocket for real-time delivery
      const targetClient = clients.get(validatedData.userId);
      if (targetClient && targetClient.readyState === WebSocket.OPEN) {
        targetClient.send(JSON.stringify({
          type: 'new_notification',
          data: notification,
        }));
      }
      
      res.json(notification);
    } catch (error) {
      console.error('Error creating notification:', error);
      res.status(500).json({ message: 'Failed to create notification' });
    }
  });

  app.get('/api/notifications/preferences', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const preferences = await storage.getNotificationPreferences(userId);
      
      if (!preferences) {
        // Return default preferences if none exist
        return res.json({
          userId,
          emailNotifications: true,
          pushNotifications: true,
          desktopNotifications: true,
          soundNotifications: true,
          directMessages: true,
          channelMessages: false,
          mentions: true,
          reactions: true,
          announcements: true,
          focusMode: false,
          focusStartTime: null,
          focusEndTime: null,
          priorityFilter: 'all',
        });
      }
      
      res.json(preferences);
    } catch (error) {
      console.error('Error fetching notification preferences:', error);
      res.status(500).json({ message: 'Failed to fetch notification preferences' });
    }
  });

  app.put('/api/notifications/preferences', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      
      // SECURITY FIX: Validate request body and ignore any userId from request
      const validatedData = insertNotificationPreferencesSchema.parse({
        userId, // Always use authenticated user's ID
        ...req.body,
        userId, // Override any userId from request body
      });
      
      const preferences = await storage.upsertNotificationPreferences(validatedData);
      
      res.json(preferences);
    } catch (error) {
      console.error('Error updating notification preferences:', error);
      res.status(500).json({ message: 'Failed to update notification preferences' });
    }
  });

  app.get('/api/notifications', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const { limit = 50, offset = 0 } = req.query;
      
      const notifications = await storage.getUserNotifications(
        userId,
        parseInt(limit),
        parseInt(offset)
      );
      
      res.json(notifications);
    } catch (error) {
      console.error('Error fetching notifications:', error);
      res.status(500).json({ message: 'Failed to fetch notifications' });
    }
  });

  app.get('/api/notifications/unread-count', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const count = await storage.getUnreadNotificationCount(userId);
      
      res.json({ count });
    } catch (error) {
      console.error('Error fetching unread count:', error);
      res.status(500).json({ message: 'Failed to fetch unread count' });
    }
  });

  app.post('/api/notifications/:notificationId/read', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const { notificationId } = req.params;
      
      await storage.markNotificationAsRead(notificationId, userId);
      
      res.json({ success: true });
    } catch (error) {
      console.error('Error marking notification as read:', error);
      res.status(500).json({ message: 'Failed to mark notification as read' });
    }
  });

  app.post('/api/notifications/read-all', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      
      await storage.markAllNotificationsAsRead(userId);
      
      res.json({ success: true });
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      res.status(500).json({ message: 'Failed to mark all notifications as read' });
    }
  });

  app.get('/api/notifications/focus-mode', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.user as AuthenticatedUser).claims.sub;
      const isInFocus = await storage.isInFocusMode(userId);
      
      res.json({ isInFocus });
    } catch (error) {
      console.error('Error checking focus mode:', error);
      res.status(500).json({ message: 'Failed to check focus mode' });
    }
  });

  return httpServer;
}
