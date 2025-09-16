import { useQuery } from '@tanstack/react-query';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { isUnauthorizedError } from '@/lib/authUtils';
import { 
  CalendarPlus, 
  FileText, 
  Clock, 
  CheckCircle,
  User,
  Calendar,
  MapPin,
  Building
} from 'lucide-react';

interface RightSidebarProps {
  userId: string;
}

export function RightSidebar({ userId }: RightSidebarProps) {
  const { toast } = useToast();

  // Fetch user details
  const { data: selectedUser } = useQuery({
    queryKey: ['/api/users', userId],
    enabled: !!userId,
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

  // Fetch user's leave requests
  const { data: leaveRequests = [] } = useQuery({
    queryKey: ['/api/leave-requests', { employee_id: userId }],
    enabled: !!userId,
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

  if (!selectedUser) {
    return (
      <div className="h-full bg-card border-l border-border flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading user details...</p>
        </div>
      </div>
    );
  }

  const userInitials = `${selectedUser.firstName?.[0] || ''}${selectedUser.lastName?.[0] || ''}`;
  const fullName = `${selectedUser.firstName || ''} ${selectedUser.lastName || ''}`.trim();

  // Mock data for demo purposes (in real app, this would come from API)
  const attendanceStats = {
    present: 22,
    absent: 1,
    totalDays: 23
  };

  const leaveBalance = {
    annual: { used: 6, total: 24 },
    sick: { used: 3, total: 12 },
  };

  const recentActions = [
    { id: 1, type: 'approved', message: 'Leave approved', time: 'Just now' },
    { id: 2, type: 'payslip', message: 'Payslip generated', time: '2 days ago' },
  ];

  return (
    <div className="h-full flex flex-col bg-card border-l border-border">
      {/* Profile Header */}
      <div className="p-6 border-b border-border">
        <div className="text-center">
          <Avatar className="w-20 h-20 mx-auto mb-4">
            <AvatarImage src={selectedUser.profileImageUrl} />
            <AvatarFallback className="text-2xl font-medium">
              {userInitials}
            </AvatarFallback>
          </Avatar>
          <h3 className="text-lg font-semibold" data-testid="text-user-name">{fullName}</h3>
          <p className="text-sm text-muted-foreground" data-testid="text-user-position">
            {selectedUser.position || 'Employee'}
          </p>
          <div className="flex items-center justify-center space-x-1 mt-2">
            <span className="w-2 h-2 bg-green-500 rounded-full"></span>
            <span className="text-xs text-muted-foreground">Active now</span>
          </div>
        </div>
      </div>

      <ScrollArea className="flex-1 p-6">
        <div className="space-y-6">
          {/* Employee Details */}
          <div>
            <h4 className="text-sm font-semibold mb-3 flex items-center">
              <User className="w-4 h-4 mr-2" />
              Employee Details
            </h4>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Employee ID</span>
                <span className="text-sm font-medium" data-testid="text-employee-id">
                  {selectedUser.employeeId || 'N/A'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Department</span>
                <span className="text-sm font-medium" data-testid="text-department">
                  {selectedUser.department || 'N/A'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Join Date</span>
                <span className="text-sm font-medium" data-testid="text-join-date">
                  {selectedUser.joinDate ? new Date(selectedUser.joinDate).toLocaleDateString() : 'N/A'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Role</span>
                <Badge variant="secondary" data-testid="badge-role">
                  {selectedUser.role}
                </Badge>
              </div>
            </div>
          </div>

          <Separator />

          {/* Attendance Summary */}
          <div>
            <h4 className="text-sm font-semibold mb-3 flex items-center">
              <Calendar className="w-4 h-4 mr-2" />
              This Month
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-green-50 dark:bg-green-950 p-3 rounded-lg text-center">
                <p className="text-lg font-bold text-green-800 dark:text-green-200" data-testid="text-present-days">
                  {attendanceStats.present}
                </p>
                <p className="text-xs text-green-600">Present</p>
              </div>
              <div className="bg-red-50 dark:bg-red-950 p-3 rounded-lg text-center">
                <p className="text-lg font-bold text-red-800 dark:text-red-200" data-testid="text-absent-days">
                  {attendanceStats.absent}
                </p>
                <p className="text-xs text-red-600">Absent</p>
              </div>
            </div>
          </div>

          <Separator />

          {/* Leave Balance */}
          <div>
            <h4 className="text-sm font-semibold mb-3 flex items-center">
              <CalendarPlus className="w-4 h-4 mr-2" />
              Leave Balance
            </h4>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm text-muted-foreground">Annual Leave</span>
                  <span className="text-sm font-medium" data-testid="text-annual-leave">
                    {leaveBalance.annual.total - leaveBalance.annual.used}/{leaveBalance.annual.total}
                  </span>
                </div>
                <Progress 
                  value={(leaveBalance.annual.used / leaveBalance.annual.total) * 100} 
                  className="h-2"
                />
              </div>
              <div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm text-muted-foreground">Sick Leave</span>
                  <span className="text-sm font-medium" data-testid="text-sick-leave">
                    {leaveBalance.sick.total - leaveBalance.sick.used}/{leaveBalance.sick.total}
                  </span>
                </div>
                <Progress 
                  value={(leaveBalance.sick.used / leaveBalance.sick.total) * 100} 
                  className="h-2"
                />
              </div>
            </div>
          </div>

          <Separator />

          {/* Recent HR Actions */}
          <div>
            <h4 className="text-sm font-semibold mb-3 flex items-center">
              <Clock className="w-4 h-4 mr-2" />
              Recent Actions
            </h4>
            <div className="space-y-3">
              {recentActions.map((action) => (
                <div key={action.id} className="flex items-start space-x-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                    action.type === 'approved' ? 'bg-green-100 dark:bg-green-950' : 'bg-blue-100 dark:bg-blue-950'
                  }`}>
                    {action.type === 'approved' ? (
                      <CheckCircle className="w-4 h-4 text-green-600" />
                    ) : (
                      <FileText className="w-4 h-4 text-blue-600" />
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm" data-testid={`text-action-${action.id}`}>{action.message}</p>
                    <p className="text-xs text-muted-foreground">{action.time}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <Separator />

          {/* Quick HR Actions */}
          <div>
            <h4 className="text-sm font-semibold mb-3">Quick Actions</h4>
            <div className="space-y-2">
              <Button variant="secondary" size="sm" className="w-full justify-start" data-testid="button-request-leave">
                <CalendarPlus className="w-4 h-4 mr-3 text-primary" />
                Request Leave
              </Button>
              <Button variant="secondary" size="sm" className="w-full justify-start" data-testid="button-view-payslip">
                <FileText className="w-4 h-4 mr-3 text-primary" />
                View Payslip
              </Button>
              <Button variant="secondary" size="sm" className="w-full justify-start" data-testid="button-check-attendance">
                <Clock className="w-4 h-4 mr-3 text-primary" />
                Check Attendance
              </Button>
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
