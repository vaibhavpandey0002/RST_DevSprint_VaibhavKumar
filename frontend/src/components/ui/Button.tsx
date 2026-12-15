import React from 'react';
import { Loader2 } from 'lucide-react';

type Variant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
}

const variantClasses: Record<Variant, string> = {
  primary:
    'bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-sm hover:shadow-glow hover:brightness-110 active:scale-[0.98] focus-visible:ring-indigo-500',
  secondary:
    'bg-slate-200/80 text-slate-900 hover:bg-slate-300/80 dark:bg-[#18224A] dark:text-slate-100 dark:hover:bg-[#212e61] active:scale-[0.98] focus-visible:ring-slate-400',
  outline:
    'border border-slate-300/90 dark:border-slate-700/80 bg-white/70 dark:bg-[#121A33]/70 text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-[#18224A] active:scale-[0.98] focus-visible:ring-indigo-500',
  danger:
    'bg-gradient-to-r from-rose-600 to-pink-600 text-white shadow-sm hover:brightness-110 active:scale-[0.98] focus-visible:ring-rose-500',
  ghost:
    'bg-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-[#18224A]/80 active:scale-[0.98] focus-visible:ring-slate-400',
};

const sizeClasses: Record<Size, string> = {
  sm: 'px-3 py-1.5 text-xs rounded-lg gap-1.5',
  md: 'px-4 py-2 text-sm rounded-xl gap-2',
  lg: 'px-5 py-2.5 text-base rounded-xl gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  disabled,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={`inline-flex items-center justify-center font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0B1020] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    >
      {isLoading ? <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" /> : leftIcon}
      {children}
    </button>
  );
}
