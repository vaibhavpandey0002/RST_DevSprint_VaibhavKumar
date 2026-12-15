import { useEffect, useState } from 'react';
import { Command } from 'cmdk';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  FileCheck2,
  HelpCircle,
  LayoutDashboard,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useAuth } from '../store/AuthContext';
import { useTheme } from '../store/ThemeContext';
import { examsApi, studentExamsApi } from '../api/endpoints';

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { user } = useAuth();
  const { setTheme, resolvedTheme } = useTheme();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      }
      if (e.key === 'Escape' && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  const studentExamsQ = useQuery({
    queryKey: ['student-exams'],
    queryFn: studentExamsApi.list,
    enabled: open && user?.role === 'Student',
  });

  const staffExamsQ = useQuery({
    queryKey: ['exams-palette'],
    queryFn: () => examsApi.list({ page: 1, pageSize: 20 }),
    enabled: open && (user?.role === 'Administrator' || user?.role === 'Examiner'),
  });

  const go = (to: string) => {
    onOpenChange(false);
    setSearch('');
    navigate(to);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4">
      <div
        className="fixed inset-0 bg-slate-950/65 backdrop-blur-sm"
        onClick={() => onOpenChange(false)}
        aria-hidden="true"
      />
      <Command
        label="Global Command Palette"
        className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700/80 surface-glass shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 px-4 py-3">
          <Search className="w-4 h-4 text-indigo-500 shrink-0" />
          <Command.Input
            autoFocus
            value={search}
            onValueChange={setSearch}
            placeholder="Jump to a page, exam, subject, or action..."
            className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <kbd className="rounded-md border border-slate-300 dark:border-slate-700 px-1.5 py-0.5 text-[10px] font-mono text-slate-500">
            ESC
          </kbd>
        </div>

        <Command.List className="max-h-80 overflow-y-auto p-2 text-sm space-y-2">
          <Command.Empty className="py-8 text-center text-xs text-slate-500">
            No matching destinations found.
          </Command.Empty>

          {user?.role === 'Student' ? (
            <Command.Group heading="Student Navigation" className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {[
                { label: 'Dashboard', to: '/student/dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
                { label: 'My Exams', to: '/student/exams', icon: <FileCheck2 className="w-4 h-4" /> },
                { label: 'Subjects', to: '/student/subjects', icon: <BookOpen className="w-4 h-4" /> },
                { label: 'Schedule', to: '/student/schedule', icon: <CalendarDays className="w-4 h-4" /> },
                { label: 'My Results', to: '/student/results', icon: <Award className="w-4 h-4" /> },
                { label: 'Performance Analytics', to: '/student/performance', icon: <TrendingUp className="w-4 h-4" /> },
                { label: 'Notifications', to: '/student/notifications', icon: <Bell className="w-4 h-4" /> },
                { label: 'Exam Rules & System Check', to: '/student/system-check', icon: <ShieldCheck className="w-4 h-4" /> },
              ].map((item) => (
                <Command.Item
                  key={item.to}
                  value={item.label}
                  onSelect={() => go(item.to)}
                  className="mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer aria-selected:bg-indigo-600/15 aria-selected:text-indigo-600 dark:aria-selected:text-indigo-300"
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Command.Item>
              ))}
            </Command.Group>
          ) : (
            <Command.Group heading="Staff Navigation" className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {[
                { label: 'Dashboard', to: '/dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
                { label: 'Exams', to: '/exams', icon: <FileCheck2 className="w-4 h-4" /> },
                { label: 'Question Bank', to: '/questions', icon: <HelpCircle className="w-4 h-4" /> },
                { label: 'Subjects', to: '/subjects', icon: <BookOpen className="w-4 h-4" /> },
                { label: 'Live Monitor', to: '/monitoring/live', icon: <Activity className="w-4 h-4" /> },
                { label: 'Exam Analytics', to: '/analytics', icon: <BarChart3 className="w-4 h-4" /> },
                ...(user?.role === 'Administrator'
                  ? [
                      { label: 'All Results', to: '/results', icon: <Award className="w-4 h-4" /> },
                      { label: 'Users Management', to: '/users', icon: <Users className="w-4 h-4" /> },
                      { label: 'Students Directory', to: '/students', icon: <Users className="w-4 h-4" /> },
                      { label: 'Audit Log', to: '/audit-logs', icon: <ShieldCheck className="w-4 h-4" /> },
                    ]
                  : []),
              ].map((item) => (
                <Command.Item
                  key={item.to}
                  value={item.label}
                  onSelect={() => go(item.to)}
                  className="mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer aria-selected:bg-indigo-600/15 aria-selected:text-indigo-600 dark:aria-selected:text-indigo-300"
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Command.Item>
              ))}
            </Command.Group>
          )}

          {user?.role === 'Student' && (studentExamsQ.data?.length ?? 0) > 0 && (
            <Command.Group heading="Assigned Exams" className="px-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {studentExamsQ.data!.slice(0, 8).map((exam) => (
                <Command.Item
                  key={exam.id}
                  value={`${exam.title} ${exam.subjectCode} ${exam.subjectName}`}
                  onSelect={() =>
                    go(
                      exam.status === 'InProgress' && exam.attemptId
                        ? `/student/attempts/${exam.attemptId}`
                        : exam.status === 'Available'
                          ? `/student/exams/${exam.id}/instructions`
                          : `/student/exams?subject=${encodeURIComponent(exam.subjectCode)}`
                    )
                  }
                  className="mt-1 flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer aria-selected:bg-indigo-600/15"
                >
                  <span className="truncate font-medium">{exam.title}</span>
                  <span className="text-xs font-mono text-slate-400 shrink-0">{exam.subjectCode}</span>
                </Command.Item>
              ))}
            </Command.Group>
          )}

          {user?.role !== 'Student' && (staffExamsQ.data?.items.length ?? 0) > 0 && (
            <Command.Group heading="Examinations" className="px-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {staffExamsQ.data!.items.slice(0, 8).map((exam) => (
                <Command.Item
                  key={exam.id}
                  value={`${exam.title} ${exam.subjectCode}`}
                  onSelect={() => go(`/exams/${exam.id}`)}
                  className="mt-1 flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer aria-selected:bg-indigo-600/15"
                >
                  <span className="truncate font-medium">{exam.title}</span>
                  <span className="text-xs font-mono text-slate-400 shrink-0">{exam.status}</span>
                </Command.Item>
              ))}
            </Command.Group>
          )}

          <Command.Group heading="Quick Actions" className="px-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <Command.Item
              value="Toggle dark light theme"
              onSelect={() => {
                setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
                onOpenChange(false);
              }}
              className="mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer aria-selected:bg-indigo-600/15"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>Switch to {resolvedTheme === 'dark' ? 'Light' : 'Dark'} Theme</span>
            </Command.Item>
            <Command.Item
              value="Account settings profile password"
              onSelect={() => go('/settings')}
              className="mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer aria-selected:bg-indigo-600/15"
            >
              <Settings className="w-4 h-4" />
              <span>Open Settings</span>
            </Command.Item>
          </Command.Group>
        </Command.List>
      </Command>
    </div>
  );
}
