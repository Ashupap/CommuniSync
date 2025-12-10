import { useEffect } from 'react';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { useConnection } from '@/contexts/ConnectionContext';
import { useWebSocket } from '@/hooks/useWebSocket';
import { getMultipleSyncTimestamps, setSyncTimestamp, getOfflineMessages, removeMessageFromOfflineQueue } from '@/lib/db';

// This is a placeholder for a proper API client
const apiClient = {
  post: async (url: string, body: any) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    return response.json();
  },
};

export const useDataSync = () => {
  const { webSocketStatus, serverAddress } = useConnection();
  const { sendChatMessage } = useWebSocket(serverAddress);
  const queryClient = useQueryClient();

  // 1. Get the user's channels
  const { data: channels = [] } = useQuery<any[]>({ queryKey: ['/api/channels'] });

  useEffect(() => {
    const syncAndSend = async () => {
      if (webSocketStatus === 'connected' && channels.length > 0) {
        // --- 1. Sync missed messages ---
        console.log('Starting message sync...');
        const channelIds = channels.map(c => c.id);
        const channelTimestamps = await getMultipleSyncTimestamps(channelIds);

        try {
          const newMessages = await apiClient.post('/api/sync/messages', { channelTimestamps });
          if (newMessages && newMessages.length > 0) {
            console.log(`Sync complete: Fetched ${newMessages.length} new messages.`);
            queryClient.invalidateQueries({ queryKey: ['/api/channels'] });
            const latestTimestamp = newMessages[newMessages.length - 1].createdAt;
            for (const channelId of channelIds) {
              await setSyncTimestamp(channelId, latestTimestamp);
            }
          }
        } catch (error) {
          console.error('Message sync failed:', error);
        }

        // --- 2. Send offline queue ---
        console.log('Checking for offline messages...');
        const offlineMessages = await getOfflineMessages();
        if (offlineMessages.length > 0) {
          console.log(`Sending ${offlineMessages.length} offline messages...`);
          for (const msg of offlineMessages) {
            sendChatMessage(msg.channelId, msg.content, msg.messageType);
            await removeMessageFromOfflineQueue(msg.id);
          }
          // Invalidate queries again to update the status of sent messages
          console.log('Offline queue sent. Invalidating message cache.');
          queryClient.invalidateQueries({ queryKey: ['/api/channels'] });
        }
      }
    };

    syncAndSend();
  }, [webSocketStatus, channels, queryClient, sendChatMessage]);
};
