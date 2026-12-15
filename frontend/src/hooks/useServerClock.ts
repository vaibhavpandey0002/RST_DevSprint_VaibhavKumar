import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { metaApi } from '../api/endpoints';

export function useServerClock() {
  const offsetRef = useRef<number>(0);
  const [offsetMs, setOffsetMs] = useState<number>(0);

  const { data: timeData } = useQuery({
    queryKey: ['server-time'],
    queryFn: async () => {
      const before = Date.now();
      const res = await metaApi.getTime();
      const after = Date.now();
      const rttMid = before + (after - before) / 2;
      const serverMs = new Date(res.serverNowUtc).getTime();
      const computedOffset = serverMs - rttMid;
      offsetRef.current = computedOffset;
      setOffsetMs(computedOffset);
      return res;
    },
    refetchInterval: 60000,
    staleTime: 30000,
  });

  const { data: configData } = useQuery({
    queryKey: ['app-config'],
    queryFn: metaApi.getConfig,
    staleTime: 5 * 60 * 1000,
  });

  const getServerNowMs = useCallback(() => Date.now() + offsetRef.current, []);

  const syncFromServerTimestamp = useCallback((serverNowUtc?: string) => {
    if (!serverNowUtc) return;
    const ms = new Date(serverNowUtc).getTime();
    if (!Number.isNaN(ms)) {
      const nextOffset = ms - Date.now();
      offsetRef.current = nextOffset;
      setOffsetMs(nextOffset);
    }
  }, []);

  useEffect(() => {
    if (timeData?.serverNowUtc) {
      const ms = new Date(timeData.serverNowUtc).getTime();
      if (!Number.isNaN(ms)) {
        offsetRef.current = ms - Date.now();
      }
    }
  }, [timeData]);

  return {
    offsetMs,
    getServerNowMs,
    syncFromServerTimestamp,
    displayTimezone: configData?.displayTimezone ?? 'Asia/Kolkata',
    appVersion: configData?.appVersion ?? '1.0.0',
  };
}
