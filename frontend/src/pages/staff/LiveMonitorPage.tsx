import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, Clock, Eye, RefreshCw, ShieldAlert } from 'lucide-react';
import { monitoringApi } from '../../api/endpoints';
import { useServerClock } from '../../hooks/useServerClock';
import { formatCountdownMs, formatShortDateTime } from '../../utils/time';
import type { LiveMonitorAttemptDto } from '../../types';
import { PageHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Drawer } from '../../components/ui/Drawer';
import { CardSkeletonGrid } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';

export function LiveMonitorPage() {
  const { getServerNowMs, displayTimezone } = useServerClock();
  const [selectedAttempt, setSelectedAttempt] = useState<LiveMonitorAttemptDto | null>(null);

  const liveQ = useQuery({
    queryKey: ['monitoring-live'],
    queryFn: monitoringApi.live,
    refetchInterval: 5000,
  });

  const logsQ = useQuery({
    queryKey: ['attempt-logs-live', selectedAttempt?.attemptId],
    queryFn: () => monitoringApi.attemptLogs(selectedAttempt!.attemptId),
    enabled: Boolean(selectedAttempt?.attemptId),
    refetchInterval: selectedAttempt ? 5000 : false,
  });

  const items = liveQ.data ?? [];
  const nowMs = getServerNowMs();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Live Exam Monitor"
        subtitle="Auto-refreshes every 5 seconds with active student progress, heartbeats, and violation counters."
        badge={
          <Badge tone={items.length > 0 ? 'emerald' : 'neutral'} className="font-mono">
            {items.length} Live Attempt{items.length === 1 ? '' : 's'}
          </Badge>
        }
        actions={
          <Button variant="outline" onClick={() => liveQ.refetch()} isLoading={liveQ.isFetching} leftIcon={<RefreshCw className="w-4 h-4" />}>
            Refresh Now
          </Button>
        }
      />

      {liveQ.isLoading ? (
        <CardSkeletonGrid count={4} />
      ) : liveQ.isError ? (
        <EmptyState
          title="Unable to load live attempts"
          description="Verify your connection and retry."
          action={<Button onClick={() => liveQ.refetch()}>Retry</Button>}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Activity className="w-6 h-6" />}
          title="No active attempts right now"
          description="Students currently taking an examination will appear here automatically."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((row) => {
            const leftMs = Math.max(0, new Date(row.deadlineUtc).getTime() - nowMs);
            return (
              <div
                key={row.attemptId}
                className="surface-card rounded-2xl p-5 space-y-4 hover:border-indigo-500/40 transition-all"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Badge tone="indigo">{row.subjectCode}</Badge>
                    <h2 className="mt-1.5 font-bold text-slate-900 dark:text-white truncate">{row.studentName}</h2>
                    <p className="text-xs font-mono text-slate-500 truncate">{row.studentEmail}</p>
                    <p className="text-xs text-slate-500 mt-1 truncate">{row.examTitle}</p>
                  </div>
                  <Badge tone={row.violationCount > 0 ? 'rose' : 'emerald'} className="font-mono shrink-0">
                    <ShieldAlert className="w-3 h-3" />
                    {row.violationCount}/{row.maxViolations}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-slate-100/80 dark:bg-[#0B1020]/60 p-2.5">
                    <span className="text-slate-500 block">Time Left</span>
                    <span className="font-mono font-bold tabular-nums flex items-center gap-1 mt-0.5">
                      <Clock className="w-3.5 h-3.5 text-cyan-500" />
                      {formatCountdownMs(leftMs)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-slate-100/80 dark:bg-[#0B1020]/60 p-2.5">
                    <span className="text-slate-500 block">Progress</span>
                    <span className="font-mono font-bold tabular-nums mt-0.5 block">
                      {row.answeredCount} / {row.totalQuestions} answered
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-slate-800 text-xs">
                  <span className="text-slate-500 font-mono">
                    Heartbeat: {row.lastHeartbeatAtUtc ? formatShortDateTime(row.lastHeartbeatAtUtc, displayTimezone) : 'Waiting…'}
                  </span>
                  <Button size="sm" variant="outline" onClick={() => setSelectedAttempt(row)} leftIcon={<Eye className="w-3.5 h-3.5" />}>
                    Timeline
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Drawer
        open={Boolean(selectedAttempt)}
        onClose={() => setSelectedAttempt(null)}
        title={`Activity Timeline — ${selectedAttempt?.studentName ?? ''}`}
        subtitle={selectedAttempt?.examTitle}
      >
        {logsQ.isLoading ? (
          <CardSkeletonGrid count={2} />
        ) : !logsQ.data?.length ? (
          <EmptyState
            title="Clean session so far"
            description="No proctoring or activity events have been logged for this active attempt."
          />
        ) : (
          <div className="space-y-3">
            {logsQ.data.map((log) => (
              <div
                key={log.id}
                className={`rounded-xl border p-3 text-xs space-y-1 ${
                  log.triggeredTermination
                    ? 'border-rose-500/40 bg-rose-500/10'
                    : log.countedAsViolation
                      ? 'border-amber-500/40 bg-amber-500/10'
                      : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge tone={log.triggeredTermination ? 'rose' : log.countedAsViolation ? 'amber' : 'neutral'}>
                    {log.eventType}
                  </Badge>
                  <span className="font-mono text-slate-400">
                    {formatShortDateTime(log.occurredAtUtc, displayTimezone)}
                  </span>
                </div>
                <p className="text-slate-700 dark:text-slate-200 font-medium">{log.warningMessage}</p>
              </div>
            ))}
          </div>
        )}
      </Drawer>
    </div>
  );
}
