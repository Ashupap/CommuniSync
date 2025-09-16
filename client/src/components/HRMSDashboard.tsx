import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { insertAnnouncementSchema } from '@shared/schema';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { isUnauthorizedError } from '@/lib/authUtils';
import { Plus, Users, Calendar, Bell, TrendingUp } from 'lucide-react';
import type { z } from 'zod';
import type { Announcement, LeaveRequest } from '@shared/schema';

export function HRMSDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isCreateAnnouncementOpen, setIsCreateAnnouncementOpen] = useState(false);

  // Fetch announcements
  const { data: announcements = [], isLoading: announcementsLoading } = useQuery<Announcement[]>({
    queryKey: ['/api/announcements'],
    retry: false,
  });

  // Fetch leave requests (for managers/admins)
  const { data: leaveRequests = [] } = useQuery<LeaveRequest[]>({
    queryKey: ['/api/leave-requests'],
    enabled: user?.role === 'admin' || user?.role === 'manager',
    retry: false,
  });

  // Create announcement form
  const form = useForm<z.infer<typeof insertAnnouncementSchema>>({
    resolver: zodResolver(insertAnnouncementSchema),
    defaultValues: {
      title: '',
      content: '',
      priority: 'medium',
      isPinned: false,
    },
  });

  // Create announcement mutation
  const createAnnouncementMutation = useMutation({
    mutationFn: (data: z.infer<typeof insertAnnouncementSchema>) =>
      apiRequest('/api/announcements', 'POST', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/announcements'] });
      setIsCreateAnnouncementOpen(false);
      form.reset();
      toast({
        title: 'Success',
        description: 'Announcement created successfully',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error',
        description: 'Failed to create announcement',
        variant: 'destructive',
      });
    },
  });

  const onSubmitAnnouncement = (data: z.infer<typeof insertAnnouncementSchema>) => {
    createAnnouncementMutation.mutate({
      ...data,
      authorId: user?.id,
    });
  };

  const getPriorityColor = (priority: string | null | undefined) => {
    switch (priority) {
      case 'urgent': return 'destructive';
      case 'high': return 'default';
      case 'medium': return 'secondary';
      case 'low': return 'outline';
      default: return 'secondary';
    }
  };

  const canCreateAnnouncements = user?.role === 'admin' || user?.role === 'manager';

  return (
    <div className="h-full flex flex-col bg-background" data-testid="hrms-dashboard">
      {/* Header */}
      <div className="p-6 border-b border-border">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold" data-testid="text-hrms-title">HRMS Dashboard</h1>
            <p className="text-muted-foreground">Human Resources Management System</p>
          </div>
          {canCreateAnnouncements && (
            <Dialog open={isCreateAnnouncementOpen} onOpenChange={setIsCreateAnnouncementOpen}>
              <DialogTrigger asChild>
                <Button data-testid="button-new-announcement">
                  <Plus className="w-4 h-4 mr-2" />
                  New Announcement
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create New Announcement</DialogTitle>
                </DialogHeader>
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmitAnnouncement)} className="space-y-4">
                    <FormField
                      control={form.control}
                      name="title"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Title</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter announcement title" {...field} data-testid="input-announcement-title" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="content"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Content</FormLabel>
                          <FormControl>
                            <Textarea placeholder="Enter announcement content" {...field} data-testid="textarea-announcement-content" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="priority"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Priority</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-announcement-priority">
                                <SelectValue placeholder="Select priority" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="low">Low</SelectItem>
                              <SelectItem value="medium">Medium</SelectItem>
                              <SelectItem value="high">High</SelectItem>
                              <SelectItem value="urgent">Urgent</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div className="flex justify-end space-x-2">
                      <Button type="button" variant="outline" onClick={() => setIsCreateAnnouncementOpen(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" disabled={createAnnouncementMutation.isPending} data-testid="button-submit-announcement">
                        {createAnnouncementMutation.isPending ? 'Creating...' : 'Create Announcement'}
                      </Button>
                    </div>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 p-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          {/* Quick Stats */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Employees</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid="stat-total-employees">42</div>
              <p className="text-xs text-muted-foreground">+2 from last month</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">On Leave</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid="stat-on-leave">3</div>
              <p className="text-xs text-muted-foreground">Active leave requests</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Announcements</CardTitle>
              <Bell className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid="stat-announcements">{announcements.length}</div>
              <p className="text-xs text-muted-foreground">Active announcements</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent Announcements */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="w-5 h-5" />
                Recent Announcements
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-64">
                {announcementsLoading ? (
                  <div className="text-center py-4">Loading announcements...</div>
                ) : announcements.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground" data-testid="text-no-announcements">
                    No announcements yet
                  </div>
                ) : (
                  <div className="space-y-3" data-testid="list-announcements">
                    {announcements.map((announcement) => (
                      <div key={announcement.id} className="p-3 border rounded-lg">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <h4 className="font-medium" data-testid={`text-announcement-title-${announcement.id}`}>
                              {announcement.title}
                            </h4>
                            <p className="text-sm text-muted-foreground mt-1" data-testid={`text-announcement-content-${announcement.id}`}>
                              {announcement.content}
                            </p>
                          </div>
                          <Badge variant={getPriorityColor(announcement.priority)} data-testid={`badge-announcement-priority-${announcement.id}`}>
                            {announcement.priority}
                          </Badge>
                        </div>
                        {announcement.isPinned && (
                          <Badge variant="outline" className="mt-2">Pinned</Badge>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Pending Leave Requests (Admin/Manager only) */}
          {(user?.role === 'admin' || user?.role === 'manager') && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5" />
                  Pending Leave Requests
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-64">
                  {leaveRequests.filter(req => req.status === 'pending').length === 0 ? (
                    <div className="text-center py-4 text-muted-foreground" data-testid="text-no-pending-requests">
                      No pending requests
                    </div>
                  ) : (
                    <div className="space-y-3" data-testid="list-pending-requests">
                      {leaveRequests
                        .filter(req => req.status === 'pending')
                        .map((request) => (
                          <div key={request.id} className="p-3 border rounded-lg">
                            <div className="flex items-center justify-between">
                              <div>
                                <h4 className="font-medium">{request.leaveType} Leave</h4>
                                <p className="text-sm text-muted-foreground">
                                  {new Date(request.startDate).toLocaleDateString()} - {new Date(request.endDate).toLocaleDateString()}
                                </p>
                              </div>
                              <Badge>Pending</Badge>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}