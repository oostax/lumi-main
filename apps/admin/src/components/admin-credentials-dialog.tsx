'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import {
  IconCopy,
  IconCheck,
  IconAlertCircle,
  IconRefresh,
  IconEye,
  IconEyeOff,
} from '@tabler/icons-react';
import { cn } from '@/lib/utils';

export interface AdminCredentials {
  email: string;
  password: string;
  createdAt: Date;
}

interface AdminCredentialsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  credentials: AdminCredentials;
  companyId: string;
  companyName: string;
  onRegenerateSuccess?: (newCredentials: AdminCredentials) => void;
}

export function AdminCredentialsDialog({
  open,
  onOpenChange,
  credentials,
  companyId,
  companyName,
  onRegenerateSuccess,
}: AdminCredentialsDialogProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [copiedField, setCopiedField] = useState<'email' | 'password' | null>(null);
  const [isRegenerating, setIsRegenerating] = useState(false);

  const copyToClipboard = async (text: string, field: 'email' | 'password') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      toast.success(`${field === 'email' ? 'Email' : 'Password'} copied to clipboard`);
      setTimeout(() => setCopiedField(null), 2000);
    } catch (error) {
      toast.error('Failed to copy to clipboard');
    }
  };

  const handleRegenerate = async () => {
    if (!confirm('Are you sure? This will create new credentials. Old ones will no longer work.')) {
      return;
    }

    setIsRegenerating(true);
    try {
      const response = await fetch(`/api/companies/${companyId}/credentials`, {
        method: 'POST',
      });

      if (!response.ok) {
        throw new Error('Failed to regenerate credentials');
      }

      const data = await response.json();
      if (data.success && data.credentials) {
        toast.success('Credentials regenerated successfully');
        onRegenerateSuccess?.(data.credentials);
      }
    } catch (error) {
      toast.error('Failed to regenerate credentials');
      console.error(error);
    } finally {
      setIsRegenerating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <IconAlertCircle className="h-5 w-5 text-amber-500" />
            Demo Admin Credentials
          </DialogTitle>
          <DialogDescription>
            Credentials for accessing the internal admin dashboard of{' '}
            <span className="font-semibold text-foreground">{companyName}</span>
          </DialogDescription>
        </DialogHeader>

        <Alert className="bg-blue-50 border-blue-200">
          <AlertDescription className="text-sm text-blue-900">
            <strong>Note:</strong> These credentials are only for the demo period. 
            Share them with your client so they can access the admin dashboard at{' '}
            <code className="bg-blue-100 px-2 py-1 rounded text-xs font-mono">
              /admin
            </code>
            {' '}on the salon app.
          </AlertDescription>
        </Alert>

        <div className="space-y-4">
          {/* Email Field */}
          <div className="space-y-2">
            <Label htmlFor="email">Email Address</Label>
            <div className="flex items-center gap-2">
              <Input
                id="email"
                value={credentials.email}
                readOnly
                className="font-mono text-sm bg-slate-50"
              />
              <Button
                size="icon"
                variant="outline"
                onClick={() => copyToClipboard(credentials.email, 'email')}
                className={cn(
                  'transition-colors',
                  copiedField === 'email' && 'bg-green-50 border-green-300'
                )}
              >
                {copiedField === 'email' ? (
                  <IconCheck className="h-4 w-4 text-green-600" />
                ) : (
                  <IconCopy className="h-4 w-4" />
                )}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              This is a special demo account email (not a real email address)
            </p>
          </div>

          {/* Password Field */}
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="flex items-center gap-2">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={credentials.password}
                readOnly
                className="font-mono text-sm bg-slate-50"
              />
              <Button
                size="icon"
                variant="outline"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? (
                  <IconEyeOff className="h-4 w-4" />
                ) : (
                  <IconEye className="h-4 w-4" />
                )}
              </Button>
              <Button
                size="icon"
                variant="outline"
                onClick={() => copyToClipboard(credentials.password, 'password')}
                className={cn(
                  'transition-colors',
                  copiedField === 'password' && 'bg-green-50 border-green-300'
                )}
              >
                {copiedField === 'password' ? (
                  <IconCheck className="h-4 w-4 text-green-600" />
                ) : (
                  <IconCopy className="h-4 w-4" />
                )}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Strong, randomly generated password. Treat as sensitive.
            </p>
          </div>

          {/* Created Date */}
          <div className="space-y-2">
            <Label htmlFor="created">Created Date</Label>
            <Input
              id="created"
              value={new Date(credentials.createdAt).toLocaleString()}
              readOnly
              className="text-sm bg-slate-50"
              disabled
            />
          </div>

          <Alert className="bg-amber-50 border-amber-200">
            <AlertDescription className="text-sm text-amber-900">
              <strong>Security tip:</strong> After the client changes their password, 
              these credentials will no longer work. This is expected behavior.
            </AlertDescription>
          </Alert>
        </div>

        <DialogFooter className="flex items-center justify-between">
          <Button
            variant="outline"
            onClick={handleRegenerate}
            disabled={isRegenerating}
            className="gap-2"
          >
            <IconRefresh className={cn('h-4 w-4', isRegenerating && 'animate-spin')} />
            {isRegenerating ? 'Regenerating...' : 'Regenerate'}
          </Button>
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
