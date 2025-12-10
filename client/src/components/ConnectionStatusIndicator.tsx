import React from 'react';
import { useConnection } from '@/contexts/ConnectionContext';
import { WebSocketStatus } from '@/hooks/useWebSocket';

const ConnectionStatusIndicator: React.FC = () => {
  const { webSocketStatus } = useConnection();

  const statusStyles: Record<WebSocketStatus, { color: string; text: string }> = {
    connected: {
      color: 'bg-green-500',
      text: 'Connected',
    },
    connecting: {
      color: 'bg-yellow-500',
      text: 'Connecting',
    },
    disconnected: {
      color: 'bg-red-500',
      text: 'Disconnected',
    },
  };

  const { color, text } = statusStyles[webSocketStatus];

  return (
    <div className="flex items-center space-x-2 p-2 rounded-md">
      <div className={`w-3 h-3 rounded-full ${color}`}></div>
      <span className="text-sm font-medium">{text}</span>
    </div>
  );
};

export default ConnectionStatusIndicator;
