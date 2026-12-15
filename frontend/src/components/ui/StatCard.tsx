import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

interface StatCardProps {
  label: string;
  value: number;
  suffix?: string;
  hint?: string;
  icon: React.ReactNode;
  tone?: 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky';
  decimals?: number;
}

const iconTones = {
  indigo: 'bg-indigo-500/10 text-indigo-600 border border-indigo-500/20 dark:bg-indigo-500/15 dark:text-indigo-300',
  emerald: 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300',
  amber: 'bg-amber-500/10 text-amber-600 border border-amber-500/20 dark:bg-amber-500/15 dark:text-amber-300',
  rose: 'bg-rose-500/10 text-rose-600 border border-rose-500/20 dark:bg-rose-500/15 dark:text-rose-300',
  sky: 'bg-cyan-500/10 text-cyan-600 border border-cyan-500/20 dark:bg-cyan-500/15 dark:text-cyan-300',
};

export function StatCard({ label, value, suffix = '', hint, icon, tone = 'indigo', decimals = 0 }: StatCardProps) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const start = 0;
    const duration = 450;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = start + (value - start) * eased;
      setDisplayValue(decimals > 0 ? Number(current.toFixed(decimals)) : Math.round(current));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, decimals]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.2 }}
      className="surface-card rounded-2xl p-5 hover:border-indigo-400/40 dark:hover:border-indigo-400/40 dark:hover:shadow-glow transition-all"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 font-mono tabular-nums">
            {displayValue}
            {suffix}
          </p>
          {hint && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">{hint}</p>}
        </div>
        <div className={`rounded-xl p-2.5 shrink-0 ${iconTones[tone]}`}>{icon}</div>
      </div>
    </motion.div>
  );
}
