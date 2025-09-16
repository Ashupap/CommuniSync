import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MessageCircle, Users, Calendar, FileText, Zap, Shield } from "lucide-react";
import { AuthForms } from "@/components/AuthForms";

export default function Landing() {
  const [showAuth, setShowAuth] = useState(false);

  const handleAuthSuccess = () => {
    // Refresh the page to trigger re-authentication check
    window.location.reload();
  };

  if (showAuth) {
    return <AuthForms onAuthSuccess={handleAuthSuccess} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      {/* Header */}
      <header className="container mx-auto px-4 py-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
              <MessageCircle className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">WorkHub</h1>
              <p className="text-sm text-muted-foreground">Communication & HRMS Platform</p>
            </div>
          </div>
          <Button 
            onClick={() => setShowAuth(true)}
            className="bg-primary hover:bg-primary/90"
            data-testid="button-login"
          >
            Sign In
          </Button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="container mx-auto px-4 py-20 text-center">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-5xl md:text-6xl font-bold text-foreground mb-6">
            Streamline Your Workplace
            <span className="text-primary"> Communication</span>
          </h1>
          <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
            Integrate team chat, file sharing, announcements, and HR management in one powerful platform. 
            Built for modern teams who value efficiency and collaboration.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button 
              size="lg" 
              onClick={() => setShowAuth(true)}
              className="text-lg px-8 py-6"
              data-testid="button-get-started"
            >
              Get Started
            </Button>
            <Button 
              size="lg" 
              variant="outline" 
              className="text-lg px-8 py-6"
              data-testid="button-learn-more"
            >
              Learn More
            </Button>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="container mx-auto px-4 py-20">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
            Everything You Need in One Platform
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            From real-time messaging to HR management, WorkHub brings all your workplace tools together.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          {/* Real-time Chat */}
          <Card className="hover:shadow-lg transition-shadow">
            <CardContent className="p-6">
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                <MessageCircle className="w-6 h-6 text-blue-600" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Real-time Messaging</h3>
              <p className="text-muted-foreground mb-4">
                Instant 1:1 and group messaging with thread support, emoji reactions, and message pinning.
              </p>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Thread conversations</li>
                <li>• File sharing & previews</li>
                <li>• Priority alerts</li>
              </ul>
            </CardContent>
          </Card>

          {/* HR Management */}
          <Card className="hover:shadow-lg transition-shadow">
            <CardContent className="p-6">
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-4">
                <Users className="w-6 h-6 text-green-600" />
              </div>
              <h3 className="text-xl font-semibold mb-2">HR Management</h3>
              <p className="text-muted-foreground mb-4">
                Complete HRMS with employee profiles, attendance tracking, and leave management.
              </p>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Employee directory</li>
                <li>• Leave requests</li>
                <li>• Attendance tracking</li>
              </ul>
            </CardContent>
          </Card>

          {/* Announcements */}
          <Card className="hover:shadow-lg transition-shadow">
            <CardContent className="p-6">
              <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mb-4">
                <Calendar className="w-6 h-6 text-purple-600" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Smart Announcements</h3>
              <p className="text-muted-foreground mb-4">
                Targeted announcements with rich media support and role-based distribution.
              </p>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Rich text & media</li>
                <li>• Role-based targeting</li>
                <li>• Priority levels</li>
              </ul>
            </CardContent>
          </Card>

          {/* File Sharing */}
          <Card className="hover:shadow-lg transition-shadow">
            <CardContent className="p-6">
              <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center mb-4">
                <FileText className="w-6 h-6 text-orange-600" />
              </div>
              <h3 className="text-xl font-semibold mb-2">File & Media Sharing</h3>
              <p className="text-muted-foreground mb-4">
                Secure file sharing with inline previews for documents, images, and videos.
              </p>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Inline previews</li>
                <li>• Version control</li>
                <li>• Access permissions</li>
              </ul>
            </CardContent>
          </Card>

          {/* Smart Notifications */}
          <Card className="hover:shadow-lg transition-shadow">
            <CardContent className="p-6">
              <div className="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center mb-4">
                <Zap className="w-6 h-6 text-yellow-600" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Smart Notifications</h3>
              <p className="text-muted-foreground mb-4">
                Intelligent notification system with priority alerts and focus mode.
              </p>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Priority filtering</li>
                <li>• Focus mode</li>
                <li>• Digest summaries</li>
              </ul>
            </CardContent>
          </Card>

          {/* Security */}
          <Card className="hover:shadow-lg transition-shadow">
            <CardContent className="p-6">
              <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center mb-4">
                <Shield className="w-6 h-6 text-red-600" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Enterprise Security</h3>
              <p className="text-muted-foreground mb-4">
                Role-based access control with end-to-end encryption for secure communication.
              </p>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Role-based access</li>
                <li>• Data encryption</li>
                <li>• Audit logs</li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* CTA Section */}
      <section className="bg-primary text-primary-foreground py-20">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Ready to Transform Your Workplace?
          </h2>
          <p className="text-lg mb-8 opacity-90 max-w-2xl mx-auto">
            Join thousands of teams already using WorkHub to improve communication and streamline HR processes.
          </p>
          <Button 
            size="lg" 
            variant="secondary"
            onClick={() => setShowAuth(true)}
            className="text-lg px-8 py-6"
            data-testid="button-start-free"
          >
            Start Free Today
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="container mx-auto px-4 py-8 border-t">
        <div className="text-center text-muted-foreground">
          <p>&copy; 2024 WorkHub. Built for modern teams.</p>
        </div>
      </footer>
    </div>
  );
}
