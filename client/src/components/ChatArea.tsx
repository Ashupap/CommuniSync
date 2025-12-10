import { useState, useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Channel, Message, User } from '../../../shared/schema';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useAuth } from '@/hooks/useAuth';
import { useConnection } from '@/contexts/ConnectionContext';
import { useWebSocket } from '@/hooks/useWebSocket';
import { useToast } from '@/hooks/use-toast';
import { isUnauthorizedError } from '@/lib/authUtils';
import { addMessageToOfflineQueue } from '@/lib/db';
import { MessageInput } from './MessageInput';
import { MessageBubble } from './MessageBubble';
import { ThreadView } from './ThreadView';
import { Sidebar } from './Sidebar';
import { 
  Phone, 
  Video, 
  Info, 
  Menu,
  X
} from 'lucide-react';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { NotificationPanel } from './NotificationPanel';
import { Link } from 'wouter';

interface ChatAreaProps {
  selectedChannelId: string | null;
  selectedUserId: string | null;
  onChannelSelect: (channelId: string) => void;
  onUserSelect: (userId: string) => void;
  showMobileSidebar?: boolean;
  sidebarTab: 'chat' | 'hrms';
  onSidebarTabChange: (tab: 'chat' | 'hrms') => void;
}

export function ChatArea({
  selectedChannelId,
  selectedUserId,
  onChannelSelect,
  onUserSelect,
  showMobileSidebar = false,
  sidebarTab,
  onSidebarTabChange,
}: ChatAreaProps) {
  const { user } = useAuth();
  const { webSocketStatus } = useConnection();
  const { lastMessage, sendChatMessage, joinChannel } = useWebSocket();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedThreadMessage, setSelectedThreadMessage] = useState<any>(null);

  // Fetch channel details
  const { data: channel, error: channelError } = useQuery<Channel>({
    queryKey: ['/api/channels', selectedChannelId],
    enabled: !!selectedChannelId,
    retry: false,
  });

  // Handle channel query errors
  if (channelError && isUnauthorizedError(channelError)) {
    toast({
      title: "Unauthorized",
      description: "You are logged out. Logging in again...",
      variant: "destructive",
    });
    setTimeout(() => {
      window.location.href = "/api/login";
    }, 500);
  }

  // Fetch messages for selected channel
  const { data: messages = [], isLoading: messagesLoading, error: messagesError } = useQuery<Message[]>({
    queryKey: ['/api/channels', selectedChannelId, 'messages'],
    enabled: !!selectedChannelId,
    retry: false,
  });

  // Handle messages query errors
  if (messagesError && isUnauthorizedError(messagesError)) {
    toast({
      title: "Unauthorized",
      description: "You are logged out. Logging in again...",
      variant: "destructive",
    });
    setTimeout(() => {
      window.location.href = "/api/login";
    }, 500);
  }

  // Join channel on selection
  useEffect(() => {
    if (selectedChannelId) {
      joinChannel(selectedChannelId);
    }
  }, [selectedChannelId, joinChannel]);

  // Handle real-time messages
  useEffect(() => {
    if (lastMessage?.type === 'new_message' && lastMessage.data.channelId === selectedChannelId) {
      queryClient.invalidateQueries({ queryKey: ['/api/channels', selectedChannelId, 'messages'] });
    }
  }, [lastMessage, selectedChannelId, queryClient]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (
    content: string, 
    messageType = 'text',
    fileMetadata?: {
      filePath?: string;
      fileName: string;
      fileSize?: number;
    }
  ) => {
    if (!selectedChannelId || !content.trim() || !user) return;

    const tempId = crypto.randomUUID();
    const pendingMessage: Message = {
      id: tempId,
      channelId: selectedChannelId,
      senderId: user.id,
      content: content.trim(),
      messageType,
      createdAt: new Date().toISOString(),
      status: 'pending',
      ...fileMetadata,
    };

    // Optimistically update the UI
    queryClient.setQueryData<Message[]>(['/api/channels', selectedChannelId, 'messages'], (oldMessages) => 
      oldMessages ? [...oldMessages, pendingMessage] : [pendingMessage]
    );

    if (webSocketStatus === 'connected') {
      sendChatMessage(selectedChannelId, content.trim(), messageType);
    } else {
      // If offline, add to queue
      try {
        await addMessageToOfflineQueue(pendingMessage);
        toast({ title: "Offline", description: "Message saved and will be sent when you're back online." });
      } catch (e) {
        console.error("Failed to save message to offline queue", e);
        // Optionally revert optimistic update
        queryClient.setQueryData<Message[]>(['/api/channels', selectedChannelId, 'messages'], (oldMessages) => 
          oldMessages?.filter(m => m.id !== tempId) || []
        );
        toast({ title: "Error", description: "Could not save offline message.", variant: "destructive" });
      }
    }
  };

  if (!selectedChannelId) {
    return (
      <div className="flex-1 flex flex-col">
        {/* Mobile Header */}
        {showMobileSidebar && (
          <div className="lg:hidden bg-card border-b border-border px-4 py-3">
            <div className="flex items-center justify-between">
              <h1 className="text-lg font-semibold">WorkHub</h1>
              <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="sm" data-testid="button-mobile-menu">
                    <Menu className="w-5 h-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="p-0 w-80">
                  <Sidebar
                    selectedChannelId={selectedChannelId}
                    selectedUserId={selectedUserId}
                    onChannelSelect={(id) => {
                      onChannelSelect(id);
                      setSidebarOpen(false);
                    }}
                    onUserSelect={(id) => {
                      onUserSelect(id);
                      setSidebarOpen(false);
                    }}
                    activeTab={sidebarTab}
                    onTabChange={onSidebarTabChange}
                  />
                </SheetContent>
              </Sheet>
            </div>
          </div>
        )}

        {/* Empty State */}
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="w-16 h-16 bg-secondary rounded-full flex items-center justify-center mx-auto mb-4">
              <Menu className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Select a conversation</h3>
            <p className="text-muted-foreground" data-testid="text-select-conversation">
              Choose a conversation from the sidebar to start messaging
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full">
      {/* Chat Header */}
      <div className="bg-card border-b border-border px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            {/* Mobile menu button */}
            {showMobileSidebar && (
              <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="sm" className="lg:hidden" data-testid="button-mobile-menu">
                    <Menu className="w-5 h-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="p-0 w-80">
                  <Sidebar
                    selectedChannelId={selectedChannelId}
                    selectedUserId={selectedUserId}
                    onChannelSelect={(id) => {
                      onChannelSelect(id);
                      setSidebarOpen(false);
                    }}
                    onUserSelect={(id) => {
                      onUserSelect(id);
                      setSidebarOpen(false);
                    }}
                    activeTab={sidebarTab}
                    onTabChange={onSidebarTabChange}
                  />
                </SheetContent>
              </Sheet>
            )}

            <Avatar className="w-10 h-10">
              <AvatarFallback>
                {channel?.name?.split(' ').map(n => n[0]).join('') || 'CH'}
              </AvatarFallback>
            </Avatar>
            <div>
              <h2 className="text-lg font-semibold" data-testid="text-channel-name">
                {channel?.name || 'Loading...'}
              </h2>
              <p className="text-sm text-muted-foreground flex items-center">
                <span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                Active now
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <NotificationPanel 
              onNotificationPreferences={() => {
                // Navigate to notification settings
                window.location.href = '/notifications/settings';
              }}
            />
            <Button variant="ghost" size="sm" data-testid="button-call">
              <Phone className="w-4 h-4 text-muted-foreground" />
            </Button>
            <Button variant="ghost" size="sm" data-testid="button-video">
              <Video className="w-4 h-4 text-muted-foreground" />
            </Button>
            <Button variant="ghost" size="sm" data-testid="button-info">
              <Info className="w-4 h-4 text-muted-foreground" />
            </Button>
          </div>
        </div>
      </div>

      {/* Messages Area */}
      <ScrollArea className="flex-1 p-4">
        {messagesLoading ? (
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-start space-x-3">
                <div className="w-8 h-8 bg-secondary rounded-full animate-pulse" />
                <div className="flex-1">
                  <div className="h-4 bg-secondary rounded animate-pulse mb-2" />
                  <div className="h-16 bg-secondary rounded animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : messages.length > 0 ? (
          <div className="space-y-4">
            {/* Date separator */}
            <div className="flex items-center justify-center">
              <div className="bg-secondary px-3 py-1 rounded-full">
                <span className="text-xs text-muted-foreground">Today</span>
              </div>
            </div>

            {(messages as Message[]).filter((m: Message) => !m.parentMessageId).map((message: Message, index: number) => (
              <MessageBubble
                key={message.id}
                message={message}
                isOwnMessage={message.senderId === (user as User | undefined)?.id}
                showAvatar={index === 0 || (messages as Message[]).filter((m: Message) => !m.parentMessageId)[index - 1]?.senderId !== message.senderId}
                onReply={(msg) => setSelectedThreadMessage(msg)}
                data-testid={`message-${message.id}`}
              />
            ))}
            <div ref={messagesEndRef} />
          </div>
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <p className="text-muted-foreground" data-testid="text-no-messages">
                No messages yet. Start the conversation!
              </p>
            </div>
          </div>
        )}
      </ScrollArea>

      {/* Message Input */}
      {!selectedThreadMessage && (
        <MessageInput
          onSendMessage={handleSendMessage}
          disabled={false} // No longer using useMutation
          channelId={selectedChannelId}
          data-testid="message-input"
        />
      )}

      {/* Thread View */}
      {selectedThreadMessage && (
        <div className="border-t border-border">
          <ThreadView
            parentMessage={selectedThreadMessage}
            onClose={() => setSelectedThreadMessage(null)}
          />
        </div>
      )}
    </div>
  );
}
