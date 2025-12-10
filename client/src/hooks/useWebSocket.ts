import { useEffect, useRef, useState } from 'react';
import { useAuth } from './useAuth';

export type WebSocketStatus = 'connecting' | 'connected' | 'disconnected';

interface WebSocketMessage {
  type: string;
  data?: any;
}

export function useWebSocket(serverAddress: string | null) {
  const { user, isAuthenticated } = useAuth();
  const ws = useRef<WebSocket | null>(null);
  const [status, setStatus] = useState<WebSocketStatus>('disconnected');
  const [isAuthenticated_ws, setIsAuthenticated_ws] = useState(false);
  const [lastMessage, setLastMessage] = useState<WebSocketMessage | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !user || !serverAddress) {
      setStatus('disconnected');
      return;
    }

    setStatus('connecting');
    
    let wsUrl;
    try {
      const url = new URL(serverAddress);
      const protocol = url.protocol === "https:" ? "wss:" : "ws:";
      wsUrl = `${protocol}//${url.host}/ws`;
    } catch (error) {
      console.error('Invalid server address for WebSocket:', serverAddress);
      setStatus('disconnected');
      return;
    }
    
    ws.current = new WebSocket(wsUrl);

    ws.current.onopen = () => {
      setStatus('connected');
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
      setStatus('disconnected');
      setIsAuthenticated_ws(false);
    };

    ws.current.onerror = (error) => {
      console.error('WebSocket error:', error);
      setStatus('disconnected');
    };

    return () => {
      if (ws.current) {
        ws.current.close();
      }
      setStatus('disconnected');
      setIsAuthenticated_ws(false);
    };
  }, [isAuthenticated, user, serverAddress]);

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
    status,
    isAuthenticated: isAuthenticated_ws,
    lastMessage,
    sendMessage,
    sendChatMessage,
    joinChannel,
  };
}
