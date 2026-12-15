import React from 'react';
import {
  Atom,
  Binary,
  BookOpen,
  Braces,
  Code2,
  Cpu,
  Database,
  GitBranch,
  Layout,
  Terminal,
} from 'lucide-react';

export interface SubjectVisual {
  bg: string;
  text: string;
  border: string;
  bar: string;
  accentHex: string;
  icon: React.ReactNode;
}

export function getSubjectVisual(code?: string, name?: string): SubjectVisual {
  const normalized = (code || name || '').trim().toUpperCase();

  if (normalized === 'PY' || normalized.includes('PYTHON')) {
    return {
      bg: 'bg-amber-500/15 dark:bg-amber-500/20',
      text: 'text-amber-600 dark:text-amber-300',
      border: 'border-amber-500/30',
      bar: 'from-amber-500 to-sky-500',
      accentHex: '#f59e0b',
      icon: <Terminal className="w-5 h-5" />,
    };
  }
  if (normalized === 'JAVA' || normalized.includes('JAVA') && !normalized.includes('SCRIPT')) {
    return {
      bg: 'bg-orange-500/15 dark:bg-orange-500/20',
      text: 'text-orange-600 dark:text-orange-300',
      border: 'border-orange-500/30',
      bar: 'from-orange-500 to-rose-500',
      accentHex: '#f97316',
      icon: <Cpu className="w-5 h-5" />,
    };
  }
  if (normalized === 'CS' || normalized === 'CS101' || normalized.includes('C#')) {
    return {
      bg: 'bg-violet-500/15 dark:bg-violet-500/20',
      text: 'text-violet-600 dark:text-violet-300',
      border: 'border-violet-500/30',
      bar: 'from-violet-500 to-fuchsia-500',
      accentHex: '#8b5cf6',
      icon: <Code2 className="w-5 h-5" />,
    };
  }
  if (normalized === 'JS' || normalized.includes('JAVASCRIPT')) {
    return {
      bg: 'bg-yellow-500/15 dark:bg-yellow-500/20',
      text: 'text-yellow-700 dark:text-yellow-300',
      border: 'border-yellow-500/30',
      bar: 'from-yellow-400 to-amber-500',
      accentHex: '#eab308',
      icon: <Braces className="w-5 h-5" />,
    };
  }
  if (normalized === 'CPP' || normalized.includes('C++')) {
    return {
      bg: 'bg-blue-500/15 dark:bg-blue-500/20',
      text: 'text-blue-600 dark:text-blue-300',
      border: 'border-blue-500/30',
      bar: 'from-blue-500 to-indigo-500',
      accentHex: '#3b82f6',
      icon: <Binary className="w-5 h-5" />,
    };
  }
  if (normalized === 'SQL' || normalized === 'CS301' || normalized.includes('DATABASE') || normalized.includes('SQL')) {
    return {
      bg: 'bg-teal-500/15 dark:bg-teal-500/20',
      text: 'text-teal-600 dark:text-teal-300',
      border: 'border-teal-500/30',
      bar: 'from-teal-500 to-emerald-500',
      accentHex: '#14b8a6',
      icon: <Database className="w-5 h-5" />,
    };
  }
  if (normalized === 'WEB' || normalized.includes('HTML') || normalized.includes('CSS')) {
    return {
      bg: 'bg-pink-500/15 dark:bg-pink-500/20',
      text: 'text-pink-600 dark:text-pink-300',
      border: 'border-pink-500/30',
      bar: 'from-pink-500 to-rose-500',
      accentHex: '#ec4899',
      icon: <Layout className="w-5 h-5" />,
    };
  }
  if (normalized === 'DSA' || normalized === 'CS201' || normalized.includes('ALGORITHM')) {
    return {
      bg: 'bg-emerald-500/15 dark:bg-emerald-500/20',
      text: 'text-emerald-600 dark:text-emerald-300',
      border: 'border-emerald-500/30',
      bar: 'from-emerald-500 to-teal-500',
      accentHex: '#10b981',
      icon: <GitBranch className="w-5 h-5" />,
    };
  }
  if (normalized === 'REACT' || normalized.includes('REACT')) {
    return {
      bg: 'bg-cyan-500/15 dark:bg-cyan-500/20',
      text: 'text-cyan-600 dark:text-cyan-300',
      border: 'border-cyan-500/30',
      bar: 'from-cyan-400 to-sky-500',
      accentHex: '#06b6d4',
      icon: <Atom className="w-5 h-5" />,
    };
  }

  return {
    bg: 'bg-indigo-500/15 dark:bg-indigo-500/20',
    text: 'text-indigo-600 dark:text-indigo-300',
    border: 'border-indigo-500/30',
    bar: 'from-indigo-500 to-violet-500',
    accentHex: '#6366f1',
    icon: <BookOpen className="w-5 h-5" />,
  };
}
