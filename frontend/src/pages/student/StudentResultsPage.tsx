import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import confetti from 'canvas-confetti';
import { ArrowLeft, Award, Clock, Eye } from 'lucide-react';
import { motion } from 'framer-motion';
import { resultsApi } from '../../api/endpoints';
import { useServerClock } from '../../hooks/useServerClock';
import { useTheme } from '../../store/ThemeContext';
import { formatUtcInTimezone } from '../../utils/time';
import type { StudentResultViewDto } from '../../types';
import { PageHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Drawer } from '../../components/ui/Drawer';
import { Select } from '../../components/ui/Select';
import { CardSkeletonGrid } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';

function ScoreRing({
  percentage,
  isPassed,
  isTerminated,
}: {
  percentage: number;
  isPassed: boolean;
  isTerminated: boolean;
}) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percentage));
  const strokeDashoffset = circumference - (clamped / 100) * circumference;
  const strokeColor = isTerminated ? '#f43f5e' : isPassed ? '#10b981' : '#f59e0b';

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg className="w-36 h-36 -rotate-90" viewBox="0 0 128 128" aria-hidden="true">
        <circle cx="64" cy="64" r={radius} strokeWidth="10" className="fill-none stroke-slate-200 dark:stroke-slate-800" />
        <motion.circle
          cx="64"
          cy="64"
          r={radius}
          strokeWidth="10"
          stroke={strokeColor}
          strokeLinecap="round"
          className="fill-none"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute text-center">
        <p className="text-2xl font-bold font-mono tabular-nums">{clamped}%</p>
        <p className="text-[11px] uppercase tracking-wider text-slate-500">
          {isTerminated ? 'Disqualified' : isPassed ? 'Passed' : 'Failed'}
        </p>
      </div>
    </div>
  );
}

function ResultBreakdownCard({
  item,
  displayTimezone,
}: {
  item: StudentResultViewDto;
  displayTimezone: string;
}) {
  return (
    <div className="space-y-6 text-center">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
          {item.subjectName}
        </p>
        <h2 className="mt-1 text-2xl font-bold">{item.examTitle}</h2>
        <p className="mt-1 text-xs text-slate-500">
          Submitted: {formatUtcInTimezone(item.submittedAtUtc, displayTimezone)}
        </p>
      </div>

      {!item.isResultPublished || !item.result ? (
        <div className="rounded-2xl bg-slate-50 dark:bg-[#0B1020]/60 border border-slate-200 dark:border-slate-800 p-6 space-y-2">
          <Clock className="w-8 h-8 text-amber-500 mx-auto" />
          <h3 className="text-base font-semibold">Results Not Published Yet</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Your attempt ({item.attemptStatus}) has been recorded. Scores will become visible once your examiner publishes the results.
          </p>
        </div>
      ) : (
        <>
          <ScoreRing
            percentage={item.result.percentage}
            isPassed={item.result.isPassed}
            isTerminated={item.result.isTerminated}
          />

          {item.isTerminated && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
              Disqualified: {item.terminationReason || 'Policy violation limit reached.'}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <p className="text-xs text-slate-500">Marks</p>
              <p className="mt-1 font-mono font-bold tabular-nums">
                {item.result.marksObtained} / {item.result.totalMarks}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <p className="text-xs text-slate-500">Correct</p>
              <p className="mt-1 font-mono font-bold text-emerald-600 tabular-nums">{item.result.correctCount}</p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <p className="text-xs text-slate-500">Wrong</p>
              <p className="mt-1 font-mono font-bold text-rose-600 tabular-nums">{item.result.wrongCount}</p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <p className="text-xs text-slate-500">Unanswered</p>
              <p className="mt-1 font-mono font-bold tabular-nums">{item.result.unansweredCount}</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function StudentResultsPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const { displayTimezone } = useServerClock();
  const { reduceMotion } = useTheme();

  const [subjectFilter, setSubjectFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [drawerItem, setDrawerItem] = useState<StudentResultViewDto | null>(null);
  const celebratedRef = useRef<string | null>(null);

  const listQ = useQuery({
    queryKey: ['my-results'],
    queryFn: resultsApi.myList,
    enabled: !attemptId,
  });

  const detailQ = useQuery({
    queryKey: ['my-result-detail', attemptId],
    queryFn: () => resultsApi.myAttempt(attemptId!),
    enabled: Boolean(attemptId),
  });

  useEffect(() => {
    const active = attemptId ? detailQ.data : drawerItem;
    if (!active?.isResultPublished || !active.result?.isPassed || active.isTerminated) return;
    if (celebratedRef.current === active.attemptId) return;
    const osReduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || osReduced) return;

    celebratedRef.current = active.attemptId;
    confetti({ particleCount: 55, spread: 60, origin: { y: 0.7 } });
  }, [attemptId, detailQ.data, drawerItem, reduceMotion]);

  const subjectOptions = useMemo(() => {
    const names = Array.from(new Set((listQ.data ?? []).map((r) => r.subjectName))).sort();
    return [{ value: '', label: 'All Subjects' }, ...names.map((n) => ({ value: n, label: n }))];
  }, [listQ.data]);

  const filteredList = useMemo(() => {
    return (listQ.data ?? []).filter((r) => {
      if (subjectFilter && r.subjectName !== subjectFilter) return false;
      if (statusFilter === 'passed' && (!r.isResultPublished || !r.result?.isPassed)) return false;
      if (statusFilter === 'failed' && (!r.isResultPublished || r.result?.isPassed !== false || r.isTerminated)) return false;
      if (statusFilter === 'terminated' && !r.isTerminated) return false;
      if (statusFilter === 'pending' && r.isResultPublished) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (!r.examTitle.toLowerCase().includes(q) && !r.subjectName.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [listQ.data, subjectFilter, statusFilter, search]);

  if (attemptId) {
    if (detailQ.isLoading) return <CardSkeletonGrid />;
    const item = detailQ.data;
    if (!item) {
      return (
        <EmptyState
          title="Result not found"
          description="We could not locate this attempt."
          action={<Button onClick={() => navigate('/student/results')}>All My Results</Button>}
        />
      );
    }

    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <button
          type="button"
          onClick={() => navigate('/student/results')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-indigo-500"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to My Results
        </button>

        <div className="surface-card rounded-2xl p-8">
          <ResultBreakdownCard item={item} displayTimezone={displayTimezone} />
        </div>
      </div>
    );
  }

  const columns: Column<StudentResultViewDto>[] = [
    {
      key: 'examTitle',
      header: 'Examination',
      sortable: true,
      sortValue: (r) => r.examTitle,
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">{r.examTitle}</p>
          <p className="text-xs text-slate-500">{r.subjectName}</p>
        </div>
      ),
    },
    {
      key: 'marks',
      header: 'Score',
      sortable: true,
      sortValue: (r) => r.result?.percentage ?? -1,
      render: (r) =>
        r.isResultPublished && r.result ? (
          <span className="font-mono font-semibold tabular-nums">
            {r.result.marksObtained} / {r.result.totalMarks} ({r.result.percentage}%)
          </span>
        ) : (
          <span className="text-xs text-slate-400">Results not published yet</span>
        ),
    },
    {
      key: 'status',
      header: 'Outcome',
      render: (r) => (
        <div className="flex flex-wrap gap-1.5">
          {r.isTerminated && <Badge tone="rose">Terminated</Badge>}
          {r.isResultPublished && r.result ? (
            <Badge tone={r.result.isPassed ? 'emerald' : 'rose'}>
              {r.result.isPassed ? 'Passed' : 'Failed'}
            </Badge>
          ) : (
            <Badge tone="amber">Pending</Badge>
          )}
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Submitted',
      sortable: true,
      sortValue: (r) => r.submittedAtUtc ?? r.startedAtUtc,
      render: (r) => (
        <span className="text-xs font-mono text-slate-500">
          {formatUtcInTimezone(r.submittedAtUtc, displayTimezone)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (r) => (
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => setDrawerItem(r)} leftIcon={<Eye className="w-3.5 h-3.5" />}>
            Breakdown
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Results"
        subtitle="Published examination scores, pass/fail outcomes, and detailed question breakdowns."
        actions={
          <Button variant="outline" onClick={() => navigate('/student/performance')}>
            View Performance Analytics
          </Button>
        }
      />

      <DataTable
        data={filteredList}
        columns={columns}
        keyExtractor={(r) => r.attemptId}
        isLoading={listQ.isLoading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search results by exam or subject..."
        emptyTitle="No results match your filters"
        emptyDescription="Completed attempts appear here; scores unlock when examiners publish results."
        emptyAction={<Button onClick={() => navigate('/student/exams')}>Go to My Exams</Button>}
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <Select aria-label="Filter by subject" value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} options={subjectOptions} />
            <Select
              aria-label="Filter by outcome"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: '', label: 'All Outcomes' },
                { value: 'passed', label: 'Passed' },
                { value: 'failed', label: 'Failed' },
                { value: 'terminated', label: 'Terminated' },
                { value: 'pending', label: 'Pending Publish' },
              ]}
            />
          </div>
        }
      />

      <Drawer
        open={Boolean(drawerItem)}
        onClose={() => setDrawerItem(null)}
        title="Result Breakdown"
        subtitle={drawerItem?.examTitle}
      >
        {drawerItem && (
          <div className="space-y-6">
            <ResultBreakdownCard item={drawerItem} displayTimezone={displayTimezone} />
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => navigate(`/student/results/${drawerItem.attemptId}`)} leftIcon={<Award className="w-4 h-4" />}>
                Open Full Page
              </Button>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
