import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useWebSocket } from '@/hooks/useWebSocket';
import { useIsMobile } from '@/hooks/use-mobile';
import { Sidebar } from '@/components/Sidebar';
import { ChatArea } from '@/components/ChatArea';
import { RightSidebar } from '@/components/RightSidebar';
import { HRMSDashboard } from '@/components/HRMSDashboard';
import { useToast } from '@/hooks/use-toast';
import { isUnauthorizedError } from '@/lib/authUtils';

export default function Home() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { isConnected, lastMessage } = useWebSocket();
  const isMobile = useIsMobile();
  const { toast } = useToast();
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [sidebarTab, setSidebarTab] = useState<'chat' | 'hrms'>('chat');

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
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
  }, [isAuthenticated, isLoading, toast]);

  // Handle real-time messages
  useEffect(() => {
    if (lastMessage) {
      switch (lastMessage.type) {
        case 'new_message':
          // Message will be handled by ChatArea component
          break;
        case 'leave_approved':
          toast({
            title: "Leave Request Approved",
            description: "Your leave request has been approved",
          });
          break;
        case 'announcement':
          toast({
            title: "New Announcement",
            description: lastMessage.data.title,
          });
          break;
      }
    }
  }, [lastMessage, toast]);

  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return null; // Will redirect in useEffect
  }

  return (
    <div className="h-screen flex overflow-hidden bg-background" data-testid="app-main">
      {/* Sidebar - Hidden on mobile, shown in drawer */}
      {!isMobile && (
        <div className="w-80 flex-shrink-0">
          <Sidebar
            selectedChannelId={selectedChannelId}
            selectedUserId={selectedUserId}
            onChannelSelect={setSelectedChannelId}
            onUserSelect={setSelectedUserId}
            activeTab={sidebarTab}
            onTabChange={setSidebarTab}
            data-testid="sidebar-main"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {sidebarTab === 'chat' ? (
          <ChatArea
            selectedChannelId={selectedChannelId}
            selectedUserId={selectedUserId}
            onChannelSelect={setSelectedChannelId}
            onUserSelect={setSelectedUserId}
            showMobileSidebar={isMobile}
            sidebarTab={sidebarTab}
            onSidebarTabChange={setSidebarTab}
            data-testid="chat-area-main"
          />
        ) : (
          <HRMSDashboard data-testid="hrms-area-main" />
        )}
      </div>

      {/* Right Sidebar - Hidden on mobile and tablet */}
      {!isMobile && selectedUserId && (
        <div className="w-80 flex-shrink-0 hidden xl:block">
          <RightSidebar 
            userId={selectedUserId}
            data-testid="right-sidebar-main"
          />
        </div>
      )}

      {/* Connection Status */}
      {!isConnected && (
        <div className="fixed bottom-4 left-4 bg-destructive text-destructive-foreground px-3 py-2 rounded-lg text-sm">
          Disconnected - Reconnecting...
        </div>
      )}
    </div>
  );
}
