'use client';

import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

interface DeploymentStatusMonitorProps {
  companyId: string;
  pollingInterval?: number;
}

export function DeploymentStatusMonitor({
  companyId,
  pollingInterval = 5000,
}: DeploymentStatusMonitorProps) {
  const [status, setStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const response = await fetch(`/api/companies/${companyId}`);
        if (response.ok) {
          const data = await response.json();
          setStatus(data);
        }
      } catch (error) {
        console.error('Error fetching status:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchStatus();
    const interval = setInterval(fetchStatus, pollingInterval);
    return () => clearInterval(interval);
  }, [companyId, pollingInterval]);

  if (loading) {
    return (
      <Card className="p-4">
        <div className="flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Загрузка статуса...</span>
        </div>
      </Card>
    );
  }

  if (!status) return null;

  const getStatusIcon = (deploymentStatus: string) => {
    switch (deploymentStatus) {
      case 'DEPLOYED':
        return <CheckCircle2 className="h-4 w-4 text-green-600" />;
      case 'DEPLOYING':
        return <Loader2 className="h-4 w-4 animate-spin text-blue-600" />;
      case 'FAILED':
        return <AlertCircle className="h-4 w-4 text-red-600" />;
      default:
        return <AlertCircle className="h-4 w-4 text-gray-600" />;
    }
  };

  return (
    <Card className="p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {getStatusIcon(status.deploymentStatus)}
          <Badge variant="outline">
            {status.deploymentStatus === 'DEPLOYED' && 'Развернуто'}
            {status.deploymentStatus === 'DEPLOYING' && 'В процессе'}
            {status.deploymentStatus === 'FAILED' && 'Ошибка'}
            {!status.deploymentStatus && 'Ожидание'}
          </Badge>
        </div>
      </div>

      {status.instanceUrl && (
        <div className="text-sm">
          <p className="text-muted-foreground">URL:</p>
          <a
            href={status.instanceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline font-mono text-xs break-all"
          >
            {status.instanceUrl}
          </a>
        </div>
      )}
    </Card>
  );
}
