import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Clock, Maximize2, Play, ShieldAlert, ShieldCheck } from 'lucide-react';
import { attemptsApi, studentExamsApi } from '../../api/endpoints';
import { useServerClock } from '../../hooks/useServerClock';
import { formatHumanDuration, formatUtcInTimezone } from '../../utils/time';
import { getApiErrorMessage } from '../../utils/errors';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { CardSkeletonGrid } from '../../components/ui/Skeleton';

export function ExamInstructionsPage() {
  const { examId = '' } = useParams();
  const navigate = useNavigate();
  const { getServerNowMs, displayTimezone, syncFromServerTimestamp } = useServerClock();

  const [agreed, setAgreed] = useState(false);
  const [starting, setStarting] = useState(false);

  const infoQ = useQuery({
    queryKey: ['student-exam-instructions', examId],
    queryFn: async () => {
      const data = await studentExamsApi.instructions(examId);
      syncFromServerTimestamp(data.serverNowUtc);
      return data;
    },
    enabled: Boolean(examId),
  });

  const handleStart = async () => {
    if (!infoQ.data) return;
    const exam = infoQ.data;

    if (exam.requireFullscreen && (!document.fullscreenEnabled || typeof document.documentElement.requestFullscreen !== 'function')) {
      toast.error('Please use desktop Chrome, Edge or Firefox (Fullscreen API is required for this exam).');
      return;
    }

    setStarting(true);
    try {
      const attempt = await attemptsApi.startOrResume(examId);
      if (exam.requireFullscreen && !document.fullscreenElement) {
        try {
          await document.documentElement.requestFullscreen();
        } catch {
          // If fullscreen request was blocked by browser timing, the Resume interstitial inside ExamTakingPage will prompt one click
        }
      }
      navigate(`/student/attempts/${attempt.attemptId}`, { replace: true });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to start examination.'));
    } finally {
      setStarting(false);
    }
  };

  if (infoQ.isLoading) return <CardSkeletonGrid />;
  if (!infoQ.data) return null;

  const exam = infoQ.data;
  const serverNowMs = getServerNowMs();
  const effectiveDeadlineMs = new Date(exam.computedEffectiveDeadlineIfStartedNowUtc).getTime();
  const remainingIfStartNowMs = Math.max(0, effectiveDeadlineMs - serverNowMs);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <button
        type="button"
        onClick={() => navigate('/student/exams')}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-indigo-600"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to My Exams
      </button>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Badge tone="indigo">{exam.subjectCode} · {exam.subjectName}</Badge>
            <h1 className="mt-2 text-2xl font-bold">{exam.title}</h1>
          </div>
          <Badge tone={exam.status === 'Available' || exam.status === 'InProgress' ? 'emerald' : 'rose'}>
            {exam.status}
          </Badge>
        </div>

        {/* Effective Deadline Notice */}
        <div className="rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 p-4 flex items-start gap-3">
          <Clock className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
          <div className="text-sm text-indigo-900 dark:text-indigo-100 space-y-1">
            <p className="font-semibold">
              {exam.timingMode === 'FixedWindow'
                ? `This exam ends at ${formatUtcInTimezone(exam.endTimeUtc, displayTimezone)} for everyone.`
                : `You will have ${exam.durationMinutes} minutes once you start. The timer cannot be paused.`}
            </p>
            <p className="text-xs text-indigo-700 dark:text-indigo-300">
              {exam.timingMode === 'PerStudentDuration'
                ? `Capped at ${formatUtcInTimezone(exam.endTimeUtc, displayTimezone)}. `
                : ''}
              If you start right now, you will have <strong>{formatHumanDuration(remainingIfStartNowMs)}</strong> until{' '}
              {formatUtcInTimezone(exam.computedEffectiveDeadlineIfStartedNowUtc, displayTimezone)} ({displayTimezone}).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
            <p className="text-xs text-slate-500">Questions</p>
            <p className="mt-1 text-lg font-bold font-mono">{exam.questionCount}</p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
            <p className="text-xs text-slate-500">Total Marks</p>
            <p className="mt-1 text-lg font-bold font-mono">{exam.totalMarks}</p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
            <p className="text-xs text-slate-500">Passing Marks</p>
            <p className="mt-1 text-lg font-bold font-mono">{exam.passingMarks}</p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
            <p className="text-xs text-slate-500">Wrong Penalty</p>
            <p className="mt-1 text-lg font-bold font-mono">-{exam.negativeMarkPerWrong}</p>
          </div>
        </div>

        {exam.instructions && (
          <div className="space-y-1.5">
            <h2 className="text-sm font-semibold">Exam Instructions</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">{exam.instructions}</p>
          </div>
        )}

        {/* Monitoring & Strict Proctoring Rules */}
        <div className="rounded-2xl border border-rose-200 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/30 p-4 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-rose-800 dark:text-rose-200">
            <ShieldAlert className="w-4 h-4" /> Activity Monitoring &amp; Policy Enforcement
          </div>
          <p className="text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
            {exam.enforceProctoring
              ? exam.maxViolations === 1
                ? 'Strict Proctoring Active: Switching tabs, losing window focus, leaving fullscreen, copy/cut/paste, right-click, or restricted shortcuts will END your exam immediately, evaluate saved answers, and block retakes.'
                : `Proctoring Active: Tab switches, focus loss, fullscreen exits, copy/cut/paste, right-click, and restricted shortcuts are recorded and enforced. Reaching ${exam.maxViolations} violations will terminate your exam with no retake.`
              : 'Monitoring Notice: Tab switches, fullscreen exits, and copy/cut/paste events are recorded for examiner review.'}{' '}
            Browser monitoring records and enforces rules on a best-effort basis and cannot guarantee prevention against external devices.
          </p>
          {exam.requireFullscreen && (
            <p className="text-xs text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
              <Maximize2 className="w-3.5 h-3.5" /> Fullscreen mode is required throughout this attempt.
            </p>
          )}
        </div>

        <label className="flex items-start gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
          />
          <span className="text-sm">
            I understand the examination rules, timer policy, and activity monitoring terms.
          </span>
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="ghost" onClick={() => navigate('/student/system-check')} leftIcon={<ShieldCheck className="w-4 h-4" />}>
            Run System Check
          </Button>
          <div className="flex items-center gap-3">
            <Button variant="outline" onClick={() => navigate('/student/exams')}>
              Cancel
            </Button>
            <Button
              disabled={!agreed || (exam.status !== 'Available' && exam.status !== 'InProgress')}
              isLoading={starting}
              onClick={handleStart}
              leftIcon={<Play className="w-4 h-4" />}
              size="lg"
            >
              {exam.status === 'InProgress' ? 'Resume Exam' : 'Start Exam'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
