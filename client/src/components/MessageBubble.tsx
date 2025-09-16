import { useState, useEffect } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { isUnauthorizedError } from '@/lib/authUtils';
import { 
  Smile, 
  Reply, 
  Pin,
  PinOff,
  Download,
  FileText,
  Image as ImageIcon,
  Video,
  MessageCircle
} from 'lucide-react';

interface MessageBubbleProps {
  message: any;
  isOwnMessage: boolean;
  showAvatar?: boolean;
  onReply?: (message: any) => void;
  showThread?: boolean;
}

export function MessageBubble({ message, isOwnMessage, showAvatar = true, onReply, showThread = true }: MessageBubbleProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showActions, setShowActions] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  // Fetch reactions for this message
  const { data: reactions = [] } = useQuery({
    queryKey: ['/api/messages', message.id, 'reactions'],
    retry: false,
  });

  // Fetch thread replies count
  const { data: replies = [] } = useQuery({
    queryKey: ['/api/messages', message.id, 'replies'],
    enabled: showThread && !message.parentMessageId, // Only for top-level messages
    retry: false,
  });

  // Listen for WebSocket updates to invalidate caches
  const { lastMessage: wsMessage } = useWebSocket();
  useEffect(() => {
    if (!wsMessage) return;

    // Handle reaction updates
    if (wsMessage.type === 'reaction_added' || wsMessage.type === 'reaction_removed') {
      if (wsMessage.data?.messageId === message.id) {
        queryClient.invalidateQueries({ queryKey: ['/api/messages', message.id, 'reactions'] });
      }
    }

    // Handle new replies
    if (wsMessage.type === 'new_message' && wsMessage.data?.parentMessageId === message.id) {
      queryClient.invalidateQueries({ queryKey: ['/api/messages', message.id, 'replies'] });
    }
  }, [wsMessage, message.id, queryClient]);

  // Pin/Unpin message mutation
  const pinMutation = useMutation({
    mutationFn: async (pin: boolean) => {
      const url = pin ? `/api/messages/${message.id}/pin` : `/api/messages/${message.id}/pin`;
      const method = pin ? 'PUT' : 'DELETE';
      return await apiRequest(url, method);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/channels', message.channelId, 'messages'] });
      toast({
        title: message.isPinned ? "Message unpinned" : "Message pinned",
        description: message.isPinned ? "Message has been unpinned" : "Message has been pinned to this conversation",
      });
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to update message",
        variant: "destructive",
      });
    },
  });

  // Reaction mutations
  const addReactionMutation = useMutation({
    mutationFn: (emoji: string) => apiRequest(`/api/messages/${message.id}/reactions`, 'POST', { emoji }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/messages', message.id, 'reactions'] });
      setShowEmojiPicker(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: "Failed to add reaction",
        variant: "destructive",
      });
    },
  });

  const removeReactionMutation = useMutation({
    mutationFn: (emoji: string) => apiRequest(`/api/messages/${message.id}/reactions/${emoji}`, 'DELETE'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/messages', message.id, 'reactions'] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: "Failed to remove reaction",
        variant: "destructive",
      });
    },
  });

  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const getFileIcon = (fileName: string) => {
    const extension = fileName.split('.').pop()?.toLowerCase();
    if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(extension || '')) {
      return <ImageIcon className="w-5 h-5 text-blue-600" />;
    }
    if (['mp4', 'avi', 'mov', 'wmv'].includes(extension || '')) {
      return <Video className="w-5 h-5 text-purple-600" />;
    }
    return <FileText className="w-5 h-5 text-red-600" />;
  };

  const renderFileAttachment = () => {
    if (message.messageType !== 'file' || !message.fileName) return null;

    return (
      <div className="bg-card border border-border p-3 rounded-lg mt-2">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-secondary rounded-lg flex items-center justify-center">
            {getFileIcon(message.fileName)}
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium">{message.fileName}</p>
            <p className="text-xs text-muted-foreground">
              {message.fileSize ? `${Math.round(message.fileSize / 1024)} KB` : 'Unknown size'}
            </p>
          </div>
          <Button variant="ghost" size="sm" data-testid="button-download-file">
            <Download className="w-4 h-4 text-muted-foreground" />
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div 
      className={`flex items-start space-x-3 ${isOwnMessage ? 'justify-end' : ''}`}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      {/* Avatar - only show for other users' messages */}
      {!isOwnMessage && showAvatar && (
        <Avatar className="w-8 h-8">
          <AvatarFallback>
            {message.sender?.firstName?.[0] || 'U'}
            {message.sender?.lastName?.[0] || ''}
          </AvatarFallback>
        </Avatar>
      )}

      {/* Message Content */}
      <div className={`message-bubble max-w-[65%] ${isOwnMessage ? 'order-1' : ''}`}>
        <div className={`p-3 rounded-2xl ${
          message.isPinned ? 'border-l-4 border-yellow-500' : ''
        } ${
          isOwnMessage 
            ? 'bg-primary text-primary-foreground rounded-tr-md' 
            : 'bg-secondary rounded-tl-md'
        }`}>
          {/* Pinned indicator */}
          {message.isPinned && (
            <div className="flex items-center space-x-2 mb-2">
              <Pin className="w-3 h-3 text-yellow-600" />
              <span className="text-xs text-yellow-600 font-medium">Pinned</span>
            </div>
          )}

          {/* Thread indicator for replies */}
          {message.parentMessageId && (
            <div className="flex items-center space-x-1 mb-1">
              <div className="w-4 h-0.5 bg-muted-foreground rounded"></div>
              <span className="text-xs text-muted-foreground">Reply</span>
            </div>
          )}

          {/* Message content */}
          <p className="text-sm" data-testid={`message-content-${message.id}`}>
            {message.content}
          </p>

          {/* File attachment */}
          {renderFileAttachment()}
        </div>

        {/* Message metadata */}
        <div className={`flex items-center space-x-2 mt-1 ${isOwnMessage ? 'justify-end' : ''}`}>
          <span className="text-xs text-muted-foreground" data-testid={`message-time-${message.id}`}>
            {formatTime(message.createdAt)}
          </span>
          
          {/* Message actions */}
          {showActions && (
            <div className="flex items-center space-x-1">
              <Popover open={showEmojiPicker} onOpenChange={setShowEmojiPicker}>
                <PopoverTrigger asChild>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-6 w-6 p-0"
                    data-testid="button-react"
                  >
                    <Smile className="w-3 h-3 text-muted-foreground" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-2">
                  <div className="grid grid-cols-5 gap-1">
                    {['👍', '👎', '❤️', '😂', '😢', '😮', '🔥', '👏', '🎉', '💯'].map((emoji) => (
                      <Button
                        key={emoji}
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-base hover:bg-accent"
                        onClick={() => addReactionMutation.mutate(emoji)}
                        disabled={addReactionMutation.isPending}
                      >
                        {emoji}
                      </Button>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>
              <Button 
                variant="ghost" 
                size="sm" 
                className="h-6 w-6 p-0"
                onClick={() => onReply?.(message)}
                data-testid="button-reply"
              >
                <Reply className="w-3 h-3 text-muted-foreground" />
              </Button>
              <Button 
                variant="ghost" 
                size="sm" 
                className="h-6 w-6 p-0"
                onClick={() => pinMutation.mutate(!message.isPinned)}
                disabled={pinMutation.isPending}
                data-testid="button-pin"
              >
                {message.isPinned ? (
                  <PinOff className="w-3 h-3 text-muted-foreground" />
                ) : (
                  <Pin className="w-3 h-3 text-muted-foreground" />
                )}
              </Button>
            </div>
          )}

          {/* Read status for own messages */}
          {isOwnMessage && (
            <div className="text-xs text-primary">
              ✓✓
            </div>
          )}
        </div>

        {/* Reactions */}
        {reactions && reactions.length > 0 && (
          <div className="flex items-center flex-wrap gap-1 mt-2">
            {Object.entries(
              reactions.reduce((acc: any, reaction: any) => {
                if (!acc[reaction.emoji]) {
                  acc[reaction.emoji] = { count: 0, users: [] };
                }
                acc[reaction.emoji].count++;
                acc[reaction.emoji].users.push(reaction.userId);
                return acc;
              }, {})
            ).map(([emoji, data]: [string, any]) => (
              <Button
                key={emoji}
                variant="outline"
                size="sm"
                className="h-6 px-2 py-0 text-xs hover:bg-accent rounded-full"
                onClick={() => {
                  const userReacted = data.users.includes(message.senderId); // TODO: Use actual current user ID
                  if (userReacted) {
                    removeReactionMutation.mutate(emoji);
                  } else {
                    addReactionMutation.mutate(emoji);
                  }
                }}
                data-testid={`reaction-${emoji}-${message.id}`}
              >
                <span className="mr-1">{emoji}</span>
                <span>{data.count}</span>
              </Button>
            ))}
          </div>
        )}

        {/* Thread replies indicator */}
        {showThread && !message.parentMessageId && replies.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="mt-1 h-6 px-2 py-0 text-xs text-muted-foreground hover:text-foreground"
            data-testid="thread-replies"
          >
            <MessageCircle className="w-3 h-3 mr-1" />
            {replies.length} {replies.length === 1 ? 'reply' : 'replies'}
          </Button>
        )}
      </div>

      {/* Avatar for own messages */}
      {isOwnMessage && showAvatar && (
        <Avatar className="w-8 h-8 order-2">
          <AvatarFallback>
            You
          </AvatarFallback>
        </Avatar>
      )}
    </div>
  );
}
