import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { examsApi, monitoringApi } from '../../api/endpoints';
import { useServerClock } from '../../hooks/useServerClock';
import { formatUtcInTimezone } from '../../utils/time';
import type { ActivityLogDto } from '../../types';
import { PageHeader } from '../../components/ui/Card';
import { Select } from '../../components/ui/Select';
import { Badge } from '../../components/ui/Badge';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState } from '../../components/ui/EmptyState';

export function ActivityLogsPage() {
  const { displayTimezone } = useServerClock();
  const [selectedExamId, setSelectedExamId] = useState('');
  const [eventType, setEventType] = useState('');
  const [page, setPage] = useState(1);

  const examsQ = useQuery({
    queryKey: ['exams-logs-picker'],
    queryFn: () => examsApi.list({ page: 1, pageSize: 50 }),
  });

  useEffect(() => {
    if (!selectedExamId && examsQ.data?.items.length) {
      setSelectedExamId(examsQ.data.items[0].id);
    }
  }, [examsQ.data, selectedExamId]);

  const logsQ = useQuery({
    queryKey: ['exam-activity-logs-global', selectedExamId, eventType, page],
    queryFn: () =>
      monitoringApi.examLogs(selectedExamId, {
        eventType: eventType || undefined,
        page,
        pageSize: 20,
      }),
    enabled: Boolean(selectedExamId),
  });

  const columns: Column<ActivityLogDto>[] = [
    {
      key: 'student',
      header: 'Student',
      render: (r) => (
        <div>
          <p className="font-semibold">{r.studentName}</p>
          <p className="text-xs font-mono text-slate-500">{r.studentEmail}</p>
        </div>
      ),
    },
    {
      key: 'eventType',
      header: 'Event',
      render: (r) => (
        <div className="flex flex-wrap gap-1.5">
          <Badge tone={r.triggeredTermination ? 'rose' : r.countedAsViolation ? 'amber' : 'neutral'}>
            {r.eventType}
          </Badge>
          {r.triggeredTermination && <Badge tone="rose">Triggered Termination</Badge>}
        </div>
      ),
    },
    {
      key: 'warning',
      header: 'Server Note',
      render: (r) => <span className="text-xs text-slate-600 dark:text-slate-300">{r.warningMessage}</span>,
    },
    {
      key: 'time',
      header: 'Server Time',
      sortable: true,
      sortValue: (r) => r.occurredAtUtc,
      render: (r) => <span className="text-xs font-mono">{formatUtcInTimezone(r.occurredAtUtc, displayTimezone)}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity Logs"
        subtitle="Inspect student browser activity telemetry and server violation decisions per examination."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="min-w-[240px]">
              <Select
                aria-label="Select examination"
                value={selectedExamId}
                onChange={(e) => {
                  setSelectedExamId(e.target.value);
                  setPage(1);
                }}
                options={(examsQ.data?.items ?? []).map((e) => ({ value: e.id, label: e.title }))}
              />
            </div>
            <Select
              aria-label="Filter by event type"
              value={eventType}
              onChange={(e) => {
                setEventType(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: 'All Event Types' },
                { value: 'TabSwitch', label: 'TabSwitch' },
                { value: 'WindowBlur', label: 'WindowBlur' },
                { value: 'FullscreenExit', label: 'FullscreenExit' },
                { value: 'Copy', label: 'Copy' },
                { value: 'Paste', label: 'Paste' },
                { value: 'Cut', label: 'Cut' },
                { value: 'ContextMenu', label: 'ContextMenu' },
                { value: 'RestrictedShortcut', label: 'RestrictedShortcut' },
                { value: 'PageReload', label: 'PageReload' },
              ]}
            />
          </div>
        }
      />

      {!selectedExamId ? (
        <EmptyState title="No examinations found" description="Create an examination to inspect monitoring logs." />
      ) : (
        <DataTable
          data={logsQ.data?.items ?? []}
          columns={columns}
          keyExtractor={(r) => String(r.id)}
          isLoading={logsQ.isLoading}
          page={page}
          pageSize={20}
          totalCount={logsQ.data?.totalCount}
          onPageChange={setPage}
          emptyTitle="No activity events logged"
          emptyDescription="No matching browser activity events exist for this exam and filter."
        />
      )}
    </div>
  );
}
