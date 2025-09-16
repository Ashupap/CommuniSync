import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Search, MessageCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { useAuth } from '@/hooks/useAuth';
import { isUnauthorizedError } from '@/lib/authUtils';
import type { User } from '@shared/schema';

interface UserSelectionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUserSelect: (userId: string) => void;
}

export function UserSelectionModal({ open, onOpenChange, onUserSelect }: UserSelectionModalProps) {
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch all users for selection
  const { data: users = [], isLoading } = useQuery<User[]>({
    queryKey: ['/api/users'],
    enabled: open,
    retry: false,
  });

  // Create DM channel mutation
  const createChannelMutation = useMutation({
    mutationFn: (targetUserId: string) => {      
      return apiRequest('/api/channels', 'POST', {
        type: 'direct',
        name: 'Direct Message', // Neutral name - frontend will compute display name per viewer
        targetUserId: targetUserId, // Send target user ID separately
      });
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/channels'] });
      onUserSelect(data.id);
      onOpenChange(false);
      setSearchQuery('');
      toast({
        title: 'Success',
        description: 'Direct message created',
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
        title: 'Error',
        description: 'Failed to create direct message',
        variant: 'destructive',
      });
    },
  });

  const filteredUsers = users.filter(user => 
    user.id !== currentUser?.id && // Exclude current user
    (user.firstName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
     user.lastName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
     user.email?.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleUserSelect = (targetUserId: string) => {
    createChannelMutation.mutate(targetUserId);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Start a Conversation</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          {/* Search Input */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search employees..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
              data-testid="input-user-search"
            />
          </div>

          {/* User List */}
          <ScrollArea className="h-64">
            {isLoading ? (
              <div className="space-y-2">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="h-12 bg-secondary rounded-lg animate-pulse" />
                ))}
              </div>
            ) : filteredUsers.length > 0 ? (
              <div className="space-y-1" data-testid="user-list">
                {filteredUsers.map((user) => {
                  const userInitials = `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`;
                  const fullName = `${user.firstName || ''} ${user.lastName || ''}`.trim();
                  
                  return (
                    <div
                      key={user.id}
                      onClick={() => handleUserSelect(user.id)}
                      className="flex items-center space-x-3 p-3 rounded-lg cursor-pointer hover:bg-secondary transition-colors"
                      data-testid={`user-list-item-${user.id}`}
                    >
                      <Avatar className="w-10 h-10">
                        <AvatarFallback>{userInitials || 'U'}</AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate" data-testid={`user-name-${user.id}`}>
                          {fullName || user.email || 'Unknown User'}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {user.email}
                        </p>
                        {user.department && (
                          <p className="text-xs text-muted-foreground truncate">
                            {user.department}
                          </p>
                        )}
                      </div>
                      <MessageCircle className="w-4 h-4 text-muted-foreground" />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-sm text-muted-foreground" data-testid="text-no-users-found">
                  {searchQuery ? 'No employees found' : 'No employees available'}
                </p>
              </div>
            )}
          </ScrollArea>

          {/* Cancel Button */}
          <div className="flex justify-end">
            <Button 
              variant="outline" 
              onClick={() => onOpenChange(false)}
              data-testid="button-cancel-user-selection"
            >
              Cancel
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}