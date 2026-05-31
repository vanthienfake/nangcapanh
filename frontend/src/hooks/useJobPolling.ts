/**
 * useJobPolling Hook
 * ==================
 * Polls the backend for job status updates at regular intervals.
 */

import { useEffect, useRef, useCallback } from 'react';
import { getJobStatus } from '../api/client';
import type { JobStatusResponse } from '../types';

interface UseJobPollingOptions {
  jobId: string | null;
  enabled: boolean;
  interval?: number;
  onUpdate: (status: JobStatusResponse) => void;
  onComplete: (status: JobStatusResponse) => void;
  onError: (error: Error) => void;
}

export function useJobPolling({
  jobId,
  enabled,
  interval = 2000,
  onUpdate,
  onComplete,
  onError,
}: UseJobPollingOptions): void {
  const intervalRef = useRef<number | null>(null);
  const onUpdateRef = useRef(onUpdate);
  const onCompleteRef = useRef(onComplete);
  const onErrorRef = useRef(onError);

  // Keep refs updated
  onUpdateRef.current = onUpdate;
  onCompleteRef.current = onComplete;
  onErrorRef.current = onError;

  const poll = useCallback(async () => {
    if (!jobId) return;

    try {
      const status = await getJobStatus(jobId);
      onUpdateRef.current(status);

      if (status.status === 'completed' || status.status === 'error') {
        onCompleteRef.current(status);
        // Stop polling
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
      }
    } catch (err) {
      onErrorRef.current(err instanceof Error ? err : new Error('Polling failed'));
    }
  }, [jobId]);

  useEffect(() => {
    if (!enabled || !jobId) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    // Initial poll
    poll();

    // Set up interval
    intervalRef.current = window.setInterval(poll, interval);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [enabled, jobId, interval, poll]);
}
