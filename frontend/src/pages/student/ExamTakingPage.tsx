import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import toast from 'react-hot-toast';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eraser,
  Flag,
  Maximize2,
  Send,
  WifiOff,
} from 'lucide-react';
import { attemptsApi } from '../../api/endpoints';
import { useServerClock } from '../../hooks/useServerClock';
import { useExamMonitor } from '../../hooks/useExamMonitor';
import { getApiErrorMessage } from '../../utils/errors';
import { getSubjectVisual } from '../../utils/subjects';
import type { AttemptDetailDto } from '../../types';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Countdown } from '../../components/ui/Countdown';
import { Modal } from '../../components/ui/Modal';
import { ProgressRing } from '../../components/ui/ProgressRing';
import { CardSkeletonGrid } from '../../components/ui/Skeleton';

export function ExamTakingPage() {
  const { attemptId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { getServerNowMs, syncFromServerTimestamp } = useServerClock();

  const [attempt, setAttempt] = useState<AttemptDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | null>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'offline'>('idle');
  const [isFullscreenActive, setIsFullscreenActive] = useState(() => Boolean(document.fullscreenElement));
  const [terminatedReason, setTerminatedReason] = useState<string | null>(null);
  const [autoSubmitted, setAutoSubmitted] = useState(false);
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const debounceTimers = useRef<Record<string, number>>({});
  const reloadLoggedRef = useRef(false);
  const answerQueueKey = `examsphere_answer_queue_${attemptId}`;

  const loadAttempt = useCallback(async () => {
    try {
      const data = await attemptsApi.get(attemptId);
      syncFromServerTimestamp(data.serverNowUtc);
      setAttempt(data);

      const initialAnswers: Record<string, string | null> = {};
      for (const sa of data.savedAnswers) {
        initialAnswers[sa.questionId] = sa.selectedOptionId ?? null;
      }
      setAnswers(initialAnswers);

      if (data.status === 'Terminated') {
        setTerminatedReason(data.terminationReason ?? 'Attempt was terminated due to a policy violation.');
      } else if (data.status === 'AutoSubmitted') {
        setAutoSubmitted(true);
      } else if (data.status === 'Submitted') {
        navigate(`/student/results/${data.attemptId}`, { replace: true });
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to load attempt.'));
      navigate('/student/exams', { replace: true });
    } finally {
      setLoading(false);
    }
  }, [attemptId, navigate, syncFromServerTimestamp]);

  useEffect(() => {
    loadAttempt();
  }, [loadAttempt]);

  useEffect(() => {
    const onFs = () => setIsFullscreenActive(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const isInProgress = attempt?.status === 'InProgress' && !terminatedReason && !autoSubmitted;
  const needsFullscreenGate = Boolean(isInProgress && attempt?.requireFullscreen && !isFullscreenActive);
  const armed = Boolean(isInProgress && !needsFullscreenGate);

  const monitor = useExamMonitor({
    attemptId,
    armed,
    isInProgress: Boolean(isInProgress),
    requireFullscreen: Boolean(attempt?.requireFullscreen),
    initialViolationCount: attempt?.violationCount ?? 0,
    maxViolations: attempt?.maxViolations ?? 1,
    onTerminated: (reason) => {
      setTerminatedReason(reason);
      queryClient.invalidateQueries({ queryKey: ['student-exams'] });
    },
  });

  // Log PageReload once when resuming an InProgress attempt
  useEffect(() => {
    if (attempt?.status === 'InProgress' && attempt.isResumed && !reloadLoggedRef.current) {
      reloadLoggedRef.current = true;
      monitor.reportPageReload();
    }
  }, [attempt, monitor]);

  const flushAnswerQueue = useCallback(async () => {
    if (!isInProgress) return;
    try {
      const raw = localStorage.getItem(answerQueueKey);
      if (!raw) return;
      const pending: Record<string, string | null> = JSON.parse(raw);
      const entries = Object.entries(pending);
      if (!entries.length) return;

      for (const [qId, optId] of entries) {
        await attemptsApi.saveAnswer(attemptId, qId, optId);
        delete pending[qId];
      }
      localStorage.removeItem(answerQueueKey);
      setSaveState('saved');
    } catch {
      setSaveState('offline');
    }
  }, [answerQueueKey, attemptId, isInProgress]);

  useEffect(() => {
    const onOnline = () => flushAnswerQueue();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [flushAnswerQueue]);

  const persistAnswer = useCallback(
    (questionId: string, selectedOptionId: string | null) => {
      setAnswers((prev) => ({ ...prev, [questionId]: selectedOptionId }));
      setSaveState('saving');

      if (debounceTimers.current[questionId]) {
        window.clearTimeout(debounceTimers.current[questionId]);
      }

      debounceTimers.current[questionId] = window.setTimeout(async () => {
        try {
          await attemptsApi.saveAnswer(attemptId, questionId, selectedOptionId);
          setSaveState('saved');
        } catch (err) {
          if (axios.isAxiosError(err) && err.response?.status === 409) {
            const detail = (err.response.data as { detail?: string })?.detail ?? '';
            if (detail.toLowerCase().includes('terminated')) {
              setTerminatedReason(detail);
            } else {
              setAutoSubmitted(true);
            }
            return;
          }
          setSaveState('offline');
          try {
            const raw = localStorage.getItem(answerQueueKey);
            const q: Record<string, string | null> = raw ? JSON.parse(raw) : {};
            q[questionId] = selectedOptionId;
            localStorage.setItem(answerQueueKey, JSON.stringify(q));
          } catch {
            // ignore storage errors
          }
        }
      }, 300);
    },
    [answerQueueKey, attemptId]
  );

  const currentQuestion = attempt?.questions[currentIndex];

  // Keyboard navigation (1-4 select option, Left/Right navigate)
  useEffect(() => {
    if (!armed || !attempt || !currentQuestion || submitConfirmOpen || monitor.warningModal) return;

    const onKey = (e: KeyboardEvent) => {
      if (['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        const opt = currentQuestion.options[idx];
        if (opt) persistAnswer(currentQuestion.questionId, opt.id);
      } else if (e.key === 'ArrowRight') {
        setCurrentIndex((i) => Math.min(attempt.questions.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setCurrentIndex((i) => Math.max(0, i - 1));
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [armed, attempt, currentQuestion, persistAnswer, submitConfirmOpen, monitor.warningModal]);

  const counts = useMemo(() => {
    const total = attempt?.questions.length ?? 0;
    const answered = attempt?.questions.filter((q) => Boolean(answers[q.questionId])).length ?? 0;
    const flaggedCount = attempt?.questions.filter((q) => Boolean(flagged[q.questionId])).length ?? 0;
    return { total, answered, unanswered: total - answered, flagged: flaggedCount };
  }, [attempt, answers, flagged]);

  const handleManualSubmit = async () => {
    setSubmitting(true);
    try {
      await flushAnswerQueue();
      await attemptsApi.submit(attemptId);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => undefined);
      }
      toast.success('Examination submitted! Showing your result.');
      queryClient.invalidateQueries({ queryKey: ['student-exams'] });
      queryClient.invalidateQueries({ queryKey: ['my-results'] });
      queryClient.invalidateQueries({ queryKey: ['my-result-detail', attemptId] });
      queryClient.invalidateQueries({ queryKey: ['student-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['student-analytics'] });
      queryClient.invalidateQueries({ queryKey: ['student-subjects'] });
      navigate(`/student/results/${attemptId}`, { replace: true });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Submission failed.'));
      await loadAttempt();
    } finally {
      setSubmitting(false);
      setSubmitConfirmOpen(false);
    }
  };

  const handleTimerExpire = useCallback(async () => {
    try {
      const fresh = await attemptsApi.get(attemptId);
      setAttempt(fresh);
    } catch {
      // ignore
    }
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => undefined);
    }
    setAutoSubmitted(true);
    queryClient.invalidateQueries({ queryKey: ['student-exams'] });
    queryClient.invalidateQueries({ queryKey: ['my-results'] });
    queryClient.invalidateQueries({ queryKey: ['student-dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['student-analytics'] });
  }, [attemptId, queryClient]);

  const enterFullscreen = async () => {
    try {
      await document.documentElement.requestFullscreen();
      setIsFullscreenActive(true);
      monitor.dismissWarning();
    } catch {
      toast.error('Please allow fullscreen mode in your browser to continue.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen p-8 bg-slate-50 dark:bg-slate-950">
        <CardSkeletonGrid />
      </div>
    );
  }

  if (!attempt) return null;

  // Full-page Terminated Lock Screen
  if (terminatedReason || attempt.status === 'Terminated') {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#F6F7FB] dark:bg-[#0B1020]">
        <div className="max-w-lg w-full gradient-border p-8 text-center shadow-2xl space-y-5">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-500">
            <AlertOctagon className="w-9 h-9" />
          </div>
          <h1 className="text-2xl font-bold text-rose-600 dark:text-rose-400">Exam Terminated</h1>
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            {terminatedReason || attempt.terminationReason}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Your answers saved so far were evaluated and sent to your examiner. You cannot retake this exam.
          </p>
          <Button onClick={() => navigate('/student/exams', { replace: true })} size="lg">
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  // Auto-submitted screen
  if (autoSubmitted || attempt.status === 'AutoSubmitted') {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#F6F7FB] dark:bg-[#0B1020]">
        <div className="max-w-lg w-full gradient-border p-8 text-center shadow-2xl space-y-5">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-500">
            <Clock className="w-9 h-9" />
          </div>
          <h1 className="text-2xl font-bold">Time&apos;s Up — Attempt Submitted Automatically</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            The server finalized your attempt at the exact deadline and evaluated all saved responses.
          </p>
          <div className="flex justify-center gap-3">
            <Button variant="outline" onClick={() => navigate('/student/exams', { replace: true })}>
              My Exams
            </Button>
            <Button onClick={() => navigate(`/student/results/${attemptId}`, { replace: true })}>
              View My Result
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Resume fullscreen interstitial (after page refresh)
  if (needsFullscreenGate) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#0B1020] text-white no-print-exam">
        <div className="max-w-md w-full gradient-border p-8 text-center space-y-5 shadow-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
            <Maximize2 className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold">Resume Examination in Fullscreen</h1>
          <p className="text-sm text-slate-300">
            Your timer continues running on the server. Click below to re-enter fullscreen and resume your attempt.
          </p>
          <div className="flex justify-center">
            <Countdown targetUtc={attempt.deadlineUtc} getServerNowMs={getServerNowMs} onExpire={handleTimerExpire} className="!text-base !px-4 !py-2" />
          </div>
          <Button onClick={enterFullscreen} size="lg" className="w-full" leftIcon={<Maximize2 className="w-4 h-4" />}>
            Resume Exam
          </Button>
        </div>
      </div>
    );
  }

  const subjectVis = getSubjectVisual(undefined, attempt.subjectName);
  const progressPct = counts.total > 0 ? Math.round((counts.answered / counts.total) * 100) : 0;
  const optionLetters = ['A', 'B', 'C', 'D'];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7FB] dark:bg-[#0B1020] text-slate-900 dark:text-slate-100 no-print-exam">
      {/* Slim Glass Top Focus Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 dark:border-slate-800/80 surface-glass px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${subjectVis.bg} ${subjectVis.text} ${subjectVis.border}`}>
            {subjectVis.icon}
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold truncate">{attempt.examTitle}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
              {attempt.subjectName} · Answered {counts.answered} / {counts.total}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {saveState === 'saving' && <Badge tone="indigo">Saving…</Badge>}
          {saveState === 'saved' && (
            <Badge tone="emerald">
              <CheckCircle2 className="w-3 h-3" /> Saved
            </Badge>
          )}
          {saveState === 'offline' && (
            <Badge tone="amber">
              <WifiOff className="w-3 h-3" /> Offline, will retry
            </Badge>
          )}

          {attempt.enforceProctoring && (
            <Badge tone={monitor.violationCount > 0 ? 'rose' : 'neutral'} className="font-mono">
              Violations: {monitor.violationCount}/{attempt.maxViolations}
            </Badge>
          )}

          <Countdown
            targetUtc={attempt.deadlineUtc}
            getServerNowMs={getServerNowMs}
            onExpire={handleTimerExpire}
            className="!text-sm !px-3.5 !py-1.5"
          />

          <Button onClick={() => setSubmitConfirmOpen(true)} leftIcon={<Send className="w-4 h-4" />}>
            Submit Exam
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Centered Question Card with Subject Accent */}
        <div
          className="lg:col-span-3 surface-card rounded-2xl overflow-hidden flex flex-col justify-between select-none"
          onDragStart={(e) => e.preventDefault()}
        >
          <div className={`h-1.5 w-full bg-gradient-to-r ${subjectVis.bar}`} />
          <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between">
          {currentQuestion ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 dark:border-slate-800 pb-4">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold text-indigo-600 dark:text-indigo-300">
                    Question {currentIndex + 1} of {attempt.questions.length}
                  </span>
                  <Badge tone={currentQuestion.difficulty === 'Easy' ? 'emerald' : currentQuestion.difficulty === 'Medium' ? 'amber' : 'rose'}>
                    {currentQuestion.difficulty}
                  </Badge>
                </div>
                <Badge tone="neutral" className="font-mono">{currentQuestion.marks} marks</Badge>
              </div>

              <p className="text-base sm:text-lg font-medium leading-relaxed">{currentQuestion.text}</p>

              <div className="space-y-3" role="radiogroup" aria-label="Answer options">
                {currentQuestion.options.map((opt, idx) => {
                  const selected = answers[currentQuestion.questionId] === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => persistAnswer(currentQuestion.questionId, opt.id)}
                      className={`w-full text-left rounded-2xl border p-4 transition-all flex items-center gap-3.5 ${
                        selected
                          ? 'border-indigo-500 bg-indigo-500/10 dark:bg-indigo-500/20 ring-2 ring-indigo-500/25 shadow-sm'
                          : 'border-slate-200 dark:border-slate-800 hover:border-indigo-400/60 hover:bg-slate-50/70 dark:hover:bg-[#18224A]/60'
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-bold ${
                          selected
                            ? 'bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm'
                            : 'bg-slate-100 dark:bg-[#18224A] text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {optionLetters[idx] ?? idx + 1}
                      </span>
                      <span className="text-sm sm:text-base">{opt.text}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Controls */}
          <div className="mt-8 pt-4 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!currentQuestion || !answers[currentQuestion.questionId]}
                onClick={() => currentQuestion && persistAnswer(currentQuestion.questionId, null)}
                leftIcon={<Eraser className="w-4 h-4" />}
              >
                Clear Answer
              </Button>
              <Button
                variant={currentQuestion && flagged[currentQuestion.questionId] ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() =>
                  currentQuestion &&
                  setFlagged((prev) => ({
                    ...prev,
                    [currentQuestion.questionId]: !prev[currentQuestion.questionId],
                  }))
                }
                leftIcon={<Flag className="w-4 h-4 text-amber-500" />}
              >
                {currentQuestion && flagged[currentQuestion.questionId] ? 'Flagged' : 'Mark for Review'}
              </Button>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                leftIcon={<ChevronLeft className="w-4 h-4" />}
              >
                Previous
              </Button>
              <Button
                disabled={currentIndex >= attempt.questions.length - 1}
                onClick={() => setCurrentIndex((i) => Math.min(attempt.questions.length - 1, i + 1))}
                leftIcon={<ChevronRight className="w-4 h-4" />}
              >
                Next
              </Button>
            </div>
          </div>
          </div>
        </div>

        {/* Question Palette + Progress Ring */}
        <aside className="surface-card rounded-2xl p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold">Question Palette</h2>
              <p className="text-[11px] text-slate-500 font-mono">{counts.answered} of {counts.total} answered</p>
            </div>
            <ProgressRing value={progressPct} size={48} strokeWidth={5} tone="indigo" />
          </div>
          <div className="grid grid-cols-5 gap-2">
            {attempt.questions.map((q, idx) => {
              const isAnswered = Boolean(answers[q.questionId]);
              const isFlagged = Boolean(flagged[q.questionId]);
              const isCurrent = idx === currentIndex;
              return (
                <button
                  key={q.questionId}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`Jump to question ${idx + 1}`}
                  className={`relative h-10 rounded-xl font-mono text-xs font-semibold transition-all ${
                    isAnswered
                      ? 'bg-emerald-500 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-[#18224A] text-slate-700 dark:text-slate-300'
                  } ${isCurrent ? 'ring-2 ring-indigo-500 ring-offset-2 dark:ring-offset-[#121A33]' : ''}`}
                >
                  {idx + 1}
                  {isFlagged && (
                    <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-amber-400 border border-white dark:border-[#121A33]" />
                  )}
                </button>
              );
            })}
          </div>
          <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 text-xs text-slate-500 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Answered</span>
              <span className="font-mono font-semibold text-emerald-600">{counts.answered}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-slate-300 dark:bg-slate-700" /> Unanswered</span>
              <span className="font-mono font-semibold">{counts.unanswered}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Flagged</span>
              <span className="font-mono font-semibold text-amber-600">{counts.flagged}</span>
            </div>
          </div>
          <p className="text-[11px] text-slate-400">Shortcuts: keys 1–4 select options, ←/→ switch questions.</p>
        </aside>
      </div>

      {/* Warning Modal for Lenient Proctoring */}
      <Modal
        open={Boolean(monitor.warningModal)}
        onClose={() => {
          if (!monitor.warningModal?.needsFullscreen) monitor.dismissWarning();
        }}
        title="Proctoring Policy Warning"
        size="sm"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-amber-500 shrink-0" />
            <p className="text-sm leading-relaxed">{monitor.warningModal?.message}</p>
          </div>
          <div className="flex justify-end gap-2">
            {monitor.warningModal?.needsFullscreen ? (
              <Button onClick={enterFullscreen} leftIcon={<Maximize2 className="w-4 h-4" />}>
                Return to Fullscreen
              </Button>
            ) : (
              <Button onClick={monitor.dismissWarning}>Continue Exam</Button>
            )}
          </div>
        </div>
      </Modal>

      {/* Submit Confirmation Modal */}
      <Modal
        open={submitConfirmOpen}
        onClose={() => setSubmitConfirmOpen(false)}
        title="Submit Examination?"
        size="sm"
      >
        <div className="space-y-4 text-sm">
          <p className="text-slate-600 dark:text-slate-300">
            Once submitted, you cannot modify your answers or re-open this attempt.
          </p>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-3.5 space-y-1 font-mono text-xs">
            <div className="flex justify-between">
              <span>Answered:</span>
              <span className="font-semibold text-emerald-600">{counts.answered}</span>
            </div>
            <div className="flex justify-between">
              <span>Unanswered:</span>
              <span className="font-semibold">{counts.unanswered}</span>
            </div>
            <div className="flex justify-between">
              <span>Marked for review:</span>
              <span className="font-semibold text-amber-600">{counts.flagged}</span>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setSubmitConfirmOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button onClick={handleManualSubmit} isLoading={submitting}>
              Confirm Submit
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
