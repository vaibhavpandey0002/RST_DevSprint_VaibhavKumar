import React, { useId } from 'react';
import { motion } from 'framer-motion';

export interface TabItem {
  id: string;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (id: string) => void;
}

export function Tabs({ tabs, activeTab, onChange }: TabsProps) {
  const layoutGroup = useId();

  return (
    <div
      role="tablist"
      className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-100/80 dark:bg-[#121A33] p-1"
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`relative inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
              isActive
                ? 'text-indigo-700 dark:text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={`tab-pill-${layoutGroup}`}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-white dark:bg-gradient-to-r dark:from-indigo-600/80 dark:to-violet-600/80 shadow-sm"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-2">
              {tab.icon}
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-xs font-mono tabular-nums ${
                    isActive
                      ? 'bg-indigo-100 text-indigo-700 dark:bg-white/20 dark:text-white'
                      : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
