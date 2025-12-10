import React, { useState } from 'react';
import { getServerAddress, setServerAddress, isValidServerAddress } from '@/lib/serverUtils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';

const SettingsPage = () => {
  const { toast } = useToast();
  const [address, setAddress] = useState(getServerAddress() || '');
  const [error, setError] = useState('');

  const handleSave = () => {
    if (isValidServerAddress(address)) {
      setServerAddress(address);
      setError('');
      toast({
        title: 'Settings Saved',
        description: 'The server address has been updated. Please refresh the application for changes to take effect.',
      });
    } else {
      setError('Invalid server address format. Please use http://hostname:port or https://hostname:port');
    }
  };

  return (
    <div className="p-4 md:p-8">
      <h1 className="text-2xl font-bold mb-4">Settings</h1>
      <div className="max-w-md space-y-4">
        <div>
          <label htmlFor="server-address" className="block text-sm font-medium mb-1">
            Server Address
          </label>
          <Input
            id="server-address"
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="e.g., http://localhost:5000"
          />
          {error && <p className="text-red-500 text-sm mt-1">{error}</p>}
        </div>
        <Button onClick={handleSave}>Save and Refresh</Button>
      </div>
    </div>
  );
};

export default SettingsPage;
