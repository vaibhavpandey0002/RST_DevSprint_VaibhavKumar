import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { monitoringApi } from '../api/endpoints';
import type { ActivityEventType, ProctoringActionResponse } from '../types';

interface QueuedMonitorEvent {
  attemptId: string;
  eventType: ActivityEventType;
  clientTimestampUtc: string;
  metadata?: string;
}

interface UseExamMonitorOptions {
  attemptId: string;
  armed: boolean;
  isInProgress: boolean;
  requireFullscreen: boolean;
  initialViolationCount: number;
  maxViolations: number;
  onTerminated: (reason: string) => void;
}

export function useExamMonitor({
  attemptId,
  armed,
  isInProgress,
  requireFullscreen,
  initialViolationCount,
  maxViolations,
  onTerminated,
}: UseExamMonitorOptions) {
  const [violationCount, setViolationCount] = useState(initialViolationCount);
  const [warningModal, setWarningModal] = useState<{
    message: string;
    needsFullscreen: boolean;
    violationCount: number;
    maxViolations: number;
  } | null>(null);

  const lastBlurOrTabMs = useRef<number>(0);
  const flushingRef = useRef<boolean>(false);
  const queueKey = `examsphere_monitor_queue_${attemptId}`;

  useEffect(() => {
    setViolationCount(initialViolationCount);
  }, [initialViolationCount]);

  const handleServerResponse = useCallback(
    (res: ProctoringActionResponse) => {
      setViolationCount(res.violationCount);
      if (res.terminated || res.attemptStatus === 'Terminated') {
        setWarningModal(null);
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => undefined);
        }
        onTerminated(res.message || 'Attempt terminated due to a policy violation.');
        return;
      }

      if (res.countedAsViolation) {
        setWarningModal({
          message: res.message,
          needsFullscreen: requireFullscreen && !document.fullscreenElement,
          violationCount: res.violationCount,
          maxViolations: res.maxViolations,
        });
      }
    },
    [onTerminated, requireFullscreen]
  );

  const enqueueEvent = useCallback(
    (evt: QueuedMonitorEvent) => {
      try {
        const raw = localStorage.getItem(queueKey);
        const list: QueuedMonitorEvent[] = raw ? JSON.parse(raw) : [];
        list.push(evt);
        localStorage.setItem(queueKey, JSON.stringify(list));
      } catch {
        // Ignore storage quota errors
      }
    },
    [queueKey]
  );

  const flushQueue = useCallback(async () => {
    if (flushingRef.current || !isInProgress) return;
    flushingRef.current = true;
    try {
      const raw = localStorage.getItem(queueKey);
      if (!raw) return;
      const list: QueuedMonitorEvent[] = JSON.parse(raw);
      if (!list.length) return;

      const remaining: QueuedMonitorEvent[] = [];
      for (let i = 0; i < list.length; i++) {
        try {
          const res = await monitoringApi.recordEvent(list[i]);
          handleServerResponse(res);
          if (res.terminated) {
            localStorage.removeItem(queueKey);
            return;
          }
        } catch (err) {
          if (axios.isAxiosError(err) && err.response?.status === 409) {
            const detail = (err.response.data as { detail?: string })?.detail ?? '';
            if (detail.toLowerCase().includes('terminated')) {
              onTerminated(detail);
            }
            localStorage.removeItem(queueKey);
            return;
          }
          remaining.push(...list.slice(i));
          break;
        }
      }
      if (remaining.length > 0) {
        localStorage.setItem(queueKey, JSON.stringify(remaining));
      } else {
        localStorage.removeItem(queueKey);
      }
    } finally {
      flushingRef.current = false;
    }
  }, [queueKey, isInProgress, handleServerResponse, onTerminated]);

  const reportEvent = useCallback(
    async (eventType: ActivityEventType, metadata?: Record<string, unknown>) => {
      if (!isInProgress) return;
      const payload: QueuedMonitorEvent = {
        attemptId,
        eventType,
        clientTimestampUtc: new Date().toISOString(),
        metadata: metadata ? JSON.stringify(metadata) : undefined,
      };

      try {
        const res = await monitoringApi.recordEvent(payload);
        handleServerResponse(res);
      } catch (err) {
        if (axios.isAxiosError(err) && err.response?.status === 409) {
          const detail = (err.response.data as { detail?: string })?.detail ?? 'Attempt finalized.';
          if (detail.toLowerCase().includes('terminated')) {
            onTerminated(detail);
          }
          return;
        }
        enqueueEvent(payload);
      }
    },
    [attemptId, isInProgress, handleServerResponse, enqueueEvent, onTerminated]
  );

  // Flush queued events whenever connection comes back online or periodically if transient errors occurred
  useEffect(() => {
    const onOnline = () => {
      flushQueue();
    };
    window.addEventListener('online', onOnline);
    const retryTimer = window.setInterval(() => {
      if (navigator.onLine) flushQueue();
    }, 15000);
    return () => {
      window.removeEventListener('online', onOnline);
      window.clearInterval(retryTimer);
    };
  }, [flushQueue]);

  // 10-second heartbeat while attempt is active and armed
  useEffect(() => {
    if (!isInProgress || !armed) return;
    const sendHeartbeat = async () => {
      try {
        const res = await monitoringApi.heartbeat({
          attemptId,
          isFullscreen: Boolean(document.fullscreenElement),
          isVisible: !document.hidden,
          hasFocus: document.hasFocus(),
        });
        handleServerResponse(res);
      } catch (err) {
        if (axios.isAxiosError(err) && err.response?.status === 409) {
          const detail = (err.response.data as { detail?: string })?.detail ?? '';
          if (detail.toLowerCase().includes('terminated')) {
            onTerminated(detail);
          }
        }
      }
    };

    const id = window.setInterval(sendHeartbeat, 10000);
    return () => window.clearInterval(id);
  }, [attemptId, armed, isInProgress, handleServerResponse, onTerminated]);

  // Browser activity listeners (only when armed and InProgress)
  useEffect(() => {
    if (!isInProgress || !armed) return;

    const onVisibilityChange = () => {
      if (document.hidden) {
        lastBlurOrTabMs.current = Date.now();
        reportEvent('TabSwitch', { source: 'visibilitychange' });
      }
    };

    const onWindowBlur = () => {
      const now = Date.now();
      if (now - lastBlurOrTabMs.current < 1000) return;
      lastBlurOrTabMs.current = now;
      reportEvent('WindowBlur', { source: 'window.blur' });
    };

    const onFullscreenChange = () => {
      if (requireFullscreen && !document.fullscreenElement) {
        reportEvent('FullscreenExit', { source: 'fullscreenchange' });
      }
    };

    const onCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      reportEvent('Copy');
    };
    const onCut = (e: ClipboardEvent) => {
      e.preventDefault();
      reportEvent('Cut');
    };
    const onPaste = (e: ClipboardEvent) => {
      e.preventDefault();
      reportEvent('Paste');
    };
    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      reportEvent('ContextMenu');
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;
      const isDevtools =
        e.key === 'F12' ||
        (ctrlOrMeta && e.shiftKey && (key === 'i' || key === 'j' || key === 'c')) ||
        (ctrlOrMeta && (key === 'u' || key === 's' || key === 'p'));

      if (isDevtools) {
        e.preventDefault();
        reportEvent('RestrictedShortcut', { key: e.key, ctrl: ctrlOrMeta, shift: e.shiftKey });
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen') {
        e.preventDefault();
        reportEvent('RestrictedShortcut', { key: 'PrintScreen' });
      }
    };

    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('copy', onCopy);
    document.addEventListener('cut', onCut);
    document.addEventListener('paste', onPaste);
    document.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('copy', onCopy);
      document.removeEventListener('cut', onCut);
      document.removeEventListener('paste', onPaste);
      document.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [armed, isInProgress, requireFullscreen, reportEvent]);

  return {
    violationCount,
    maxViolations,
    warningModal,
    dismissWarning: () => setWarningModal(null),
    reportPageReload: () => reportEvent('PageReload', { source: 'mount' }),
  };
}
