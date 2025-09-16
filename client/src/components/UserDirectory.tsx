import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { isUnauthorizedError } from '@/lib/authUtils';
import { Search, Users } from 'lucide-react';

interface UserDirectoryProps {
  onUserSelect: (userId: string) => void;
}

export function UserDirectory({ onUserSelect }: UserDirectoryProps) {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');

  // Search users
  const { data: users = [], isLoading } = useQuery({
    queryKey: ['/api/users/search', { q: searchQuery }],
    enabled: searchQuery.length > 2,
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

  return (
    <div>
      <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3 flex items-center">
        <Users className="w-3 h-3 mr-2" />
        Employee Directory
      </h3>
      
      {/* Search Input */}
      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search employees..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10 text-sm"
          data-testid="input-search-employees"
        />
      </div>

      {/* Search Results */}
      {searchQuery.length > 2 && (
        <div className="space-y-2">
          {isLoading ? (
            <div className="space-y-2">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="flex items-center space-x-3 p-2">
                  <div className="w-8 h-8 bg-secondary rounded-full animate-pulse" />
                  <div className="flex-1">
                    <div className="h-3 bg-secondary rounded animate-pulse mb-1" />
                    <div className="h-2 bg-secondary rounded animate-pulse w-20" />
                  </div>
                </div>
              ))}
            </div>
          ) : users.length > 0 ? (
            users.map((user) => (
              <div
                key={user.id}
                onClick={() => onUserSelect(user.id)}
                className="flex items-center space-x-3 p-2 hover:bg-secondary rounded-lg cursor-pointer transition-colors"
                data-testid={`user-${user.id}`}
              >
                <Avatar className="w-8 h-8">
                  <AvatarImage src={user.profileImageUrl} />
                  <AvatarFallback>
                    {user.firstName?.[0]}{user.lastName?.[0]}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">
                    {user.firstName} {user.lastName}
                  </p>
                  <div className="flex items-center space-x-2">
                    <p className="text-xs text-muted-foreground truncate">
                      {user.position || user.department}
                    </p>
                    <Badge variant="secondary" className="text-xs">
                      {user.role}
                    </Badge>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-4">
              <p className="text-sm text-muted-foreground">No employees found</p>
            </div>
          )}
        </div>
      )}

      {searchQuery.length <= 2 && (
        <div className="text-center py-4">
          <p className="text-xs text-muted-foreground">
            Type at least 3 characters to search
          </p>
        </div>
      )}
    </div>
  );
}
