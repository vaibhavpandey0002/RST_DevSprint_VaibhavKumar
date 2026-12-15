import { motion } from 'framer-motion';

export function ProgressRing({
  value,
  size = 64,
  strokeWidth = 6,
  tone = 'indigo',
  label,
}: {
  value: number;
  size?: number;
  strokeWidth?: number;
  tone?: 'indigo' | 'emerald' | 'amber' | 'rose' | 'cyan';
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeMap = {
    indigo: 'stroke-indigo-500',
    emerald: 'stroke-emerald-500',
    amber: 'stroke-amber-500',
    rose: 'stroke-rose-500',
    cyan: 'stroke-cyan-400',
  };

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-slate-200 dark:stroke-slate-800"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.65, ease: 'easeOut' }}
          className={strokeMap[tone]}
        />
      </svg>
      <span className="absolute font-mono text-xs font-bold tabular-nums text-slate-800 dark:text-slate-100">
        {label ?? `${Math.round(clamped)}%`}
      </span>
    </div>
  );
}
