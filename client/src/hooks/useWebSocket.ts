import { useEffect, useRef, useState } from 'react';
import { useAuth } from './useAuth';

interface WebSocketMessage {
  type: string;
  data?: any;
}

export function useWebSocket() {
  const { user, isAuthenticated } = useAuth();
  const ws = useRef<WebSocket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isAuthenticated_ws, setIsAuthenticated_ws] = useState(false);
  const [lastMessage, setLastMessage] = useState<WebSocketMessage | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !user) return;

    // Fix for Replit environment - handle undefined port issue  
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    
    // Debug: Log the URL components to understand the issue
    console.log('WebSocket URL components:', {
      protocol: window.location.protocol,
      hostname: window.location.hostname,
      port: window.location.port,
      host: window.location.host
    });
    
    // Build WebSocket URL more robustly for Replit environment
    let wsUrl;
    if (window.location.port) {
      wsUrl = `${protocol}//${window.location.hostname}:${window.location.port}/ws`;
    } else {
      wsUrl = `${protocol}//${window.location.hostname}/ws`;
    }
    
    ws.current = new WebSocket(wsUrl);

    ws.current.onopen = () => {
      setIsConnected(true);
      // Server will automatically authenticate using session, no manual auth needed
      console.log('WebSocket connection opened - waiting for server authentication');
    };

    ws.current.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        
        // Handle authentication response from server
        if (message.type === 'authenticated') {
          setIsAuthenticated_ws(true);
          console.log('WebSocket authenticated successfully for user:', message.userId);
        }
        
        setLastMessage(message);
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error);
      }
    };

    ws.current.onclose = () => {
      setIsConnected(false);
      setIsAuthenticated_ws(false);
    };

    ws.current.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    return () => {
      if (ws.current) {
        ws.current.close();
      }
      setIsConnected(false);
      setIsAuthenticated_ws(false);
    };
  }, [isAuthenticated, user]);

  const sendMessage = (message: WebSocketMessage) => {
    // SECURITY: Only send messages when both connected and authenticated
    if (ws.current && ws.current.readyState === WebSocket.OPEN && isAuthenticated_ws) {
      ws.current.send(JSON.stringify(message));
    } else {
      console.warn('Cannot send message: WebSocket not connected or not authenticated');
    }
  };

  const sendChatMessage = (channelId: string, content: string, messageType = 'text') => {
    sendMessage({
      type: 'send_message',
      data: {
        channelId,
        content,
        messageType,
      },
    });
  };

  const joinChannel = (channelId: string) => {
    sendMessage({
      type: 'join_channel',
      data: { channelId },
    });
  };

  return {
    isConnected,
    isAuthenticated: isAuthenticated_ws,
    lastMessage,
    sendMessage,
    sendChatMessage,
    joinChannel,
  };
}
