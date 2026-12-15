import React from 'react';

export function Card({
  className = '',
  gradientBorder = false,
  children,
}: {
  className?: string;
  gradientBorder?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`${gradientBorder ? 'gradient-border' : 'surface-card'} p-5 ${className}`}>
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
  badge,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
}) {
  return (
    <div className="aurora-header surface-card rounded-2xl px-6 py-5 flex flex-wrap items-center justify-between gap-4">
      <div className="relative z-10 min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{title}</h1>
          {badge}
        </div>
        {subtitle && <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>}
      </div>
      {actions && <div className="relative z-10 flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}
