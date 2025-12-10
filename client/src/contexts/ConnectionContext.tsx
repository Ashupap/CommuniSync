import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { getServerAddress } from '@/lib/serverUtils';
import { useWebSocket, WebSocketStatus } from '@/hooks/useWebSocket';

interface ConnectionContextType {
  webSocketStatus: WebSocketStatus;
  serverAddress: string | null;
  setServerAddress: (address: string | null) => void;
}

const ConnectionContext = createContext<ConnectionContextType | undefined>(undefined);

export const ConnectionProvider = ({ children }: { children: ReactNode }) => {
  const [serverAddress, setServerAddress] = useState<string | null>(getServerAddress());
  const { status } = useWebSocket(serverAddress);

  const handleSetServerAddress = (address: string | null) => {
    setServerAddress(address);
  };

  return (
    <ConnectionContext.Provider value={{ webSocketStatus: status, serverAddress, setServerAddress: handleSetServerAddress }}>
      {children}
    </ConnectionContext.Provider>
  );
};

export const useConnection = () => {
  const context = useContext(ConnectionContext);
  if (context === undefined) {
    throw new Error('useConnection must be used within a ConnectionProvider');
  }
  return context;
};
