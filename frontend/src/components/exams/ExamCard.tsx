import { motion } from 'framer-motion';
import {
  Award,
  Clock,
  HelpCircle,
  Lock,
  Maximize2,
  Play,
  RotateCcw,
  Shield,
  Trophy,
} from 'lucide-react';
import type { StudentExamListItemDto, StudentExamStatus } from '../../types';
import { getSubjectVisual } from '../../utils/subjects';
import { formatCountdownMs, formatRelativeRemaining, formatShortDateTime } from '../../utils/time';
import { Badge, type BadgeTone } from '../ui/Badge';
import { Button } from '../ui/Button';
import { ProgressRing } from '../ui/ProgressRing';
import { Tooltip } from '../ui/Tooltip';

const statusTone: Record<StudentExamStatus, BadgeTone> = {
  Upcoming: 'indigo',
  Available: 'emerald',
  InProgress: 'cyan',
  Completed: 'neutral',
  Terminated: 'rose',
  Missed: 'amber',
};

interface ExamCardProps {
  exam: StudentExamListItemDto;
  displayTimezone: string;
  getServerNowMs: () => number;
  index?: number;
  variant?: 'grid' | 'list';
  onStart: (examId: string) => void;
  onResume: (attemptId: string) => void;
  onViewResult: (attemptId: string) => void;
  onCountdownExpire?: () => void;
}

export function ExamCard({
  exam,
  displayTimezone,
  getServerNowMs,
  index = 0,
  variant = 'grid',
  onStart,
  onResume,
  onViewResult,
  onCountdownExpire,
}: ExamCardProps) {
  const subjectVis = getSubjectVisual(exam.subjectCode, exam.subjectName);
  const nowMs = getServerNowMs();
  const startMs = new Date(exam.startTimeUtc).getTime();
  const endMs = new Date(exam.endTimeUtc).getTime();
  const closesInMs = Math.max(0, endMs - nowMs);
  const opensInMs = Math.max(0, startMs - nowMs);
  const resumeLeftMs = exam.deadlineUtc ? Math.max(0, new Date(exam.deadlineUtc).getTime() - nowMs) : 0;

  // Difficulty mix proportions (real DB counts when provided, clean fallback otherwise)
  const easy = exam.easyCount ?? 0;
  const medium = exam.mediumCount ?? 0;
  const hard = exam.hardCount ?? 0;
  const mixTotal = easy + medium + hard;
  const easyPct = mixTotal > 0 ? (easy / mixTotal) * 100 : 34;
  const mediumPct = mixTotal > 0 ? (medium / mixTotal) * 100 : 33;
  const hardPct = mixTotal > 0 ? (hard / mixTotal) * 100 : 33;

  // Timeline progress across window
  const windowTotal = Math.max(1, endMs - startMs);
  const windowElapsed = Math.min(windowTotal, Math.max(0, nowMs - startMs));
  const windowPct = Math.round((windowElapsed / windowTotal) * 100);

  return (
    <motion.article
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.2, delay: Math.min(index * 0.03, 0.24) }}
      className={`surface-card rounded-2xl p-5 hover:border-indigo-500/40 dark:hover:shadow-glow transition-all flex ${
        variant === 'list' ? 'flex-col md:flex-row md:items-center justify-between gap-5' : 'flex-col justify-between gap-4'
      }`}
    >
      <div className="space-y-3.5 min-w-0 flex-1">
        {/* Header: subject icon tile + subject chip + status badge */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${subjectVis.bg} ${subjectVis.text} ${subjectVis.border}`}
            >
              {subjectVis.icon}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-mono font-semibold ${subjectVis.bg} ${subjectVis.text}`}
                >
                  {exam.subjectCode} · {exam.subjectName}
                </span>
              </div>
              <h3 className="mt-1.5 text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug line-clamp-1">
                {exam.title}
              </h3>
            </div>
          </div>
          <Badge tone={statusTone[exam.status]} className="shrink-0">
            {exam.status}
          </Badge>
        </div>

        {exam.description && (
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
            {exam.description}
          </p>
        )}

        {/* Aligned Metadata Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="neutral" className="font-mono">
            <Clock className="w-3 h-3 text-indigo-500" />
            {exam.timingMode === 'FixedWindow' ? 'Fixed Window' : `${exam.durationMinutes} min`}
          </Badge>
          <Badge tone="neutral" className="font-mono">
            <HelpCircle className="w-3 h-3 text-cyan-500" />
            {exam.questionCount} questions
          </Badge>
          <Badge tone="neutral" className="font-mono">
            <Trophy className="w-3 h-3 text-amber-500" />
            {exam.totalMarks} marks
          </Badge>
          {exam.enforceProctoring && (
            <Badge tone="rose">
              <Shield className="w-3 h-3" />
              Strict · {exam.maxViolations} violation{exam.maxViolations > 1 ? 's' : ''}
            </Badge>
          )}
          {exam.requireFullscreen && (
            <Badge tone="violet">
              <Maximize2 className="w-3 h-3" />
              Fullscreen
            </Badge>
          )}
        </div>

        {/* Difficulty Mix Bar */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Difficulty mix</span>
            <span className="font-mono tabular-nums">
              {mixTotal > 0 ? `${easy}E · ${medium}M · ${hard}H` : `${exam.questionCount} items`}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800 flex gap-0.5">
            <div style={{ width: `${easyPct}%` }} className="bg-emerald-500 rounded-l-full" />
            <div style={{ width: `${mediumPct}%` }} className="bg-amber-500" />
            <div style={{ width: `${hardPct}%` }} className="bg-rose-500 rounded-r-full" />
          </div>
        </div>

        {/* Window Timeline Bar */}
        <div className="rounded-xl bg-slate-100/80 dark:bg-[#0B1020]/60 border border-slate-200/70 dark:border-slate-800/80 px-3 py-2.5 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-600 dark:text-slate-300 font-medium">
              Opens {formatShortDateTime(exam.startTimeUtc, displayTimezone)} → Closes{' '}
              {formatShortDateTime(exam.endTimeUtc, displayTimezone)}
            </span>
            {(exam.status === 'Available' || exam.status === 'InProgress') && (
              <span className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                closes in {formatRelativeRemaining(closesInMs)}
              </span>
            )}
            {exam.status === 'Upcoming' && (
              <span className="font-mono text-indigo-600 dark:text-indigo-300 tabular-nums">
                opens in {formatRelativeRemaining(opensInMs)}
              </span>
            )}
          </div>
          <div className="h-1 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full bg-gradient-to-r ${subjectVis.bar}`}
              style={{ width: `${windowPct}%` }}
            />
          </div>
        </div>

        {exam.status === 'Terminated' && exam.terminationReason && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
            Terminated: {exam.terminationReason}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div
        className={`flex items-center justify-between gap-3 ${
          variant === 'list'
            ? 'md:flex-col md:items-end md:min-w-[190px] pt-3 md:pt-0 border-t md:border-t-0 md:border-l border-slate-200/70 dark:border-slate-800 md:pl-5'
            : 'pt-3 border-t border-slate-200/70 dark:border-slate-800'
        }`}
      >
        {exam.status === 'Available' && (
          <>
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">Ready to begin</span>
            <Button onClick={() => onStart(exam.id)} leftIcon={<Play className="w-4 h-4" />}>
              Start Exam
            </Button>
          </>
        )}

        {exam.status === 'Upcoming' && (
          <>
            <span className="text-xs text-slate-500 dark:text-slate-400">Scheduled</span>
            <Button
              disabled
              variant="secondary"
              className="!opacity-90 font-mono tabular-nums"
              onClick={() => onCountdownExpire?.()}
            >
              Opens in {formatCountdownMs(opensInMs)}
            </Button>
          </>
        )}

        {exam.status === 'InProgress' && exam.attemptId && (
          <>
            <span className="text-xs font-mono text-cyan-600 dark:text-cyan-300 tabular-nums">
              {formatCountdownMs(resumeLeftMs)} left
            </span>
            <Button onClick={() => onResume(exam.attemptId!)} leftIcon={<RotateCcw className="w-4 h-4" />}>
              Resume
            </Button>
          </>
        )}

        {exam.status === 'Completed' && exam.attemptId && (
          <>
            {exam.isResultPublished && exam.result ? (
              <div className="flex items-center gap-2.5">
                <ProgressRing
                  value={exam.result.percentage}
                  size={44}
                  strokeWidth={4}
                  tone={exam.result.isPassed ? 'emerald' : 'rose'}
                />
                <div className="text-xs">
                  <p className="font-semibold text-slate-800 dark:text-slate-100">
                    {exam.result.marksObtained}/{exam.result.totalMarks}
                  </p>
                  <p className={exam.result.isPassed ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}>
                    {exam.result.isPassed ? 'Passed' : 'Not passed'}
                  </p>
                </div>
              </div>
            ) : (
              <span className="text-xs text-slate-500 dark:text-slate-400">Results pending</span>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => onViewResult(exam.attemptId!)}
              leftIcon={<Award className="w-4 h-4" />}
            >
              View result
            </Button>
          </>
        )}

        {exam.status === 'Terminated' && (
          <>
            <span className="text-xs font-medium text-rose-600 dark:text-rose-400">Disqualified</span>
            <Tooltip content="Not allowed to retake">
              <Button disabled variant="danger" title="Not allowed to retake" leftIcon={<Lock className="w-3.5 h-3.5" />}>
                Retake Blocked
              </Button>
            </Tooltip>
          </>
        )}

        {exam.status === 'Missed' && (
          <>
            <span className="text-xs font-medium text-amber-600 dark:text-amber-400">Window closed</span>
            <Button disabled variant="secondary" className="!opacity-80">
              Missed
            </Button>
          </>
        )}
      </div>
    </motion.article>
  );
}
