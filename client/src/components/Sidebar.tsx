import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { isUnauthorizedError } from '@/lib/authUtils';
import { AnnouncementCard } from './AnnouncementCard';
import { UserDirectory } from './UserDirectory';
import { UserSelectionModal } from './UserSelectionModal';
import ConnectionStatusIndicator from './ConnectionStatusIndicator';
import { 
  MessageCircle, 
  Users, 
  Search, 
  Hash, 
  ChevronDown,
  UserPlus,
  CalendarCheck,
  DollarSign,
  CheckCircle,
  Plus,
  Settings,
} from 'lucide-react';

interface SidebarProps {
  selectedChannelId: string | null;
  selectedUserId: string | null;
  onChannelSelect: (channelId: string) => void;
  onUserSelect: (userId: string) => void;
  activeTab: 'chat' | 'hrms';
  onTabChange: (tab: 'chat' | 'hrms') => void;
}

export function Sidebar({
  selectedChannelId,
  selectedUserId,
  onChannelSelect,
  onUserSelect,
  activeTab,
  onTabChange,
}: SidebarProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [isUserSelectionOpen, setIsUserSelectionOpen] = useState(false);

  // Fetch user's channels
  const { data: channels = [], isLoading: channelsLoading } = useQuery({
    queryKey: ['/api/channels'],
    retry: false,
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
    },
  });

  // Fetch announcements
  const { data: announcements = [] } = useQuery({
    queryKey: ['/api/announcements'],
    retry: false,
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
    },
  });

  // Get recent HR activities (placeholder data)
  const recentActivities = [
    { id: 1, type: 'approved', message: 'Leave approved for John Doe', time: '2 hours ago' },
    { id: 2, type: 'onboarded', message: 'New employee onboarded', time: '1 day ago' },
  ];

  const directMessages = channels.filter(c => c.type === 'direct');
  const groupChannels = channels.filter(c => c.type === 'group');

  return (
    <div className="h-full flex flex-col bg-card border-r border-border">
      {/* Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <MessageCircle className="w-4 h-4 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-semibold" data-testid="text-app-title">WorkHub</h1>
              <p className="text-xs text-muted-foreground">Acme Corp</p>
            </div>
          </div>
          
          {/* User Profile Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="flex items-center space-x-2" data-testid="button-user-profile">
                <Avatar className="w-8 h-8">
                  <AvatarImage src={user?.profileImageUrl} />
                  <AvatarFallback>
                    {user?.firstName?.[0]}{user?.lastName?.[0]}
                  </AvatarFallback>
                </Avatar>
                <ChevronDown className="w-3 h-3 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>My Account</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <Link href="/settings">
                <DropdownMenuItem>
                  <Settings className="w-4 h-4 mr-2" />
                  Settings
                </DropdownMenuItem>
              </Link>
              <DropdownMenuItem onClick={() => window.location.href = '/api/logout'}>
                Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Navigation Tabs & Status */}
        <div className="flex justify-between items-center border-b border-border -mb-4">
          <div className="flex">
            <Button
              variant={activeTab === 'chat' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => onTabChange('chat')}
              className="flex-1 justify-start"
              data-testid="button-tab-chat"
            >
              <MessageCircle className="w-4 h-4 mr-2" />
              Chat
            </Button>
            <Button
              variant={activeTab === 'hrms' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => onTabChange('hrms')}
              className="flex-1 justify-start"
              data-testid="button-tab-hrms"
            >
              <Users className="w-4 h-4 mr-2" />
              HRMS
            </Button>
          </div>
          <ConnectionStatusIndicator />
        </div>
      </div>

      <ScrollArea className="flex-1">
        {activeTab === 'chat' ? (
          <div className="p-4 space-y-6">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search conversations..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
                data-testid="input-search-conversations"
              />
            </div>

            {/* Announcements */}
            {announcements.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                  Announcements
                </h3>
                <div className="space-y-2">
                  {announcements.slice(0, 2).map((announcement) => (
                    <AnnouncementCard key={announcement.id} announcement={announcement} />
                  ))}
                </div>
              </div>
            )}

            {/* Direct Messages */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Direct Messages
                </h3>
                <Button 
                  size="sm" 
                  variant="ghost" 
                  onClick={() => setIsUserSelectionOpen(true)}
                  data-testid="button-add-dm"
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              <div className="space-y-1">
                {channelsLoading ? (
                  <div className="space-y-2">
                    {[...Array(3)].map((_, i) => (
                      <div key={i} className="h-12 bg-secondary rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : directMessages.length > 0 ? (
                  directMessages.map((channel) => (
                    <div
                      key={channel.id}
                      onClick={() => onChannelSelect(channel.id)}
                      className={`flex items-center space-x-3 p-3 rounded-lg cursor-pointer transition-colors ${
                        selectedChannelId === channel.id ? 'bg-accent' : 'hover:bg-secondary'
                      }`}
                      data-testid={`channel-${channel.id}`}
                    >
                      <Avatar className="w-10 h-10">
                        <AvatarFallback>
                          {channel.name.split(' ').map(n => n[0]).join('')}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium truncate">{channel.name}</p>
                          <span className="text-xs text-muted-foreground">2m</span>
                        </div>
                        <p className="text-xs text-muted-foreground truncate">Last message preview...</p>
                      </div>
                      {Math.random() > 0.7 && (
                        <div className="w-2 h-2 bg-primary rounded-full" />
                      )}
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8">
                    <p className="text-sm text-muted-foreground">No direct messages yet</p>
                    <Button 
                      size="sm" 
                      variant="outline" 
                      className="mt-2" 
                      onClick={() => setIsUserSelectionOpen(true)}
                      data-testid="button-start-dm"
                    >
                      Start a conversation
                    </Button>
                  </div>
                )}
              </div>
            </div>

            {/* Group Channels */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Channels
                </h3>
                <Button size="sm" variant="ghost" data-testid="button-add-channel">
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              <div className="space-y-1">
                {groupChannels.map((channel) => (
                  <div
                    key={channel.id}
                    onClick={() => onChannelSelect(channel.id)}
                    className={`flex items-center space-x-3 p-3 rounded-lg cursor-pointer transition-colors ${
                      selectedChannelId === channel.id ? 'bg-accent' : 'hover:bg-secondary'
                    }`}
                    data-testid={`channel-${channel.id}`}
                  >
                    <div className="w-10 h-10 bg-secondary rounded-lg flex items-center justify-center">
                      <Hash className="w-4 h-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium truncate">{channel.name}</p>
                        <span className="text-xs text-muted-foreground">15m</span>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">Channel description...</p>
                    </div>
                    {Math.random() > 0.5 && (
                      <Badge variant="destructive" className="text-xs">
                        3
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4 space-y-6">
            {/* Quick Stats */}
            <div>
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Today's Overview
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-green-50 dark:bg-green-950 p-3 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-green-600 font-medium">Present</p>
                      <p className="text-lg font-bold text-green-800 dark:text-green-200" data-testid="text-present-count">42</p>
                    </div>
                    <CheckCircle className="w-4 h-4 text-green-600" />
                  </div>
                </div>
                <div className="bg-blue-50 dark:bg-blue-950 p-3 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-blue-600 font-medium">On Leave</p>
                      <p className="text-lg font-bold text-blue-800 dark:text-blue-200" data-testid="text-leave-count">3</p>
                    </div>
                    <CalendarCheck className="w-4 h-4 text-blue-600" />
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div>
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Quick Actions
              </h3>
              <div className="space-y-2">
                <Button variant="secondary" className="w-full justify-start" data-testid="button-add-employee">
                  <UserPlus className="w-4 h-4 mr-3 text-primary" />
                  Add Employee
                </Button>
                <Button variant="secondary" className="w-full justify-start" data-testid="button-attendance-report">
                  <CalendarCheck className="w-4 h-4 mr-3 text-primary" />
                  Attendance Report
                </Button>
                <Button variant="secondary" className="w-full justify-start" data-testid="button-payroll">
                  <DollarSign className="w-4 h-4 mr-3 text-primary" />
                  Payroll
                </Button>
              </div>
            </div>

            {/* Recent Activities */}
            <div>
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Recent Activities
              </h3>
              <div className="space-y-3">
                {recentActivities.map((activity) => (
                  <div key={activity.id} className="flex items-start space-x-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      activity.type === 'approved' ? 'bg-green-100 dark:bg-green-950' : 'bg-blue-100 dark:bg-blue-950'
                    }`}>
                      {activity.type === 'approved' ? (
                        <CheckCircle className="w-4 h-4 text-green-600" />
                      ) : (
                        <UserPlus className="w-4 h-4 text-blue-600" />
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm" data-testid={`text-activity-${activity.id}`}>{activity.message}</p>
                      <p className="text-xs text-muted-foreground">{activity.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* User Directory */}
            <UserDirectory onUserSelect={onUserSelect} />
          </div>
        )}
      </ScrollArea>
      
      {/* User Selection Modal */}
      <UserSelectionModal
        open={isUserSelectionOpen}
        onOpenChange={setIsUserSelectionOpen}
        onUserSelect={onChannelSelect}
      />
    </div>
  );
}
