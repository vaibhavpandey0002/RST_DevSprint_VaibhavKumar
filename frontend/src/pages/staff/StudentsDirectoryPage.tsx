import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { dashboardApi, resultsApi, usersApi } from '../../api/endpoints';
import { useServerClock } from '../../hooks/useServerClock';
import { formatShortDateTime } from '../../utils/time';
import type { UserDto } from '../../types';
import { PageHeader } from '../../components/ui/Card';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { DataTable, type Column } from '../../components/ui/DataTable';

export function StudentsDirectoryPage() {
  const { displayTimezone } = useServerClock();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const studentsQ = useQuery({
    queryKey: ['students-directory', search, page],
    queryFn: () => usersApi.list({ role: 'Student', search: search || undefined, page, pageSize: 20 }),
  });

  const activityQ = useQuery({
    queryKey: ['dashboard-activity'],
    queryFn: dashboardApi.activity,
  });

  const resultsQ = useQuery({
    queryKey: ['all-results-directory'],
    queryFn: () => resultsApi.all({ page: 1, pageSize: 200 }),
  });

  const statsByStudent = useMemo(() => {
    const map = new Map<string, { attempts: number; avgPct: number; violations: number; terminated: number }>();

    const resultsByStudent = new Map<string, number[]>();
    for (const r of resultsQ.data?.items ?? []) {
      const list = resultsByStudent.get(r.studentId) ?? [];
      list.push(r.percentage);
      resultsByStudent.set(r.studentId, list);
    }

    const actByStudent = new Map((activityQ.data ?? []).map((a) => [a.studentId, a]));

    for (const s of studentsQ.data?.items ?? []) {
      const scores = resultsByStudent.get(s.id) ?? [];
      const act = actByStudent.get(s.id);
      const avgPct = scores.length > 0 ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : 0;
      map.set(s.id, {
        attempts: scores.length,
        avgPct,
        violations: act?.totalViolations ?? 0,
        terminated: act?.terminatedAttempts ?? 0,
      });
    }

    return map;
  }, [studentsQ.data, activityQ.data, resultsQ.data]);

  const columns: Column<UserDto>[] = [
    {
      key: 'name',
      header: 'Student',
      sortable: true,
      sortValue: (u) => u.fullName,
      render: (u) => (
        <div className="flex items-center gap-3">
          <Avatar name={u.fullName} size="sm" />
          <div>
            <p className="font-semibold">{u.fullName}</p>
            <p className="text-xs font-mono text-slate-500">{u.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Account',
      render: (u) => <Badge tone={u.isActive ? 'emerald' : 'rose'}>{u.isActive ? 'Active' : 'Deactivated'}</Badge>,
    },
    {
      key: 'results',
      header: 'Completed / Avg',
      render: (u) => {
        const st = statsByStudent.get(u.id);
        return (
          <span className="font-mono text-xs tabular-nums">
            {st?.attempts ?? 0} exam(s) · {st?.attempts ? `${st.avgPct}% avg` : '—'}
          </span>
        );
      },
    },
    {
      key: 'violations',
      header: 'Violations',
      render: (u) => {
        const st = statsByStudent.get(u.id);
        return (
          <div className="flex items-center gap-1.5">
            <Badge tone={(st?.violations ?? 0) > 0 ? 'amber' : 'neutral'} className="font-mono">
              {st?.violations ?? 0} violations
            </Badge>
            {(st?.terminated ?? 0) > 0 && (
              <Badge tone="rose" className="font-mono">
                {st!.terminated} terminated
              </Badge>
            )}
          </div>
        );
      },
    },
    {
      key: 'lastLogin',
      header: 'Last Login',
      render: (u) => (
        <span className="text-xs font-mono text-slate-500">
          {u.lastLoginAtUtc ? formatShortDateTime(u.lastLoginAtUtc, displayTimezone) : 'Never'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Students Directory"
        subtitle="Roster of student accounts with examination history, average performance, and proctoring records."
      />

      <DataTable
        data={studentsQ.data?.items ?? []}
        columns={columns}
        keyExtractor={(u) => u.id}
        isLoading={studentsQ.isLoading}
        searchPlaceholder="Search students by name or email..."
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        page={page}
        pageSize={20}
        totalCount={studentsQ.data?.totalCount}
        onPageChange={setPage}
      />
    </div>
  );
}
