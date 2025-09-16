import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { ObjectStorageService, ObjectNotFoundError } from "./objectStorage";
import { ObjectPermission } from "./objectAcl";
import { insertMessageSchema, insertChannelSchema, insertLeaveRequestSchema, insertAnnouncementSchema } from "@shared/schema";

interface WebSocketClient extends WebSocket {
  userId?: string;
  channelIds?: string[];
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  const httpServer = createServer(app);
  
  // WebSocket server for real-time messaging
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  
  const clients = new Map<string, WebSocketClient>();

  wss.on('connection', (ws: WebSocketClient, req) => {
    console.log('WebSocket connection established');

    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString());
        
        switch (message.type) {
          case 'authenticate':
            // In a real implementation, verify the token
            ws.userId = message.userId;
            clients.set(message.userId, ws);
            
            // Get user's channels and subscribe to them
            const userChannels = await storage.getUserChannels(message.userId);
            ws.channelIds = userChannels.map(c => c.id);
            
            // Update user presence
            await storage.updateUserPresence(message.userId, 'online');
            break;

          case 'send_message':
            if (!ws.userId) return;
            
            const newMessage = await storage.createMessage({
              ...message.data,
              senderId: ws.userId,
            });
            
            // Broadcast to channel members
            broadcastToChannel(message.data.channelId, {
              type: 'new_message',
              data: newMessage,
            });
            break;

          case 'join_channel':
            if (!ws.userId) return;
            if (!ws.channelIds) ws.channelIds = [];
            
            if (!ws.channelIds.includes(message.channelId)) {
              ws.channelIds.push(message.channelId);
            }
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

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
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
      const userId = req.user.claims.sub;
      const channels = await storage.getUserChannels(userId);
      res.json(channels);
    } catch (error) {
      console.error('Error fetching channels:', error);
      res.status(500).json({ message: 'Failed to fetch channels' });
    }
  });

  app.post('/api/channels', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const channelData = insertChannelSchema.parse({
        ...req.body,
        createdBy: userId,
      });
      
      const channel = await storage.createChannel(channelData);
      res.json(channel);
    } catch (error) {
      console.error('Error creating channel:', error);
      res.status(500).json({ message: 'Failed to create channel' });
    }
  });

  // Message routes
  app.get('/api/channels/:channelId/messages', isAuthenticated, async (req: any, res) => {
    try {
      const { channelId } = req.params;
      const { limit = 50, offset = 0 } = req.query;
      
      const messages = await storage.getChannelMessages(channelId, parseInt(limit), parseInt(offset));
      res.json(messages);
    } catch (error) {
      console.error('Error fetching messages:', error);
      res.status(500).json({ message: 'Failed to fetch messages' });
    }
  });

  app.post('/api/messages', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const messageData = insertMessageSchema.parse({
        ...req.body,
        senderId: userId,
      });
      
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
      const { messageId } = req.params;
      await storage.pinMessage(messageId);
      res.json({ success: true });
    } catch (error) {
      console.error('Error pinning message:', error);
      res.status(500).json({ message: 'Failed to pin message' });
    }
  });

  app.delete('/api/messages/:messageId/pin', isAuthenticated, async (req: any, res) => {
    try {
      const { messageId } = req.params;
      await storage.unpinMessage(messageId);
      res.json({ success: true });
    } catch (error) {
      console.error('Error unpinning message:', error);
      res.status(500).json({ message: 'Failed to unpin message' });
    }
  });

  app.get('/api/search/messages', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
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
      const userId = req.user.claims.sub;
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
      const userId = req.user.claims.sub;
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
      const userId = req.user.claims.sub;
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
      const userId = req.user.claims.sub;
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
      const userId = req.user.claims.sub;
      const announcements = await storage.getAnnouncements(userId);
      res.json(announcements);
    } catch (error) {
      console.error('Error fetching announcements:', error);
      res.status(500).json({ message: 'Failed to fetch announcements' });
    }
  });

  app.post('/api/announcements', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      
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

    try {
      const objectStorageService = new ObjectStorageService();
      const objectPath = await objectStorageService.trySetObjectEntityAclPolicy(
        req.body.fileURL,
        {
          owner: userId,
          visibility: "private", // File attachments are private
        },
      );

      res.status(200).json({
        objectPath: objectPath,
      });
    } catch (error) {
      console.error("Error setting file:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  return httpServer;
}
