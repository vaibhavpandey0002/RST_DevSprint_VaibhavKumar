import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileCheck2, LayoutGrid, List, Search } from 'lucide-react';
import { studentExamsApi } from '../../api/endpoints';
import { useServerClock } from '../../hooks/useServerClock';
import { PageHeader } from '../../components/ui/Card';
import { Tabs } from '../../components/ui/Tabs';
import { Select } from '../../components/ui/Select';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { CardSkeletonGrid } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/Button';
import { ExamCard } from '../../components/exams/ExamCard';

export function MyExamsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { getServerNowMs, displayTimezone, syncFromServerTimestamp } = useServerClock();

  const [statusTab, setStatusTab] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<string>(() => searchParams.get('subject') ?? '');
  const [sortBy, setSortBy] = useState<'soonest' | 'duration' | 'marks'>('soonest');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const examsQ = useQuery({
    queryKey: ['student-exams'],
    queryFn: async () => {
      const list = await studentExamsApi.list();
      if (list[0]?.serverNowUtc) {
        syncFromServerTimestamp(list[0].serverNowUtc);
      }
      return list;
    },
    refetchInterval: 30_000,
  });

  const subjectOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const exam of examsQ.data ?? []) {
      seen.set(exam.subjectCode, `${exam.subjectCode} — ${exam.subjectName}`);
    }
    return [
      { value: '', label: 'All Subjects' },
      ...Array.from(seen.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([value, label]) => ({ value, label })),
    ];
  }, [examsQ.data]);

  const counts = useMemo(() => {
    const items = examsQ.data ?? [];
    return {
      all: items.length,
      Available: items.filter((e) => e.status === 'Available').length,
      Upcoming: items.filter((e) => e.status === 'Upcoming').length,
      InProgress: items.filter((e) => e.status === 'InProgress').length,
      Completed: items.filter((e) => e.status === 'Completed').length,
      Missed: items.filter((e) => e.status === 'Missed').length,
      Terminated: items.filter((e) => e.status === 'Terminated').length,
    };
  }, [examsQ.data]);

  const filteredExams = useMemo(() => {
    let items = [...(examsQ.data ?? [])];

    if (statusTab !== 'all') {
      items = items.filter((e) => e.status === statusTab);
    }
    if (subjectFilter) {
      items = items.filter((e) => e.subjectCode.toLowerCase() === subjectFilter.toLowerCase());
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      items = items.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.subjectName.toLowerCase().includes(q) ||
          e.subjectCode.toLowerCase().includes(q)
      );
    }

    items.sort((a, b) => {
      if (sortBy === 'duration') {
        return (a.durationMinutes ?? 9999) - (b.durationMinutes ?? 9999);
      }
      if (sortBy === 'marks') {
        return b.totalMarks - a.totalMarks;
      }
      return new Date(a.endTimeUtc).getTime() - new Date(b.endTimeUtc).getTime();
    });

    return items;
  }, [examsQ.data, statusTab, subjectFilter, search, sortBy]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Examinations"
        subtitle={`Assigned assessments synchronized to server UTC (${displayTimezone}).`}
        actions={
          <SegmentedControl
            value={viewMode}
            onChange={setViewMode}
            ariaLabel="Exam layout"
            options={[
              { value: 'grid', label: 'Cards', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
              { value: 'list', label: 'List', icon: <List className="w-3.5 h-3.5" /> },
            ]}
          />
        }
      />

      {/* Status Filter Tabs */}
      <div className="overflow-x-auto pb-1">
        <Tabs
          activeTab={statusTab}
          onChange={setStatusTab}
          tabs={[
            { id: 'all', label: 'All', count: counts.all },
            { id: 'Available', label: 'Available', count: counts.Available },
            { id: 'InProgress', label: 'In Progress', count: counts.InProgress },
            { id: 'Upcoming', label: 'Upcoming', count: counts.Upcoming },
            { id: 'Completed', label: 'Completed', count: counts.Completed },
            { id: 'Missed', label: 'Missed', count: counts.Missed },
            { id: 'Terminated', label: 'Terminated', count: counts.Terminated },
          ]}
        />
      </div>

      {/* Search, Subject & Sort Controls */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
        <div className="md:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search exams by title or subject..."
            aria-label="Search assigned examinations"
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#121A33] pl-10 pr-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>
        <Select
          aria-label="Filter by subject"
          value={subjectFilter}
          onChange={(e) => {
            const val = e.target.value;
            setSubjectFilter(val);
            if (val) setSearchParams({ subject: val });
            else setSearchParams({});
          }}
          options={subjectOptions}
        />
        <Select
          aria-label="Sort exams"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'soonest' | 'duration' | 'marks')}
          options={[
            { value: 'soonest', label: 'Sort: Soonest Closing' },
            { value: 'duration', label: 'Sort: Shortest Duration' },
            { value: 'marks', label: 'Sort: Highest Marks' },
          ]}
        />
      </div>

      {examsQ.isLoading ? (
        <CardSkeletonGrid count={4} />
      ) : examsQ.isError ? (
        <EmptyState
          title="Could not load examinations"
          description="Check your connection and retry."
          action={<Button onClick={() => examsQ.refetch()}>Retry</Button>}
        />
      ) : filteredExams.length === 0 ? (
        <EmptyState
          icon={<FileCheck2 className="w-6 h-6" />}
          title="No matching examinations"
          description="Try clearing your search or status filter."
          action={
            (statusTab !== 'all' || subjectFilter || search) ? (
              <Button
                variant="outline"
                onClick={() => {
                  setStatusTab('all');
                  setSubjectFilter('');
                  setSearch('');
                  setSearchParams({});
                }}
              >
                Reset Filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className={viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 gap-5' : 'space-y-4'}>
          {filteredExams.map((exam, idx) => (
            <ExamCard
              key={exam.id}
              exam={exam}
              displayTimezone={displayTimezone}
              getServerNowMs={getServerNowMs}
              index={idx}
              variant={viewMode}
              onStart={(id) => navigate(`/student/exams/${id}/instructions`)}
              onResume={(attemptId) => navigate(`/student/attempts/${attemptId}`)}
              onViewResult={(attemptId) => navigate(`/student/results/${attemptId}`)}
              onCountdownExpire={() => examsQ.refetch()}
            />
          ))}
        </div>
      )}
    </div>
  );
}
