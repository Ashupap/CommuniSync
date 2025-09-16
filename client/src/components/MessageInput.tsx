import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ObjectUploader } from './ObjectUploader';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { 
  Paperclip, 
  Send, 
  Smile,
  CalendarCheck,
  Users,
  DollarSign
} from 'lucide-react';

interface MessageInputProps {
  onSendMessage: (
    content: string, 
    messageType?: string,
    fileMetadata?: {
      filePath?: string;
      fileName: string;
      fileSize?: number;
    }
  ) => void;
  disabled?: boolean;
  channelId?: string; // Add channel ID to context
}

export function MessageInput({ onSendMessage, disabled, channelId }: MessageInputProps) {
  const [message, setMessage] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || disabled) return;
    
    onSendMessage(message.trim());
    setMessage('');
    inputRef.current?.focus();
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleFileUpload = async () => {
    try {
      const response = await apiRequest('POST', '/api/objects/upload');
      const data = await response.json();
      return {
        method: 'PUT' as const,
        url: data.uploadURL,
      };
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to prepare file upload",
        variant: "destructive",
      });
      throw error;
    }
  };

  const handleUploadComplete = async (result: any) => {
    try {
      setIsUploading(true);
      
      if (result.successful && result.successful.length > 0) {
        const uploadedFile = result.successful[0];
        
        // Set file ACL policy and get object path
        const aclResponse = await apiRequest('PUT', '/api/files', {
          fileURL: uploadedFile.uploadURL,
          channelId: channelId, // Include channel context for access control
        });
        const aclData = await aclResponse.json();

        // Send file message with metadata
        const fileName = uploadedFile.name || 'file';
        const objectPath = aclData.objectPath;
        const fileSize = uploadedFile.size || 0;
        
        onSendMessage(`📎 ${fileName}`, 'file', {
          filePath: objectPath,
          fileName,
          fileSize,
        });
        
        toast({
          title: "File uploaded",
          description: "File has been shared successfully",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to upload file",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="bg-card border-t border-border p-4">
      <form onSubmit={handleSubmit} className="flex items-end space-x-3">
        {/* File Upload */}
        <ObjectUploader
          maxNumberOfFiles={1}
          maxFileSize={10485760} // 10MB
          onGetUploadParameters={handleFileUpload}
          onComplete={handleUploadComplete}
          buttonClassName="p-3 hover:bg-secondary rounded-full transition-colors"
        >
          <Paperclip className="w-4 h-4 text-muted-foreground" />
        </ObjectUploader>

        {/* Message Input */}
        <div className="flex-1 bg-secondary rounded-2xl px-4 py-3">
          <div className="flex items-center space-x-3">
            <Input
              ref={inputRef}
              type="text"
              placeholder="Type a message..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              className="flex-1 bg-transparent border-none outline-none shadow-none focus-visible:ring-0"
              disabled={disabled || isUploading}
              data-testid="input-message"
            />
            <Button 
              type="button" 
              variant="ghost" 
              size="sm"
              className="p-1"
              data-testid="button-emoji"
            >
              <Smile className="w-4 h-4 text-muted-foreground" />
            </Button>
          </div>
        </div>

        {/* Send Button */}
        <Button 
          type="submit"
          disabled={!message.trim() || disabled || isUploading}
          className="p-3 rounded-full"
          data-testid="button-send"
        >
          <Send className="w-4 h-4" />
        </Button>
      </form>
      
      {/* Quick Actions */}
      <div className="flex items-center space-x-4 mt-3">
        <Button 
          variant="ghost" 
          size="sm" 
          className="flex items-center space-x-2 text-xs text-muted-foreground hover:text-foreground"
          data-testid="button-check-attendance"
        >
          <CalendarCheck className="w-3 h-3" />
          <span>Check Attendance</span>
        </Button>
        <Button 
          variant="ghost" 
          size="sm" 
          className="flex items-center space-x-2 text-xs text-muted-foreground hover:text-foreground"
          data-testid="button-employee-directory"
        >
          <Users className="w-3 h-3" />
          <span>Employee Directory</span>
        </Button>
        <Button 
          variant="ghost" 
          size="sm" 
          className="flex items-center space-x-2 text-xs text-muted-foreground hover:text-foreground"
          data-testid="button-payroll-query"
        >
          <DollarSign className="w-3 h-3" />
          <span>Payroll Query</span>
        </Button>
      </div>
    </div>
  );
}
