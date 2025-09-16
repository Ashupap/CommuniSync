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
      // Authenticate with the WebSocket server
      sendMessage({
        type: 'authenticate',
        userId: user.id,
      });
    };

    ws.current.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        setLastMessage(message);
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error);
      }
    };

    ws.current.onclose = () => {
      setIsConnected(false);
    };

    ws.current.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    return () => {
      if (ws.current) {
        ws.current.close();
      }
    };
  }, [isAuthenticated, user]);

  const sendMessage = (message: WebSocketMessage) => {
    if (ws.current && ws.current.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify(message));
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
      channelId,
    });
  };

  return {
    isConnected,
    lastMessage,
    sendMessage,
    sendChatMessage,
    joinChannel,
  };
}
