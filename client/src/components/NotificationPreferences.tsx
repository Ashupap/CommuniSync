import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Bell, BellOff, Moon, Filter, Volume2, Mail, Monitor } from 'lucide-react';
import { useNotifications } from '@/hooks/useNotifications';

export function NotificationPreferences() {
  const {
    preferences,
    updatePreferences,
    isUpdatingPreferences,
    preferencesLoading,
    permission,
  } = useNotifications();

  const [formData, setFormData] = useState({
    emailNotifications: true,
    pushNotifications: true,
    desktopNotifications: true,
    soundNotifications: true,
    directMessages: true,
    channelMessages: false,
    mentions: true,
    reactions: true,
    announcements: true,
    focusMode: false,
    focusStartTime: '',
    focusEndTime: '',
    priorityFilter: 'all' as 'all' | 'high' | 'urgent',
  });

  // Update form data when preferences are loaded
  useEffect(() => {
    if (preferences) {
      setFormData({
        emailNotifications: preferences.emailNotifications ?? true,
        pushNotifications: preferences.pushNotifications ?? true,
        desktopNotifications: preferences.desktopNotifications ?? true,
        soundNotifications: preferences.soundNotifications ?? true,
        directMessages: preferences.directMessages ?? true,
        channelMessages: preferences.channelMessages ?? false,
        mentions: preferences.mentions ?? true,
        reactions: preferences.reactions ?? true,
        announcements: preferences.announcements ?? true,
        focusMode: preferences.focusMode ?? false,
        focusStartTime: preferences.focusStartTime ?? '',
        focusEndTime: preferences.focusEndTime ?? '',
        priorityFilter: preferences.priorityFilter ?? 'all',
      });
    }
  }, [preferences]);

  const handleSave = () => {
    updatePreferences(formData);
  };

  const handleReset = () => {
    if (preferences) {
      setFormData({
        emailNotifications: preferences.emailNotifications ?? true,
        pushNotifications: preferences.pushNotifications ?? true,
        desktopNotifications: preferences.desktopNotifications ?? true,
        soundNotifications: preferences.soundNotifications ?? true,
        directMessages: preferences.directMessages ?? true,
        channelMessages: preferences.channelMessages ?? false,
        mentions: preferences.mentions ?? true,
        reactions: preferences.reactions ?? true,
        announcements: preferences.announcements ?? true,
        focusMode: preferences.focusMode ?? false,
        focusStartTime: preferences.focusStartTime ?? '',
        focusEndTime: preferences.focusEndTime ?? '',
        priorityFilter: preferences.priorityFilter ?? 'all',
      });
    }
  };

  const requestNotificationPermission = async () => {
    if ('Notification' in window) {
      await Notification.requestPermission();
    }
  };

  if (preferencesLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-sm text-muted-foreground">Loading preferences...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="space-y-2">
        <h2 className="text-2xl font-bold tracking-tight">Notification Preferences</h2>
        <p className="text-muted-foreground">
          Customize how and when you receive notifications from WorkHub.
        </p>
      </div>

      {/* Browser Notification Permission */}
      {permission !== 'granted' && (
        <Card className="border-yellow-200 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-950">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-yellow-800 dark:text-yellow-200">
              <Bell className="w-5 h-5" />
              Browser Notifications Disabled
            </CardTitle>
            <CardDescription className="text-yellow-700 dark:text-yellow-300">
              Enable browser notifications to receive real-time alerts even when the app is closed.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={requestNotificationPermission}
              variant="outline"
              data-testid="button-enable-notifications"
            >
              Enable Notifications
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Delivery Methods */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="w-5 h-5" />
            Delivery Methods
          </CardTitle>
          <CardDescription>
            Choose how you want to receive notifications.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Monitor className="w-4 h-4 text-muted-foreground" />
              <div>
                <Label htmlFor="desktop-notifications">Desktop Notifications</Label>
                <p className="text-sm text-muted-foreground">Show notifications on your desktop</p>
              </div>
            </div>
            <Switch
              id="desktop-notifications"
              checked={formData.desktopNotifications}
              onCheckedChange={(checked) => 
                setFormData(prev => ({ ...prev, desktopNotifications: checked }))
              }
              disabled={permission !== 'granted'}
              data-testid="switch-desktop-notifications"
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Mail className="w-4 h-4 text-muted-foreground" />
              <div>
                <Label htmlFor="email-notifications">Email Notifications</Label>
                <p className="text-sm text-muted-foreground">Receive notifications via email</p>
              </div>
            </div>
            <Switch
              id="email-notifications"
              checked={formData.emailNotifications}
              onCheckedChange={(checked) => 
                setFormData(prev => ({ ...prev, emailNotifications: checked }))
              }
              data-testid="switch-email-notifications"
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Volume2 className="w-4 h-4 text-muted-foreground" />
              <div>
                <Label htmlFor="sound-notifications">Sound Notifications</Label>
                <p className="text-sm text-muted-foreground">Play sound when notifications arrive</p>
              </div>
            </div>
            <Switch
              id="sound-notifications"
              checked={formData.soundNotifications}
              onCheckedChange={(checked) => 
                setFormData(prev => ({ ...prev, soundNotifications: checked }))
              }
              data-testid="switch-sound-notifications"
            />
          </div>
        </CardContent>
      </Card>

      {/* Notification Types */}
      <Card>
        <CardHeader>
          <CardTitle>What to Notify</CardTitle>
          <CardDescription>
            Select the types of activities you want to be notified about.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="direct-messages">Direct Messages</Label>
              <p className="text-sm text-muted-foreground">Messages sent directly to you</p>
            </div>
            <Switch
              id="direct-messages"
              checked={formData.directMessages}
              onCheckedChange={(checked) => 
                setFormData(prev => ({ ...prev, directMessages: checked }))
              }
              data-testid="switch-direct-messages"
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="channel-messages">Channel Messages</Label>
              <p className="text-sm text-muted-foreground">All messages in channels you're part of</p>
            </div>
            <Switch
              id="channel-messages"
              checked={formData.channelMessages}
              onCheckedChange={(checked) => 
                setFormData(prev => ({ ...prev, channelMessages: checked }))
              }
              data-testid="switch-channel-messages"
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="mentions">Mentions</Label>
              <p className="text-sm text-muted-foreground">When someone mentions you</p>
            </div>
            <Switch
              id="mentions"
              checked={formData.mentions}
              onCheckedChange={(checked) => 
                setFormData(prev => ({ ...prev, mentions: checked }))
              }
              data-testid="switch-mentions"
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="reactions">Reactions</Label>
              <p className="text-sm text-muted-foreground">When someone reacts to your messages</p>
            </div>
            <Switch
              id="reactions"
              checked={formData.reactions}
              onCheckedChange={(checked) => 
                setFormData(prev => ({ ...prev, reactions: checked }))
              }
              data-testid="switch-reactions"
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="announcements">Announcements</Label>
              <p className="text-sm text-muted-foreground">Important company announcements</p>
            </div>
            <Switch
              id="announcements"
              checked={formData.announcements}
              onCheckedChange={(checked) => 
                setFormData(prev => ({ ...prev, announcements: checked }))
              }
              data-testid="switch-announcements"
            />
          </div>
        </CardContent>
      </Card>

      {/* Priority Filter */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="w-5 h-5" />
            Priority Filter
          </CardTitle>
          <CardDescription>
            Control which priority notifications you receive.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <Label htmlFor="priority-filter">Minimum Priority Level</Label>
            <Select
              value={formData.priorityFilter}
              onValueChange={(value: 'all' | 'high' | 'urgent') => 
                setFormData(prev => ({ ...prev, priorityFilter: value }))
              }
            >
              <SelectTrigger data-testid="select-priority-filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All notifications</SelectItem>
                <SelectItem value="high">High and urgent only</SelectItem>
                <SelectItem value="urgent">Urgent only</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">
              Only notifications at or above this priority level will be shown.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Focus Mode */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Moon className="w-5 h-5" />
            Focus Mode
          </CardTitle>
          <CardDescription>
            Temporarily disable notifications during focused work periods.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="focus-mode">Enable Focus Mode</Label>
              <p className="text-sm text-muted-foreground">
                {formData.focusMode ? 'Notifications are paused' : 'Normal notification delivery'}
              </p>
            </div>
            <Switch
              id="focus-mode"
              checked={formData.focusMode}
              onCheckedChange={(checked) => 
                setFormData(prev => ({ ...prev, focusMode: checked }))
              }
              data-testid="switch-focus-mode"
            />
          </div>

          {formData.focusMode && (
            <div className="space-y-4 pl-4 border-l-2 border-muted">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="focus-start">Start Time</Label>
                  <Input
                    id="focus-start"
                    type="time"
                    value={formData.focusStartTime}
                    onChange={(e) => 
                      setFormData(prev => ({ ...prev, focusStartTime: e.target.value }))
                    }
                    data-testid="input-focus-start-time"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="focus-end">End Time</Label>
                  <Input
                    id="focus-end"
                    type="time"
                    value={formData.focusEndTime}
                    onChange={(e) => 
                      setFormData(prev => ({ ...prev, focusEndTime: e.target.value }))
                    }
                    data-testid="input-focus-end-time"
                  />
                </div>
              </div>
              <p className="text-sm text-muted-foreground">
                Leave times empty to enable focus mode indefinitely.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <Separator />

      {/* Action Buttons */}
      <div className="flex justify-between">
        <Button
          variant="outline"
          onClick={handleReset}
          disabled={isUpdatingPreferences}
          data-testid="button-reset-preferences"
        >
          Reset
        </Button>
        <Button
          onClick={handleSave}
          disabled={isUpdatingPreferences}
          data-testid="button-save-preferences"
        >
          {isUpdatingPreferences ? 'Saving...' : 'Save Preferences'}
        </Button>
      </div>
    </div>
  );
}