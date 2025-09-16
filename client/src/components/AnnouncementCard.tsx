import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Pin, AlertTriangle, Info, Zap } from 'lucide-react';

interface AnnouncementCardProps {
  announcement: any;
}

export function AnnouncementCard({ announcement }: AnnouncementCardProps) {
  const getPriorityIcon = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return <AlertTriangle className="w-4 h-4 text-red-600" />;
      case 'high':
        return <Zap className="w-4 h-4 text-orange-600" />;
      case 'medium':
        return <Info className="w-4 h-4 text-blue-600" />;
      default:
        return <Info className="w-4 h-4 text-gray-600" />;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return 'bg-red-50 border-red-200 dark:bg-red-950 dark:border-red-800';
      case 'high':
        return 'bg-orange-50 border-orange-200 dark:bg-orange-950 dark:border-orange-800';
      case 'medium':
        return 'bg-blue-50 border-blue-200 dark:bg-blue-950 dark:border-blue-800';
      default:
        return 'bg-gray-50 border-gray-200 dark:bg-gray-950 dark:border-gray-800';
    }
  };

  const formatTime = (timestamp: string) => {
    const now = new Date();
    const created = new Date(timestamp);
    const diffInMinutes = Math.floor((now.getTime() - created.getTime()) / (1000 * 60));
    
    if (diffInMinutes < 60) {
      return `${diffInMinutes}m ago`;
    } else if (diffInMinutes < 1440) {
      return `${Math.floor(diffInMinutes / 60)}h ago`;
    } else {
      return `${Math.floor(diffInMinutes / 1440)}d ago`;
    }
  };

  return (
    <Card className={`border rounded-lg p-3 ${getPriorityColor(announcement.priority)}`}>
      <CardContent className="p-0">
        <div className="flex items-start space-x-3">
          <div className="flex-shrink-0">
            {getPriorityIcon(announcement.priority)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center space-x-2 mb-1">
                  <p className="text-sm font-medium text-foreground" data-testid={`announcement-title-${announcement.id}`}>
                    {announcement.title}
                  </p>
                  {announcement.isPinned && (
                    <Pin className="w-3 h-3 text-yellow-600" />
                  )}
                  <Badge 
                    variant={announcement.priority === 'urgent' ? 'destructive' : 'secondary'}
                    className="text-xs"
                    data-testid={`announcement-priority-${announcement.id}`}
                  >
                    {announcement.priority}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground mb-2 line-clamp-2" data-testid={`announcement-content-${announcement.id}`}>
                  {announcement.content}
                </p>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground" data-testid={`announcement-time-${announcement.id}`}>
                    {formatTime(announcement.createdAt)}
                  </span>
                  <div className="flex items-center space-x-1">
                    <Avatar className="w-4 h-4">
                      <AvatarFallback className="text-xs">
                        {announcement.author?.firstName?.[0] || 'A'}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-xs text-muted-foreground">
                      {announcement.author?.firstName} {announcement.author?.lastName}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
