import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageBubble } from './MessageBubble';
import { MessageInput } from './MessageInput';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { apiRequest } from '@/lib/queryClient';
import { useAuth } from '@/hooks/useAuth';
import { useWebSocket } from '@/hooks/useWebSocket';
import { X, MessageCircle } from 'lucide-react';

interface ThreadViewProps {
  parentMessage: any;
  onClose: () => void;
}

export function ThreadView({ parentMessage, onClose }: ThreadViewProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { lastMessage: wsMessage } = useWebSocket();

  // Listen for WebSocket updates
  useEffect(() => {
    if (!wsMessage) return;

    // Handle new replies to this thread
    if (wsMessage.type === 'new_message' && wsMessage.data?.parentMessageId === parentMessage.id) {
      queryClient.invalidateQueries({ queryKey: ['/api/messages', parentMessage.id, 'replies'] });
    }
  }, [wsMessage, parentMessage.id, queryClient]);

  // Fetch thread replies
  const { data: replies = [], isLoading } = useQuery({
    queryKey: ['/api/messages', parentMessage.id, 'replies'],
    retry: false,
  });

  // Send reply mutation
  const sendReplyMutation = useMutation({
    mutationFn: (content: string) =>
      apiRequest('/api/messages', 'POST', {
        channelId: parentMessage.channelId,
        content,
        messageType: 'text',
        parentMessageId: parentMessage.id,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/messages', parentMessage.id, 'replies'] });
      queryClient.invalidateQueries({ queryKey: ['/api/channels', parentMessage.channelId, 'messages'] });
    },
  });

  const handleSendReply = (content: string) => {
    // Only use REST API - it handles WebSocket broadcasting internally
    sendReplyMutation.mutate(content);
  };

  return (
    <div className="flex flex-col h-full bg-background border-l border-border">
      {/* Thread Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <MessageCircle className="w-5 h-5 text-muted-foreground" />
            <span className="font-medium">Thread</span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            data-testid="button-close-thread"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Thread Content */}
      <div className="flex-1 flex flex-col">
        <ScrollArea className="flex-1 p-4">
          {/* Parent Message */}
          <div className="mb-4 pb-4 border-b border-border">
            <MessageBubble
              message={parentMessage}
              isOwnMessage={parentMessage.senderId === user?.id}
              showThread={false}
            />
          </div>

          {/* Thread Replies */}
          <div className="space-y-4">
            {isLoading ? (
              <div className="text-center py-4">
                <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
              </div>
            ) : replies.length > 0 ? (
              replies.map((reply: any) => (
                <MessageBubble
                  key={reply.id}
                  message={reply}
                  isOwnMessage={reply.senderId === user?.id}
                  showThread={false}
                />
              ))
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No replies yet. Start the conversation!</p>
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Reply Input */}
        <div className="p-4 border-t border-border">
          <MessageInput
            onSendMessage={handleSendReply}
            disabled={sendReplyMutation.isPending}
          />
        </div>
      </div>
    </div>
  );
}