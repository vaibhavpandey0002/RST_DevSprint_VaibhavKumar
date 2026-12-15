import { Check } from 'lucide-react';

export function Stepper({
  steps,
  activeIndex,
  onStepClick,
}: {
  steps: string[];
  activeIndex: number;
  onStepClick?: (index: number) => void;
}) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1">
      {steps.map((label, idx) => {
        const done = idx < activeIndex;
        const current = idx === activeIndex;
        return (
          <button
            key={label}
            type="button"
            disabled={!onStepClick}
            onClick={() => onStepClick?.(idx)}
            className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all shrink-0 ${
              current
                ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm'
                : done
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                  : 'bg-slate-100 dark:bg-[#18224A] text-slate-500 dark:text-slate-400'
            }`}
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-[11px] font-mono">
              {done ? <Check className="w-3 h-3" /> : idx + 1}
            </span>
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
