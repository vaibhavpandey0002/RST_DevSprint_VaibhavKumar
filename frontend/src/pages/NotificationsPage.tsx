import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { notificationsApi } from '../api/endpoints';
import { useAuth } from '../store/AuthContext';
import { useServerClock } from '../hooks/useServerClock';
import { formatShortDateTime } from '../utils/time';
import { PageHeader } from '../components/ui/Card';
import { Tabs } from '../components/ui/Tabs';
import { Badge, type BadgeTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { CardSkeletonGrid } from '../components/ui/Skeleton';
import { EmptyState } from '../components/ui/EmptyState';
import type { NotificationType } from '../types';

const typeTone: Record<NotificationType, BadgeTone> = {
  ExamAssigned: 'indigo',
  ExamPublished: 'emerald',
  ExamStartingSoon: 'amber',
  ResultPublished: 'cyan',
  AttemptTerminated: 'rose',
};

export function NotificationsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { displayTimezone } = useServerClock();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [page, setPage] = useState(1);

  const listQ = useQuery({
    queryKey: ['notifications', filter, page],
    queryFn: () =>
      notificationsApi.list({
        unread: filter === 'unread' ? true : undefined,
        page,
        pageSize: 15,
      }),
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
    queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    queryClient.invalidateQueries({ queryKey: ['notifications-preview'] });
  };

  const markReadMut = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => {
      invalidateAll();
    },
  });

  const markAllMut = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => {
      toast.success('All notifications marked as read');
      invalidateAll();
    },
  });

  const items = listQ.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        subtitle="Real-time alerts for exam assignments, opening reminders, result releases, and policy events."
        actions={
          <Button
            variant="outline"
            onClick={() => markAllMut.mutate()}
            isLoading={markAllMut.isPending}
            leftIcon={<CheckCheck className="w-4 h-4" />}
          >
            Mark All Read
          </Button>
        }
      />

      <Tabs
        activeTab={filter}
        onChange={(id) => {
          setFilter(id as 'all' | 'unread');
          setPage(1);
        }}
        tabs={[
          { id: 'all', label: 'All Alerts' },
          { id: 'unread', label: 'Unread Only' },
        ]}
      />

      {listQ.isLoading ? (
        <CardSkeletonGrid count={3} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bell className="w-6 h-6" />}
          title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          description="Server alerts will appear here when exams open, results publish, or policy events happen."
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              className={`surface-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 transition-all ${
                !n.isRead ? 'border-indigo-500/40 bg-indigo-500/5 dark:bg-indigo-500/10' : ''
              }`}
            >
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={typeTone[n.type]}>{n.type}</Badge>
                  {!n.isRead && <Badge tone="cyan">New</Badge>}
                  <span className="text-xs font-mono text-slate-400">
                    {formatShortDateTime(n.createdAtUtc, displayTimezone)}
                  </span>
                </div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">{n.title}</p>
                <p className="text-xs text-slate-600 dark:text-slate-400">{n.message}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {n.examId && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      navigate(user?.role === 'Student' ? `/student/exams/${n.examId}/instructions` : `/exams/${n.examId}`)
                    }
                  >
                    Open Exam
                  </Button>
                )}
                {!n.isRead && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => markReadMut.mutate(n.id)}
                    leftIcon={<Check className="w-3.5 h-3.5" />}
                  >
                    Mark read
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
