import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Download, Edit2, Globe, Lock, Send } from 'lucide-react';
import { examsApi, monitoringApi, resultsApi } from '../../api/endpoints';
import { useServerClock } from '../../hooks/useServerClock';
import { formatUtcInTimezone } from '../../utils/time';
import { getApiErrorMessage } from '../../utils/errors';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Select } from '../../components/ui/Select';
import { Tabs } from '../../components/ui/Tabs';
import { CardSkeletonGrid } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { ExamWizardModal } from '../../components/exams/ExamWizardModal';

export function ExamDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { displayTimezone } = useServerClock();

  const [activeTab, setActiveTab] = useState('overview');
  const [editOpen, setEditOpen] = useState(false);
  const [logStudentFilter, setLogStudentFilter] = useState('');
  const [logEventFilter, setLogEventFilter] = useState('');
  const [logPage, setLogPage] = useState(1);

  const examQ = useQuery({
    queryKey: ['exam', id],
    queryFn: () => examsApi.get(id),
    enabled: Boolean(id),
  });

  const resultsQ = useQuery({
    queryKey: ['exam-results', id],
    queryFn: () => resultsApi.byExam(id),
    enabled: Boolean(id) && activeTab === 'results',
  });

  const logsQ = useQuery({
    queryKey: ['exam-logs', id, logStudentFilter, logEventFilter, logPage],
    queryFn: () =>
      monitoringApi.examLogs(id, {
        studentId: logStudentFilter || undefined,
        eventType: logEventFilter || undefined,
        page: logPage,
        pageSize: 25,
      }),
    enabled: Boolean(id) && activeTab === 'logs',
  });

  const summaryQ = useQuery({
    queryKey: ['exam-monitoring-summary', id],
    queryFn: () => monitoringApi.examSummary(id),
    enabled: Boolean(id) && activeTab === 'logs',
  });

  const publishMut = useMutation({
    mutationFn: () => examsApi.publish(id),
    onSuccess: () => {
      toast.success('Exam published');
      queryClient.invalidateQueries({ queryKey: ['exam', id] });
      queryClient.invalidateQueries({ queryKey: ['exams'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const unpublishMut = useMutation({
    mutationFn: () => examsApi.unpublish(id),
    onSuccess: () => {
      toast.success('Exam unpublished');
      queryClient.invalidateQueries({ queryKey: ['exam', id] });
      queryClient.invalidateQueries({ queryKey: ['exams'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const publishResultsMut = useMutation({
    mutationFn: () => examsApi.publishResults(id),
    onSuccess: () => {
      toast.success('Results published to students');
      queryClient.invalidateQueries({ queryKey: ['exam', id] });
      queryClient.invalidateQueries({ queryKey: ['exams'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const exportCsv = () => {
    const rows = resultsQ.data ?? [];
    if (rows.length === 0) {
      toast.error('No results to export');
      return;
    }
    const headers = [
      'Student',
      'Email',
      'Status',
      'MarksObtained',
      'TotalMarks',
      'Percentage',
      'Passed',
      'Terminated',
      'TerminationReason',
      'Violations',
      'SubmittedAtUtc',
    ];
    const csvLines = [
      headers.join(','),
      ...rows.map((r) =>
        [
          `"${r.studentName.replace(/"/g, '""')}"`,
          r.studentEmail,
          r.attemptStatus,
          r.marksObtained,
          r.totalMarks,
          r.percentage,
          r.isPassed,
          r.isTerminated,
          `"${(r.terminationReason ?? '').replace(/"/g, '""')}"`,
          r.violationCount,
          r.submittedAtUtc ?? '',
        ].join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${examQ.data?.title.replace(/\s+/g, '_') ?? 'exam'}_results.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Results CSV downloaded');
  };

  if (examQ.isLoading) return <CardSkeletonGrid />;
  if (!examQ.data) {
    return (
      <EmptyState
        title="Examination not found"
        description="You may not have access to this examination."
        action={<Button onClick={() => navigate('/exams')}>Back to Examinations</Button>}
      />
    );
  }

  const exam = examQ.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => navigate('/exams')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-indigo-600"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Examinations
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight">{exam.title}</h1>
            <Badge tone={exam.status === 'Active' ? 'emerald' : exam.status === 'Upcoming' ? 'indigo' : 'neutral'}>
              {exam.status}
            </Badge>
            <Badge tone={exam.isPublished ? 'sky' : 'amber'}>{exam.isPublished ? 'Published' : 'Draft'}</Badge>
            {exam.isResultPublished && <Badge tone="emerald">Results Published</Badge>}
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {exam.subjectCode} — {exam.subjectName} · {formatUtcInTimezone(exam.startTimeUtc, displayTimezone)} →{' '}
            {formatUtcInTimezone(exam.endTimeUtc, displayTimezone)} ({displayTimezone})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            disabled={exam.hasAttempts}
            onClick={() => setEditOpen(true)}
            leftIcon={<Edit2 className="w-4 h-4" />}
            title={exam.hasAttempts ? 'Locked once student attempts exist' : 'Edit examination'}
          >
            Edit
          </Button>
          {exam.isPublished ? (
            <Button
              variant="secondary"
              onClick={() => unpublishMut.mutate()}
              isLoading={unpublishMut.isPending}
              leftIcon={<Lock className="w-4 h-4" />}
            >
              Unpublish
            </Button>
          ) : (
            <Button
              onClick={() => publishMut.mutate()}
              isLoading={publishMut.isPending}
              leftIcon={<Globe className="w-4 h-4" />}
            >
              Publish
            </Button>
          )}
          {!exam.isResultPublished && (
            <Button
              variant="outline"
              onClick={() => publishResultsMut.mutate()}
              isLoading={publishResultsMut.isPending}
              leftIcon={<Send className="w-4 h-4" />}
            >
              Publish Results
            </Button>
          )}
        </div>
      </div>

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'overview', label: 'Overview', count: exam.questionCount },
          { id: 'participants', label: 'Participants', count: exam.assignedCount },
          { id: 'results', label: 'Results', count: exam.attemptCount },
          { id: 'logs', label: 'Activity Logs' },
        ]}
      />

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-1">
              <p className="text-xs text-slate-500">Timing Policy</p>
              <p className="font-semibold">
                {exam.timingMode === 'FixedWindow'
                  ? 'Fixed Window (all end together)'
                  : `Per-Student (${exam.durationMinutes} min)`}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-1">
              <p className="text-xs text-slate-500">Scoring Rules</p>
              <p className="font-semibold">
                Total {exam.totalMarks} · Pass {exam.passingMarks} · Wrong -{exam.negativeMarkPerWrong}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-1">
              <p className="text-xs text-slate-500">Proctoring</p>
              <p className="font-semibold">
                {exam.enforceProctoring ? `Strict (Max ${exam.maxViolations} violations)` : 'Log Only'} ·{' '}
                {exam.requireFullscreen ? 'Fullscreen Required' : 'Fullscreen Optional'}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h2 className="text-base font-semibold mb-3">Selected Questions ({exam.questions.length})</h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {exam.questions.map((q) => (
                <div key={q.questionId} className="py-3 flex items-start justify-between gap-4 text-sm">
                  <div>
                    <span className="font-mono text-xs text-slate-400 mr-2">Q{q.displayOrder}.</span>
                    <span className="font-medium">{q.text}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge tone={q.difficulty === 'Easy' ? 'emerald' : q.difficulty === 'Medium' ? 'amber' : 'rose'}>
                      {q.difficulty}
                    </Badge>
                    <Badge tone="neutral" className="font-mono">{q.effectiveMarks}m</Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'participants' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          {exam.participants.length === 0 ? (
            <EmptyState title="No students assigned" description="Edit the exam to assign students." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Attempt Status</th>
                    <th className="px-4 py-3">Started</th>
                    <th className="px-4 py-3">Submitted</th>
                    <th className="px-4 py-3">Violations</th>
                    <th className="px-4 py-3">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {exam.participants.map((p) => (
                    <tr key={p.studentId}>
                      <td className="px-4 py-3">
                        <p className="font-medium">{p.fullName}</p>
                        <p className="text-xs font-mono text-slate-500">{p.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          tone={
                            p.attemptStatus === 'Terminated'
                              ? 'rose'
                              : p.attemptStatus === 'Submitted' || p.attemptStatus === 'AutoSubmitted'
                                ? 'emerald'
                                : p.attemptStatus === 'InProgress'
                                  ? 'sky'
                                  : 'neutral'
                          }
                        >
                          {p.attemptStatus ?? 'Not Started'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs">{formatUtcInTimezone(p.startedAtUtc, displayTimezone)}</td>
                      <td className="px-4 py-3 text-xs">{formatUtcInTimezone(p.submittedAtUtc, displayTimezone)}</td>
                      <td className="px-4 py-3 font-mono">{p.violationCount}</td>
                      <td className="px-4 py-3 text-xs text-rose-600 dark:text-rose-400">{p.terminationReason ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'results' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button variant="outline" onClick={exportCsv} leftIcon={<Download className="w-4 h-4" />}>
              Export CSV
            </Button>
          </div>
          {!resultsQ.data || resultsQ.data.length === 0 ? (
            <EmptyState title="No evaluated results yet" description="Results are generated automatically when attempts are finalized." />
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Marks</th>
                    <th className="px-4 py-3">%</th>
                    <th className="px-4 py-3">C / W / U</th>
                    <th className="px-4 py-3">Outcome</th>
                    <th className="px-4 py-3">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {resultsQ.data.map((r) => (
                    <tr key={r.id} className={r.isTerminated ? 'bg-rose-50/50 dark:bg-rose-950/20' : undefined}>
                      <td className="px-4 py-3">
                        <p className="font-medium">{r.studentName}</p>
                        <p className="text-xs font-mono text-slate-500">{r.studentEmail}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={r.isTerminated ? 'rose' : r.attemptStatus === 'AutoSubmitted' ? 'amber' : 'sky'}>
                          {r.attemptStatus}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold">
                        {r.marksObtained} / {r.totalMarks}
                      </td>
                      <td className="px-4 py-3 font-mono">{r.percentage}%</td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {r.correctCount} / {r.wrongCount} / {r.unansweredCount}
                      </td>
                      <td className="px-4 py-3">
                        {r.isTerminated ? (
                          <Badge tone="rose">Terminated (Fail)</Badge>
                        ) : (
                          <Badge tone={r.isPassed ? 'emerald' : 'rose'}>{r.isPassed ? 'Passed' : 'Failed'}</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-rose-600 dark:text-rose-400">{r.terminationReason ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'logs' && (
        <div className="space-y-6">
          {/* Per-student summary */}
          {summaryQ.data && summaryQ.data.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h3 className="text-sm font-semibold mb-3">Per-Student Monitoring Summary</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
                    <tr>
                      <th className="py-2 pr-3">Student</th>
                      <th className="py-2 px-2">Violations</th>
                      <th className="py-2 px-2">Tab</th>
                      <th className="py-2 px-2">Blur</th>
                      <th className="py-2 px-2">Fullscreen</th>
                      <th className="py-2 px-2">Copy/Paste</th>
                      <th className="py-2 px-2">Reload</th>
                      <th className="py-2 pl-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {summaryQ.data.map((s) => (
                      <tr key={s.studentId}>
                        <td className="py-2 pr-3 font-medium">{s.studentName}</td>
                        <td className="py-2 px-2 font-mono font-semibold">{s.violationCount}</td>
                        <td className="py-2 px-2 font-mono">{s.tabSwitchCount}</td>
                        <td className="py-2 px-2 font-mono">{s.windowBlurCount}</td>
                        <td className="py-2 px-2 font-mono">{s.fullscreenExitCount}</td>
                        <td className="py-2 px-2 font-mono">{s.copyPasteCutCount}</td>
                        <td className="py-2 px-2 font-mono">{s.pageReloadCount}</td>
                        <td className="py-2 pl-2">
                          <Badge tone={s.attemptStatus === 'Terminated' ? 'rose' : 'neutral'}>
                            {s.attemptStatus ?? 'Not Started'}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Filters & Timeline */}
          <div className="flex flex-wrap items-center gap-3">
            <Select
              aria-label="Filter logs by student"
              value={logStudentFilter}
              onChange={(e) => {
                setLogStudentFilter(e.target.value);
                setLogPage(1);
              }}
              options={[
                { value: '', label: 'All Students' },
                ...exam.participants.map((p) => ({ value: p.studentId, label: p.fullName })),
              ]}
            />
            <Select
              aria-label="Filter logs by event type"
              value={logEventFilter}
              onChange={(e) => {
                setLogEventFilter(e.target.value);
                setLogPage(1);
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

          {!logsQ.data || logsQ.data.items.length === 0 ? (
            <EmptyState title="No activity logs matching filters" description="Events reported during attempts appear here in real time." />
          ) : (
            <div className="space-y-2.5">
              {logsQ.data.items.map((log) => (
                <div
                  key={log.id}
                  className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
                    log.triggeredTermination
                      ? 'border-rose-300 bg-rose-50/70 dark:border-rose-800 dark:bg-rose-950/30'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm">{log.studentName}</span>
                      <Badge tone={log.triggeredTermination ? 'rose' : log.countedAsViolation ? 'amber' : 'neutral'}>
                        {log.eventType}
                      </Badge>
                      {log.triggeredTermination && <Badge tone="rose">Triggered Termination</Badge>}
                      {!log.countedAsViolation && <Badge tone="neutral">Not Counted</Badge>}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{log.warningMessage}</p>
                  </div>
                  <div className="text-right text-xs font-mono text-slate-500">
                    <p>{formatUtcInTimezone(log.occurredAtUtc, displayTimezone)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <ExamWizardModal open={editOpen} onClose={() => setEditOpen(false)} existingExam={exam} />
    </div>
  );
}
