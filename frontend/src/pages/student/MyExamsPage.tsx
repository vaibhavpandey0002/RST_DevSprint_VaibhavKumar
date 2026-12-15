import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Award, CalendarClock, FileCheck2, Play, RotateCcw, ShieldAlert } from 'lucide-react';
import { motion } from 'framer-motion';
import { studentExamsApi } from '../../api/endpoints';
import { useServerClock } from '../../hooks/useServerClock';
import { formatUtcInTimezone } from '../../utils/time';
import { Badge, type BadgeTone } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Countdown } from '../../components/ui/Countdown';
import { CardSkeletonGrid } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import type { StudentExamStatus } from '../../types';

const statusTone: Record<StudentExamStatus, BadgeTone> = {
  Upcoming: 'indigo',
  Available: 'emerald',
  InProgress: 'sky',
  Completed: 'neutral',
  Terminated: 'rose',
  Missed: 'amber',
};

export function MyExamsPage() {
  const navigate = useNavigate();
  const { getServerNowMs, displayTimezone, syncFromServerTimestamp } = useServerClock();

  const examsQ = useQuery({
    queryKey: ['student-exams'],
    queryFn: async () => {
      const list = await studentExamsApi.list();
      if (list[0]?.serverNowUtc) {
        syncFromServerTimestamp(list[0].serverNowUtc);
      }
      return list;
    },
    refetchInterval: 30000,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Examinations</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          All scheduled times are displayed in {displayTimezone} and synchronized with server UTC time.
        </p>
      </div>

      {examsQ.isLoading ? (
        <CardSkeletonGrid count={4} />
      ) : !examsQ.data || examsQ.data.length === 0 ? (
        <EmptyState
          icon={<FileCheck2 className="w-6 h-6" />}
          title="No assigned examinations"
          description="You do not have any published examinations assigned to your account right now."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {examsQ.data.map((exam, idx) => (
            <motion.div
              key={exam.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04 }}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                      {exam.subjectCode} · {exam.subjectName}
                    </span>
                    <h2 className="mt-1 text-lg font-bold">{exam.title}</h2>
                  </div>
                  <Badge tone={statusTone[exam.status]}>{exam.status}</Badge>
                </div>

                {exam.description && (
                  <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2">{exam.description}</p>
                )}

                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 flex items-center gap-1.5">
                      <CalendarClock className="w-3.5 h-3.5" /> Window
                    </span>
                    <span className="font-mono">
                      {formatUtcInTimezone(exam.startTimeUtc, displayTimezone)} →{' '}
                      {formatUtcInTimezone(exam.endTimeUtc, displayTimezone)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Format</span>
                    <span>
                      {exam.timingMode === 'FixedWindow' ? 'Fixed Window' : `${exam.durationMinutes} min`} ·{' '}
                      {exam.questionCount} questions · {exam.totalMarks} marks
                    </span>
                  </div>
                  {exam.enforceProctoring && (
                    <div className="flex items-center justify-between text-rose-600 dark:text-rose-400">
                      <span className="flex items-center gap-1">
                        <ShieldAlert className="w-3.5 h-3.5" /> Proctoring
                      </span>
                      <span>
                        Max {exam.maxViolations} violation{exam.maxViolations > 1 ? 's' : ''} ·{' '}
                        {exam.requireFullscreen ? 'Fullscreen required' : 'Monitored'}
                      </span>
                    </div>
                  )}
                </div>

                {exam.status === 'Terminated' && exam.terminationReason && (
                  <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                    Terminated: {exam.terminationReason}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                {exam.status === 'Upcoming' ? (
                  <>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span>Starts in:</span>
                      <Countdown
                        targetUtc={exam.startTimeUtc}
                        getServerNowMs={getServerNowMs}
                        onExpire={() => examsQ.refetch()}
                      />
                    </div>
                    <Button disabled size="sm">
                      Not Open Yet
                    </Button>
                  </>
                ) : exam.status === 'Available' ? (
                  <>
                    <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Ready to begin</span>
                    <Button
                      onClick={() => navigate(`/student/exams/${exam.id}/instructions`)}
                      leftIcon={<Play className="w-4 h-4" />}
                    >
                      Start Exam
                    </Button>
                  </>
                ) : exam.status === 'InProgress' ? (
                  <>
                    <span className="text-xs text-sky-600 dark:text-sky-400 font-medium">Attempt in progress</span>
                    <Button
                      onClick={() => navigate(`/student/attempts/${exam.attemptId}`)}
                      leftIcon={<RotateCcw className="w-4 h-4" />}
                    >
                      Resume Exam
                    </Button>
                  </>
                ) : exam.status === 'Terminated' ? (
                  <>
                    <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                      Disqualified — retake blocked
                    </span>
                    <Button disabled variant="danger" title="Not allowed to retake">
                      Retake Blocked
                    </Button>
                  </>
                ) : exam.status === 'Completed' ? (
                  <>
                    <span className="text-xs text-slate-500">
                      {exam.isResultPublished ? 'Results published' : 'Results not published yet'}
                    </span>
                    <Button
                      variant="outline"
                      onClick={() => navigate(`/student/results/${exam.attemptId}`)}
                      leftIcon={<Award className="w-4 h-4" />}
                    >
                      {exam.isResultPublished ? 'View Result' : 'Check Status'}
                    </Button>
                  </>
                ) : (
                  <>
                    <span className="text-xs text-amber-600 dark:text-amber-400">Window closed</span>
                    <Button disabled variant="outline">
                      Missed
                    </Button>
                  </>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
