import React, { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCheck,
  Clock,
  FileCheck2,
  GraduationCap,
  HelpCircle,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sun,
  TrendingUp,
  Users,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../store/AuthContext';
import { useTheme, type ThemeMode } from '../store/ThemeContext';
import { useServerClock } from '../hooks/useServerClock';
import { notificationsApi, studentExamsApi } from '../api/endpoints';
import { formatShortDateTime, formatTimeOnly } from '../utils/time';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { Breadcrumbs, type BreadcrumbItem } from '../components/ui/Breadcrumbs';
import { Drawer } from '../components/ui/Drawer';
import { Dropdown } from '../components/ui/Dropdown';
import { IconButton } from '../components/ui/IconButton';
import { CommandPalette } from '../components/CommandPalette';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  badgeCount?: number;
}

interface NavGroup {
  section: string;
  items: NavItem[];
}

function getRouteBreadcrumbs(pathname: string, role?: string): BreadcrumbItem[] {
  const home = role === 'Student' ? '/student/dashboard' : '/dashboard';
  const crumbs: BreadcrumbItem[] = [{ label: 'ExamSphere', to: home }];

  const map: Record<string, string> = {
    '/dashboard': 'Dashboard',
    '/users': 'Users',
    '/students': 'Students Directory',
    '/subjects': 'Subjects',
    '/questions': 'Question Bank',
    '/exams': 'Exams',
    '/results': 'All Results',
    '/analytics': 'Exam Analytics',
    '/audit-logs': 'Audit Log',
    '/monitoring/live': 'Live Monitor',
    '/monitoring/logs': 'Activity Logs',
    '/notifications': 'Notifications',
    '/student/dashboard': 'Dashboard',
    '/student/exams': 'My Exams',
    '/student/subjects': 'Subjects',
    '/student/schedule': 'Schedule',
    '/student/results': 'My Results',
    '/student/performance': 'Performance',
    '/student/notifications': 'Notifications',
    '/student/system-check': 'Rules & System Check',
    '/settings': 'Settings',
  };

  if (map[pathname]) {
    crumbs.push({ label: map[pathname] });
    return crumbs;
  }

  if (pathname.startsWith('/exams/')) {
    crumbs.push({ label: 'Exams', to: '/exams' }, { label: 'Exam Detail' });
  } else if (pathname.includes('/instructions')) {
    crumbs.push({ label: 'My Exams', to: '/student/exams' }, { label: 'Instructions' });
  } else if (pathname.startsWith('/student/results/')) {
    crumbs.push({ label: 'My Results', to: '/student/results' }, { label: 'Breakdown' });
  }

  return crumbs;
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const { theme, resolvedTheme, setTheme, sidebarCollapsed, toggleSidebar } = useTheme();
  const { getServerNowMs, displayTimezone } = useServerClock();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [clockText, setClockText] = useState(() =>
    formatTimeOnly(new Date(getServerNowMs()).toISOString(), displayTimezone)
  );

  useEffect(() => {
    const tick = () => {
      setClockText(formatTimeOnly(new Date(getServerNowMs()).toISOString(), displayTimezone));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [getServerNowMs, displayTimezone]);

  const studentExamsQ = useQuery({
    queryKey: ['student-exams'],
    queryFn: studentExamsApi.list,
    enabled: user?.role === 'Student',
    staleTime: 30_000,
  });

  const unreadQ = useQuery({
    queryKey: ['notifications-unread-count'],
    queryFn: async () => {
      try {
        return await notificationsApi.unreadCount();
      } catch {
        return { count: 0 };
      }
    },
    enabled: Boolean(user),
    retry: false,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  const recentNotifQ = useQuery({
    queryKey: ['notifications-preview'],
    queryFn: async () => {
      try {
        return await notificationsApi.list({ page: 1, pageSize: 5 });
      } catch {
        return { items: [], page: 1, pageSize: 5, totalCount: 0, totalPages: 1 };
      }
    },
    enabled: Boolean(user),
    retry: false,
  });

  const markAllReadMut = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-preview'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const availableExamsCount = useMemo(
    () => (studentExamsQ.data ?? []).filter((e) => e.status === 'Available' || e.status === 'InProgress').length,
    [studentExamsQ.data]
  );

  const unreadCount = unreadQ.data?.count ?? 0;

  const navGroups: NavGroup[] = useMemo(() => {
    if (user?.role === 'Student') {
      return [
        {
          section: 'Overview',
          items: [
            { to: '/student/dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
            {
              to: '/student/notifications',
              label: 'Notifications',
              icon: <Bell className="w-4 h-4" />,
              badgeCount: unreadCount > 0 ? unreadCount : undefined,
            },
          ],
        },
        {
          section: 'Assessments',
          items: [
            {
              to: '/student/exams',
              label: 'My Exams',
              icon: <FileCheck2 className="w-4 h-4" />,
              badgeCount: availableExamsCount > 0 ? availableExamsCount : undefined,
            },
            { to: '/student/subjects', label: 'Subjects', icon: <BookOpen className="w-4 h-4" /> },
            { to: '/student/schedule', label: 'Schedule', icon: <CalendarDays className="w-4 h-4" /> },
          ],
        },
        {
          section: 'Insights & Readiness',
          items: [
            { to: '/student/results', label: 'My Results', icon: <Award className="w-4 h-4" /> },
            { to: '/student/performance', label: 'Performance', icon: <TrendingUp className="w-4 h-4" /> },
            { to: '/student/system-check', label: 'Rules & System Check', icon: <ShieldCheck className="w-4 h-4" /> },
          ],
        },
        {
          section: 'Account',
          items: [{ to: '/settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> }],
        },
      ];
    }

    const groups: NavGroup[] = [
      {
        section: 'Overview',
        items: [
          { to: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
          {
            to: '/notifications',
            label: 'Notifications',
            icon: <Bell className="w-4 h-4" />,
            badgeCount: unreadCount > 0 ? unreadCount : undefined,
          },
        ],
      },
      {
        section: 'Assessments',
        items: [
          { to: '/exams', label: 'Exams', icon: <FileCheck2 className="w-4 h-4" /> },
          { to: '/questions', label: 'Question Bank', icon: <HelpCircle className="w-4 h-4" /> },
          { to: '/subjects', label: 'Subjects', icon: <BookOpen className="w-4 h-4" /> },
        ],
      },
      {
        section: 'Monitoring',
        items: [
          { to: '/monitoring/live', label: 'Live Monitor', icon: <Activity className="w-4 h-4" /> },
          { to: '/monitoring/logs', label: 'Activity Logs', icon: <ShieldAlert className="w-4 h-4" /> },
        ],
      },
      {
        section: 'Insights',
        items: [
          { to: '/analytics', label: 'Exam Analytics', icon: <BarChart3 className="w-4 h-4" /> },
          ...(user?.role === 'Administrator'
            ? [{ to: '/results', label: 'All Results', icon: <Award className="w-4 h-4" /> }]
            : []),
        ],
      },
    ];

    if (user?.role === 'Administrator') {
      groups.push({
        section: 'People',
        items: [
          { to: '/users', label: 'Users', icon: <Users className="w-4 h-4" /> },
          { to: '/students', label: 'Students', icon: <GraduationCap className="w-4 h-4" /> },
        ],
      });
    }

    groups.push({
      section: 'System',
      items: [
        ...(user?.role === 'Administrator'
          ? [{ to: '/audit-logs', label: 'Audit Log', icon: <History className="w-4 h-4" /> }]
          : []),
        { to: '/settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
      ],
    });

    return groups;
  }, [user?.role, availableExamsCount, unreadCount]);

  const mobileTabs = useMemo(() => {
    return navGroups.flatMap((g) => g.items).slice(0, 4);
  }, [navGroups]);

  const breadcrumbs = useMemo(
    () => getRouteBreadcrumbs(location.pathname, user?.role),
    [location.pathname, user?.role]
  );

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const renderSidebarBody = (mobile = false) => (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-slate-200/80 dark:border-slate-800/80">
        <Link
          to={user?.role === 'Student' ? '/student/dashboard' : '/dashboard'}
          className="flex items-center gap-2.5 overflow-hidden"
          onClick={() => mobile && setMobileMenuOpen(false)}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-glow">
            <ShieldCheck className="w-5 h-5" />
          </div>
          {(!sidebarCollapsed || mobile) && (
            <div className="min-w-0">
              <span className="text-base font-extrabold tracking-tight bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 bg-clip-text text-transparent block leading-none">
                ExamSphere
              </span>
              <span className="text-[10px] font-mono text-slate-400">Command Center</span>
            </div>
          )}
        </Link>
        {!mobile && (
          <IconButton
            label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            size="sm"
            onClick={toggleSidebar}
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </IconButton>
        )}
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main navigation">
        {navGroups.map((group) => (
          <div key={group.section} className="space-y-1">
            {(!sidebarCollapsed || mobile) && (
              <p className="px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                {group.section}
              </p>
            )}
            {group.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => mobile && setMobileMenuOpen(false)}
                title={sidebarCollapsed && !mobile ? item.label : undefined}
                className={({ isActive }) =>
                  `group flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-indigo-600/15 via-violet-600/15 to-fuchsia-600/10 text-indigo-700 dark:text-white border border-indigo-500/30 shadow-sm dark:shadow-glow'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-[#18224A]/70 hover:text-slate-900 dark:hover:text-slate-100'
                  }`
                }
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="shrink-0">{item.icon}</span>
                  {(!sidebarCollapsed || mobile) && <span className="truncate">{item.label}</span>}
                </span>
                {item.badgeCount !== undefined && (!sidebarCollapsed || mobile) && (
                  <span className="rounded-full bg-indigo-600 text-white px-1.5 py-0.5 text-[10px] font-mono font-bold tabular-nums">
                    {item.badgeCount}
                  </span>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {/* Server Clock + Footer Profile Card */}
      <div className="border-t border-slate-200/80 dark:border-slate-800/80 p-3 space-y-2.5">
        {(!sidebarCollapsed || mobile) && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-100 dark:bg-[#0B1020]/70 border border-slate-200/70 dark:border-slate-800 px-3 py-2 text-[11px]">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-mono tabular-nums">
              <Clock className="w-3.5 h-3.5 text-cyan-500" />
              {clockText}
            </span>
            <span className="text-slate-400 truncate">{displayTimezone}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-100/80 dark:bg-[#18224A]/60 border border-slate-200/70 dark:border-slate-700/60 p-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar name={user?.fullName ?? 'User'} size="sm" />
            {(!sidebarCollapsed || mobile) && (
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {user?.fullName}
                </p>
                <p className="text-[10px] font-medium text-indigo-600 dark:text-indigo-300">{user?.role}</p>
              </div>
            )}
          </div>
          {(!sidebarCollapsed || mobile) && (
            <IconButton label="Sign out" size="sm" onClick={handleLogout} className="text-rose-500 hover:text-rose-600">
              <LogOut className="w-4 h-4" />
            </IconButton>
          )}
        </div>
      </div>
    </div>
  );

  const cycleTheme = () => {
    const order: ThemeMode[] = ['dark', 'light', 'system'];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    setTheme(next);
  };

  return (
    <div className="min-h-screen flex bg-[#F6F7FB] dark:bg-[#0B1020] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#121A33] transition-all duration-200 ${
          sidebarCollapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Navigation Drawer */}
      <Drawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        title="Navigation"
        side="left"
      >
        <div className="-m-5 h-full">{renderSidebarBody(true)}</div>
      </Drawer>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        <header className="sticky top-0 z-30 h-16 border-b border-slate-200/80 dark:border-slate-800/80 surface-glass px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <IconButton
              label="Open navigation menu"
              variant="outline"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden shrink-0"
            >
              <Menu className="w-4 h-4" />
            </IconButton>
            <Breadcrumbs items={breadcrumbs} />
          </div>

          <div className="flex items-center gap-2">
            {/* Command Palette Trigger */}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open global search and command palette"
              className="hidden sm:inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white/80 dark:bg-[#121A33]/90 px-3 py-1.5 text-xs text-slate-500 dark:text-slate-400 hover:border-indigo-400/60 transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Quick jump...</span>
              <kbd className="rounded border border-slate-300 dark:border-slate-700 px-1.5 py-0.5 text-[10px] font-mono">
                Ctrl K
              </kbd>
            </button>
            <IconButton
              label="Quick search"
              variant="outline"
              onClick={() => setPaletteOpen(true)}
              className="sm:hidden"
            >
              <Search className="w-4 h-4" />
            </IconButton>

            {/* Notification Bell Dropdown */}
            <Dropdown
              widthClass="w-80"
              trigger={({ toggle }) => (
                <button
                  type="button"
                  onClick={toggle}
                  aria-label="Notifications"
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white/80 dark:bg-[#121A33] text-slate-600 dark:text-slate-300 hover:border-indigo-400/60 transition-colors"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-mono font-bold text-white">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>
              )}
            >
              {(close) => (
                <div>
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Notifications
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => markAllReadMut.mutate()}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {(recentNotifQ.data?.items.length ?? 0) === 0 ? (
                      <p className="p-6 text-center text-xs text-slate-500">
                        You are all caught up.
                      </p>
                    ) : (
                      recentNotifQ.data!.items.map((n) => (
                        <div
                          key={n.id}
                          className={`px-4 py-3 text-xs space-y-0.5 ${
                            !n.isRead ? 'bg-indigo-500/5 dark:bg-indigo-500/10' : ''
                          }`}
                        >
                          <p className="font-semibold text-slate-900 dark:text-slate-100">{n.title}</p>
                          <p className="text-slate-600 dark:text-slate-400 line-clamp-2">{n.message}</p>
                          <p className="text-[10px] font-mono text-slate-400">
                            {formatShortDateTime(n.createdAtUtc, displayTimezone)}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="border-t border-slate-200 dark:border-slate-800 p-2 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        close();
                        navigate(user?.role === 'Student' ? '/student/notifications' : '/notifications');
                      }}
                      className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      View all notifications
                    </button>
                  </div>
                </div>
              )}
            </Dropdown>

            {/* Theme Cycle */}
            <IconButton
              label={`Theme: ${theme} (${resolvedTheme}). Click to switch.`}
              variant="outline"
              onClick={cycleTheme}
            >
              {theme === 'system' ? (
                <Monitor className="w-4 h-4" />
              ) : resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </IconButton>

            {/* User Menu */}
            <Dropdown
              widthClass="w-56"
              trigger={({ toggle }) => (
                <button
                  type="button"
                  onClick={toggle}
                  aria-label="Open user menu"
                  className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white/80 dark:bg-[#121A33] px-2.5 py-1 hover:border-indigo-400/60 transition-colors"
                >
                  <Avatar name={user?.fullName ?? 'User'} size="sm" />
                  <div className="hidden md:block text-left">
                    <p className="text-xs font-semibold leading-tight">{user?.fullName}</p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">{user?.role}</p>
                  </div>
                </button>
              )}
            >
              {(close) => (
                <div className="p-2">
                  <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-semibold truncate">{user?.fullName}</p>
                    <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
                    <Badge tone="indigo" className="mt-1.5">
                      {user?.role}
                    </Badge>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      close();
                      navigate('/settings');
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium hover:bg-slate-100 dark:hover:bg-[#18224A]"
                  >
                    <Settings className="w-3.5 h-3.5" /> Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      close();
                      handleLogout();
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Logout
                  </button>
                </div>
              )}
            </Dropdown>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed bottom-0 inset-x-0 z-30 lg:hidden border-t border-slate-200 dark:border-slate-800 surface-glass flex items-center justify-around px-2 py-1.5"
      >
        {mobileTabs.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[11px] font-medium ${
                isActive ? 'text-indigo-600 dark:text-indigo-300' : 'text-slate-500 dark:text-slate-400'
              }`
            }
          >
            {item.icon}
            <span className="truncate max-w-[68px]">{item.label}</span>
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400"
        >
          <Menu className="w-4 h-4" />
          <span>More</span>
        </button>
      </nav>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}
