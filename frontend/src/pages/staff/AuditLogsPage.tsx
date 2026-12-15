import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { auditLogsApi } from '../../api/endpoints';
import { useServerClock } from '../../hooks/useServerClock';
import { formatUtcInTimezone } from '../../utils/time';
import type { AuditLogDto } from '../../types';
import { PageHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { DataTable, type Column } from '../../components/ui/DataTable';

export function AuditLogsPage() {
  const { displayTimezone } = useServerClock();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const logsQ = useQuery({
    queryKey: ['audit-logs', search, page],
    queryFn: () => auditLogsApi.list({ action: search || undefined, page, pageSize: 25 }),
  });

  const columns: Column<AuditLogDto>[] = [
    {
      key: 'action',
      header: 'Action',
      render: (r) => (
        <Badge tone={r.action.includes('Deleted') || r.action.includes('Deactivated') ? 'rose' : 'indigo'}>
          {r.action}
        </Badge>
      ),
    },
    {
      key: 'entity',
      header: 'Entity',
      render: (r) => <span className="font-mono text-xs">{r.entityType}</span>,
    },
    {
      key: 'summary',
      header: 'Summary',
      render: (r) => <span className="text-sm">{r.summary}</span>,
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (r) => (
        <span className="text-xs font-mono text-slate-500">
          {r.actorEmail || r.actorName || 'System'}
        </span>
      ),
    },
    {
      key: 'time',
      header: 'Occurred At',
      sortable: true,
      sortValue: (r) => r.occurredAtUtc,
      render: (r) => (
        <span className="text-xs font-mono text-slate-500">
          {formatUtcInTimezone(r.occurredAtUtc, displayTimezone)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Audit Log"
        subtitle="Immutable administrative record of account lifecycle changes, exam creation, publishing, and deletions."
      />

      <DataTable
        data={logsQ.data?.items ?? []}
        columns={columns}
        keyExtractor={(r) => String(r.id)}
        isLoading={logsQ.isLoading}
        searchPlaceholder="Filter by action or summary..."
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        page={page}
        pageSize={25}
        totalCount={logsQ.data?.totalCount}
        onPageChange={setPage}
        emptyTitle="No audit events yet"
        emptyDescription="Actions such as creating users, publishing exams, and updating accounts will appear here."
      />
    </div>
  );
}
