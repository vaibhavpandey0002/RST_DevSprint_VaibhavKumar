import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { formatCountdownMs } from '../../utils/time';

interface CountdownProps {
  targetUtc: string;
  getServerNowMs: () => number;
  onExpire?: () => void;
  warnUnderMs?: number;
  criticalUnderMs?: number;
  className?: string;
  showIcon?: boolean;
}

export function Countdown({
  targetUtc,
  getServerNowMs,
  onExpire,
  warnUnderMs = 10 * 60 * 1000,
  criticalUnderMs = 2 * 60 * 1000,
  className = '',
  showIcon = true,
}: CountdownProps) {
  const targetMs = new Date(targetUtc).getTime();
  const [remainingMs, setRemainingMs] = useState<number>(() => Math.max(0, targetMs - getServerNowMs()));

  useEffect(() => {
    let expiredFired = false;

    const update = () => {
      const rem = Math.max(0, targetMs - getServerNowMs());
      setRemainingMs(rem);
      if (rem <= 0 && !expiredFired) {
        expiredFired = true;
        onExpire?.();
      }
    };

    update();
    const timer = window.setInterval(update, 500);
    return () => window.clearInterval(timer);
  }, [targetMs, getServerNowMs, onExpire]);

  const tone =
    remainingMs <= criticalUnderMs
      ? 'bg-rose-500/15 text-rose-700 border-rose-500/40 dark:text-rose-300 animate-pulse'
      : remainingMs <= warnUnderMs
        ? 'bg-amber-500/15 text-amber-800 border-amber-500/40 dark:text-amber-300'
        : 'bg-indigo-500/10 text-indigo-700 border-indigo-500/25 dark:bg-indigo-500/15 dark:text-indigo-200';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-semibold tabular-nums ${tone} ${className}`}
    >
      {showIcon && <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />}
      <span>{formatCountdownMs(remainingMs)}</span>
    </span>
  );
}
