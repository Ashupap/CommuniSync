import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ConnectionProvider, useConnection } from "@/contexts/ConnectionContext";
import { ServerConnectionModal } from "@/components/ServerConnectionModal";
import { useAuth } from "@/hooks/useAuth";
import Landing from "@/pages/landing";
import Home from "@/pages/home";
import NotificationSettings from "./pages/notification-settings";
import SettingsPage from "@/pages/Settings";
import NotFound from "@/pages/not-found";

function Router() {
  const { isAuthenticated, isLoading } = useAuth();

  return (
    <Switch>
      {isLoading || !isAuthenticated ? (
        <Route path="/" component={Landing} />
      ) : (
        <>
          <Route path="/" component={Home} />
          <Route path="/notifications/settings" component={NotificationSettings} />
          <Route path="/settings" component={SettingsPage} />
          {/* Add more authenticated routes here */}
        </>
      )}
      <Route component={NotFound} />
    </Switch>
  );
}

const AppContent = () => {
  const { serverAddress } = useConnection();

  if (!serverAddress) {
    return <ServerConnectionModal />;
  }

  return (
    <TooltipProvider>
      <Toaster />
      <Router />
    </TooltipProvider>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ConnectionProvider>
        <AppContent />
      </ConnectionProvider>
    </QueryClientProvider>
  );
}

export default App;
