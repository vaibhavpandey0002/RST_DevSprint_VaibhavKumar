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
      ? 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800 animate-pulse'
      : remainingMs <= warnUnderMs
        ? 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800'
        : 'bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-700';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-sm font-semibold ${tone} ${className}`}
    >
      {showIcon && <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />}
      <span>{formatCountdownMs(remainingMs)}</span>
    </span>
  );
}
