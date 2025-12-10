import React, { useState } from 'react';
import { useConnection } from '@/contexts/ConnectionContext';
import { isValidServerAddress, setServerAddress } from '@/lib/serverUtils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';

export const ServerConnectionModal = () => {
  const { setServerAddress: setAddressInContext } = useConnection();
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');

  const handleConnect = () => {
    if (isValidServerAddress(address)) {
      setServerAddress(address); // Save to localStorage
      setAddressInContext(address); // Update context
      setError('');
    } else {
      setError('Invalid address format. Please use http://hostname:port');
    }
  };

  return (
    <Dialog open={true}>
      <DialogContent className="sm:max-w-[425px]" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Connect to Server</DialogTitle>
          <DialogDescription>
            Please enter the address of the CommuniSync server to connect.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <label htmlFor="server-address" className="text-right col-span-1">
              Address
            </label>
            <Input
              id="server-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="http://localhost:5000"
              className="col-span-3"
            />
          </div>
          {error && <p className="text-red-500 text-sm col-span-4 text-center">{error}</p>}
        </div>
        <DialogFooter>
          <Button onClick={handleConnect}>Connect</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
