import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Award, Clock } from 'lucide-react';
import { motion } from 'framer-motion';
import { resultsApi } from '../../api/endpoints';
import { useServerClock } from '../../hooks/useServerClock';
import { formatUtcInTimezone } from '../../utils/time';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { CardSkeletonGrid } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';

function ScoreRing({ percentage, isPassed, isTerminated }: { percentage: number; isPassed: boolean; isTerminated: boolean }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percentage));
  const strokeDashoffset = circumference - (clamped / 100) * circumference;
  const strokeColor = isTerminated ? '#f43f5e' : isPassed ? '#10b981' : '#f59e0b';

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg className="w-36 h-36 -rotate-90" viewBox="0 0 128 128">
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
        <p className="text-2xl font-bold font-mono">{clamped}%</p>
        <p className="text-[11px] uppercase tracking-wider text-slate-500">
          {isTerminated ? 'Disqualified' : isPassed ? 'Passed' : 'Failed'}
        </p>
      </div>
    </div>
  );
}

export function StudentResultsPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const { displayTimezone } = useServerClock();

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
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-indigo-600"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to My Results
        </button>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 shadow-sm space-y-6 text-center">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              {item.subjectName}
            </p>
            <h1 className="mt-1 text-2xl font-bold">{item.examTitle}</h1>
            <p className="mt-1 text-xs text-slate-500">
              Submitted: {formatUtcInTimezone(item.submittedAtUtc, displayTimezone)}
            </p>
          </div>

          {!item.isResultPublished || !item.result ? (
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-6 space-y-2">
              <Clock className="w-8 h-8 text-amber-500 mx-auto" />
              <h2 className="text-base font-semibold">Results Not Published Yet</h2>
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
                <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
                  Disqualified: {item.terminationReason || 'Policy violation limit reached.'}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                  <p className="text-xs text-slate-500">Marks</p>
                  <p className="mt-1 font-mono font-bold">
                    {item.result.marksObtained} / {item.result.totalMarks}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                  <p className="text-xs text-slate-500">Correct</p>
                  <p className="mt-1 font-mono font-bold text-emerald-600">{item.result.correctCount}</p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                  <p className="text-xs text-slate-500">Wrong</p>
                  <p className="mt-1 font-mono font-bold text-rose-600">{item.result.wrongCount}</p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                  <p className="text-xs text-slate-500">Unanswered</p>
                  <p className="mt-1 font-mono font-bold">{item.result.unansweredCount}</p>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Results</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          View published scores and completion statuses for your examination attempts.
        </p>
      </div>

      {listQ.isLoading ? (
        <CardSkeletonGrid count={3} />
      ) : !listQ.data || listQ.data.length === 0 ? (
        <EmptyState
          icon={<Award className="w-6 h-6" />}
          title="No completed attempts yet"
          description="Your finalized examination attempts and results will appear here."
          action={<Button onClick={() => navigate('/student/exams')}>Go to My Exams</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {listQ.data.map((r) => (
            <div
              key={r.attemptId}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm flex items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <p className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">{r.subjectName}</p>
                <h2 className="font-bold">{r.examTitle}</h2>
                <p className="text-xs text-slate-500">
                  {formatUtcInTimezone(r.submittedAtUtc, displayTimezone)}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <Badge tone={r.isTerminated ? 'rose' : 'neutral'}>{r.attemptStatus}</Badge>
                  {r.isResultPublished && r.result ? (
                    <Badge tone={r.result.isPassed ? 'emerald' : 'rose'}>
                      {r.result.marksObtained}/{r.result.totalMarks} ({r.result.percentage}%)
                    </Badge>
                  ) : (
                    <Badge tone="amber">Results not published yet</Badge>
                  )}
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={() => navigate(`/student/results/${r.attemptId}`)}>
                Details
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
