import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useConnection } from '@/contexts/ConnectionContext';
import { useDataSync } from '@/hooks/useDataSync';
import { useIsMobile } from '@/hooks/use-mobile';
import { Sidebar } from '@/components/Sidebar';
import { ChatArea } from '@/components/ChatArea';
import { RightSidebar } from '@/components/RightSidebar';
import { HRMSDashboard } from '@/components/HRMSDashboard';
import { useToast } from '@/hooks/use-toast';
import { isUnauthorizedError } from '@/lib/authUtils';

export default function Home() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { webSocketStatus } = useConnection(); // Replaced useWebSocket
  useDataSync(); // Added data sync hook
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

  // Handle real-time messages (This might need updating based on new hook)
  useEffect(() => {
    // This logic may need to be moved or adapted depending on how lastMessage is handled
  }, [toast]);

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
    </div>
  );
}
