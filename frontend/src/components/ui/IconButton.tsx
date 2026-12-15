import React from 'react';

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: 'ghost' | 'outline' | 'subtle';
  size?: 'sm' | 'md';
}

const variantClasses = {
  ghost: 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#18224A]',
  outline:
    'border border-slate-200 dark:border-slate-700/80 bg-white/80 dark:bg-[#121A33] text-slate-600 dark:text-slate-300 hover:border-indigo-400/50',
  subtle: 'bg-slate-100 dark:bg-[#18224A] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#202d5f]',
};

export function IconButton({
  label,
  variant = 'ghost',
  size = 'md',
  className = '',
  children,
  type = 'button',
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center rounded-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 active:scale-95 disabled:opacity-45 disabled:pointer-events-none ${
        size === 'sm' ? 'h-8 w-8' : 'h-9 w-9'
      } ${variantClasses[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
