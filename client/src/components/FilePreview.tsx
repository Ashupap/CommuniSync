import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Download, Maximize2, Eye } from 'lucide-react';

interface FilePreviewProps {
  fileName: string;
  fileUrl: string;
  fileSize?: number;
  fileType?: string;
  messageId?: string;
}

export function FilePreview({ fileName, fileUrl, fileSize, fileType, messageId }: FilePreviewProps) {
  const [showModal, setShowModal] = useState(false);
  const [previewError, setPreviewError] = useState(false);

  // Detect file type from extension if not provided
  const getFileTypeFromName = (fileName: string) => {
    const extension = fileName.split('.').pop()?.toLowerCase();
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(extension || '')) {
      return 'image';
    }
    if (['mp4', 'webm', 'avi', 'mov', 'wmv', 'mkv'].includes(extension || '')) {
      return 'video';
    }
    if (['mp3', 'wav', 'ogg', 'flac', 'm4a'].includes(extension || '')) {
      return 'audio';
    }
    if (['pdf'].includes(extension || '')) {
      return 'pdf';
    }
    if (['txt', 'md', 'json', 'xml', 'csv'].includes(extension || '')) {
      return 'text';
    }
    if (['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'].includes(extension || '')) {
      return 'office';
    }
    return 'unknown';
  };

  const detectedFileType = fileType || getFileTypeFromName(fileName);
  const canPreview = ['image', 'video', 'audio', 'pdf', 'text'].includes(detectedFileType);

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = fileUrl;
    link.download = fileName;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const renderInlinePreview = () => {
    if (previewError) return null;

    switch (detectedFileType) {
      case 'image':
        return (
          <div className="relative max-w-sm">
            <img
              src={fileUrl}
              alt={fileName}
              className="rounded-lg max-h-64 w-auto cursor-pointer hover:opacity-90 transition-opacity"
              onClick={() => setShowModal(true)}
              onError={() => setPreviewError(true)}
              data-testid={`image-preview-${messageId}`}
            />
            <Button
              variant="secondary"
              size="sm"
              className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
              onClick={(e) => {
                e.stopPropagation();
                setShowModal(true);
              }}
              data-testid={`button-expand-image-${messageId}`}
            >
              <Maximize2 className="w-3 h-3" />
            </Button>
          </div>
        );

      case 'video':
        return (
          <div className="max-w-sm">
            <video
              controls
              className="rounded-lg max-h-64 w-auto"
              onError={() => setPreviewError(true)}
              data-testid={`video-preview-${messageId}`}
            >
              <source src={fileUrl} />
              Your browser does not support video playback.
            </video>
          </div>
        );

      case 'audio':
        return (
          <div className="w-full max-w-sm">
            <audio
              controls
              className="w-full"
              onError={() => setPreviewError(true)}
              data-testid={`audio-preview-${messageId}`}
            >
              <source src={fileUrl} />
              Your browser does not support audio playback.
            </audio>
          </div>
        );

      default:
        return null;
    }
  };

  const renderModalContent = () => {
    switch (detectedFileType) {
      case 'image':
        return (
          <img
            src={fileUrl}
            alt={fileName}
            className="max-w-full max-h-[80vh] object-contain"
            onError={() => setPreviewError(true)}
          />
        );

      case 'video':
        return (
          <video
            controls
            className="max-w-full max-h-[80vh]"
            onError={() => setPreviewError(true)}
          >
            <source src={fileUrl} />
            Your browser does not support video playback.
          </video>
        );

      case 'pdf':
        return (
          <iframe
            src={fileUrl}
            className="w-full h-[80vh]"
            title={fileName}
            onError={() => setPreviewError(true)}
          />
        );

      case 'text':
        return (
          <iframe
            src={fileUrl}
            className="w-full h-[60vh] bg-white rounded border"
            title={fileName}
            onError={() => setPreviewError(true)}
          />
        );

      default:
        return (
          <div className="text-center py-8">
            <p className="text-muted-foreground">Preview not available for this file type.</p>
            <Button onClick={handleDownload} className="mt-4" data-testid={`button-download-modal-${messageId}`}>
              <Download className="w-4 h-4 mr-2" />
              Download File
            </Button>
          </div>
        );
    }
  };

  return (
    <div className="group">
      {/* Inline Preview */}
      {canPreview && renderInlinePreview()}

      {/* File Info and Actions */}
      <div className="bg-card border border-border p-3 rounded-lg mt-2">
        <div className="flex items-center justify-between">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{fileName}</p>
            <p className="text-xs text-muted-foreground">
              {fileSize ? `${Math.round(fileSize / 1024)} KB` : 'Unknown size'}
              {detectedFileType && ` • ${detectedFileType.charAt(0).toUpperCase() + detectedFileType.slice(1)}`}
            </p>
          </div>
          
          <div className="flex items-center space-x-1">
            {canPreview && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowModal(true)}
                data-testid={`button-preview-${messageId}`}
              >
                <Eye className="w-4 h-4 text-muted-foreground" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDownload}
              data-testid={`button-download-${messageId}`}
            >
              <Download className="w-4 h-4 text-muted-foreground" />
            </Button>
          </div>
        </div>
      </div>

      {/* Preview Modal */}
      {canPreview && (
        <Dialog open={showModal} onOpenChange={setShowModal}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between">
                <span className="truncate">{fileName}</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDownload}
                  data-testid={`button-download-header-${messageId}`}
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download
                </Button>
              </DialogTitle>
            </DialogHeader>
            <div className="flex items-center justify-center">
              {previewError ? (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">Failed to load preview.</p>
                  <Button onClick={handleDownload} className="mt-4">
                    <Download className="w-4 h-4 mr-2" />
                    Download File
                  </Button>
                </div>
              ) : (
                renderModalContent()
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}