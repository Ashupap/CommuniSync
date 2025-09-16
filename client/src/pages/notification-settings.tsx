import { ArrowLeft } from 'lucide-react';
import { Link } from 'wouter';
import { Button } from '@/components/ui/button';
import { NotificationPreferences } from '@/components/NotificationPreferences';

export default function NotificationSettings() {
  return (
    <div className="min-h-screen bg-background">
      <div className="border-b">
        <div className="max-w-2xl mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Link href="/">
              <Button variant="ghost" size="sm" data-testid="button-back-home">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to WorkHub
              </Button>
            </Link>
          </div>
        </div>
      </div>
      
      <div className="max-w-2xl mx-auto px-4 py-8">
        <NotificationPreferences />
      </div>
    </div>
  );
}