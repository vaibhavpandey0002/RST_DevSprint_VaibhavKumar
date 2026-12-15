import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Check, ChevronLeft, ChevronRight, ShieldAlert } from 'lucide-react';
import { examsApi, questionsApi, subjectsApi, usersApi } from '../../api/endpoints';
import { useServerClock } from '../../hooks/useServerClock';
import { getApiErrorMessage } from '../../utils/errors';
import { formatUtcInTimezone, toDatetimeLocalValue } from '../../utils/time';
import type { ExamDetailDto, TimingMode } from '../../types';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Badge } from '../ui/Badge';

interface ExamWizardModalProps {
  open: boolean;
  onClose: () => void;
  existingExam?: ExamDetailDto | null;
  onSaved?: (exam: ExamDetailDto) => void;
}

const STEPS = ['Details', 'Schedule & Proctoring', 'Questions', 'Students', 'Review & Publish'];

export function ExamWizardModal({ open, onClose, existingExam, onSaved }: ExamWizardModalProps) {
  const queryClient = useQueryClient();
  const { displayTimezone } = useServerClock();

  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // Step 1
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');

  // Step 2
  const [startLocal, setStartLocal] = useState('');
  const [endLocal, setEndLocal] = useState('');
  const [timingMode, setTimingMode] = useState<TimingMode>('FixedWindow');
  const [durationMinutes, setDurationMinutes] = useState<number>(60);
  const [negativeMarkPerWrong, setNegativeMarkPerWrong] = useState<number>(0);
  const [unansweredMarks, setUnansweredMarks] = useState<number>(0);
  const [enforceProctoring, setEnforceProctoring] = useState(true);
  const [maxViolations, setMaxViolations] = useState(1);
  const [requireFullscreen, setRequireFullscreen] = useState(true);
  const [isResultPublished, setIsResultPublished] = useState(true);

  // Step 3
  const [questionSearch, setQuestionSearch] = useState('');
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [passingMarks, setPassingMarks] = useState<number>(0);

  // Step 4
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

  const subjectsQ = useQuery({ queryKey: ['subjects-active'], queryFn: () => subjectsApi.list({ includeInactive: false }), enabled: open });
  const questionsQ = useQuery({
    queryKey: ['questions-wizard', subjectId],
    queryFn: () => questionsApi.list({ subjectId: subjectId || undefined, page: 1, pageSize: 100 }),
    enabled: open,
  });
  const studentsQ = useQuery({
    queryKey: ['students-picker'],
    queryFn: () => usersApi.studentsPicker(),
    enabled: open,
  });

  useEffect(() => {
    if (!open) return;
    setStep(0);
    if (existingExam) {
      setTitle(existingExam.title);
      setSubjectId(existingExam.subjectId);
      setDescription(existingExam.description ?? '');
      setInstructions(existingExam.instructions ?? '');
      setStartLocal(toDatetimeLocalValue(existingExam.startTimeUtc));
      setEndLocal(toDatetimeLocalValue(existingExam.endTimeUtc));
      setTimingMode(existingExam.timingMode);
      setDurationMinutes(existingExam.durationMinutes ?? 60);
      setNegativeMarkPerWrong(existingExam.negativeMarkPerWrong);
      setUnansweredMarks(existingExam.unansweredMarks);
      setEnforceProctoring(existingExam.enforceProctoring);
      setMaxViolations(existingExam.maxViolations);
      setRequireFullscreen(existingExam.requireFullscreen);
      setIsResultPublished(existingExam.isResultPublished);
      setSelectedQuestionIds(existingExam.questions.map((q) => q.questionId));
      setPassingMarks(existingExam.passingMarks);
      setSelectedStudentIds(existingExam.participants.map((p) => p.studentId));
    } else {
      const now = new Date();
      const start = new Date(now.getTime() + 5 * 60000);
      const end = new Date(now.getTime() + 125 * 60000);
      setTitle('');
      setSubjectId(subjectsQ.data?.[0]?.id ?? '');
      setDescription('');
      setInstructions('Read each question carefully. Only one option is correct.');
      setStartLocal(toDatetimeLocalValue(start.toISOString()));
      setEndLocal(toDatetimeLocalValue(end.toISOString()));
      setTimingMode('FixedWindow');
      setDurationMinutes(60);
      setNegativeMarkPerWrong(0);
      setUnansweredMarks(0);
      setEnforceProctoring(true);
      setMaxViolations(1);
      setRequireFullscreen(true);
      setIsResultPublished(true);
      setSelectedQuestionIds([]);
      setPassingMarks(0);
      setSelectedStudentIds([]);
    }
  }, [open, existingExam, subjectsQ.data]);

  const availableQuestions = useMemo(() => {
    const items = questionsQ.data?.items ?? [];
    if (!questionSearch.trim()) return items;
    const term = questionSearch.toLowerCase();
    return items.filter((q) => q.text.toLowerCase().includes(term) || q.subjectCode.toLowerCase().includes(term));
  }, [questionsQ.data, questionSearch]);

  const runningTotalMarks = useMemo(() => {
    const map = new Map((questionsQ.data?.items ?? []).map((q) => [q.id, q.marks]));
    return selectedQuestionIds.reduce((sum, id) => sum + (map.get(id) ?? 0), 0);
  }, [questionsQ.data, selectedQuestionIds]);

  const filteredStudents = useMemo(() => {
    const items = studentsQ.data ?? [];
    if (!studentSearch.trim()) return items;
    const term = studentSearch.toLowerCase();
    return items.filter((s) => s.fullName.toLowerCase().includes(term) || s.email.toLowerCase().includes(term));
  }, [studentsQ.data, studentSearch]);

  const schedulePreview = useMemo(() => {
    if (!startLocal || !endLocal) return '';
    const startDate = new Date(startLocal);
    const endDate = new Date(endLocal);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) return '';
    const lateStart = new Date(startDate.getTime() + 39 * 60000);
    if (timingMode === 'FixedWindow') {
      return `Fixed window preview: A student starting at ${formatUtcInTimezone(lateStart.toISOString(), displayTimezone)} finishes at ${formatUtcInTimezone(endDate.toISOString(), displayTimezone)} (exact end time).`;
    }
    const perEnd = new Date(Math.min(lateStart.getTime() + durationMinutes * 60000, endDate.getTime()));
    return `Per-student preview: A student starting at ${formatUtcInTimezone(lateStart.toISOString(), displayTimezone)} finishes at ${formatUtcInTimezone(perEnd.toISOString(), displayTimezone)}.`;
  }, [startLocal, endLocal, timingMode, durationMinutes, displayTimezone]);

  const validateStep = (idx: number): string | null => {
    if (idx === 0) {
      if (!title.trim()) return 'Examination title is required.';
      if (!subjectId) return 'Please select a subject.';
    }
    if (idx === 1) {
      if (!startLocal || !endLocal) return 'Start and end times are required.';
      if (new Date(endLocal) <= new Date(startLocal)) return 'End time must be strictly after start time.';
      if (timingMode === 'PerStudentDuration' && (!durationMinutes || durationMinutes <= 0)) {
        return 'Duration minutes must be greater than 0.';
      }
      if (maxViolations < 1 || maxViolations > 10) return 'Max violations must be between 1 and 10.';
    }
    if (idx === 2) {
      if (selectedQuestionIds.length === 0) return 'Select at least 1 question.';
      if (passingMarks < 0 || passingMarks > runningTotalMarks) {
        return `Passing marks (${passingMarks}) must be between 0 and total marks (${runningTotalMarks}).`;
      }
    }
    return null;
  };

  const handleNext = () => {
    const err = validateStep(step);
    if (err) {
      toast.error(err);
      return;
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const handleSave = async (publishNow: boolean) => {
    for (let i = 0; i <= 2; i++) {
      const err = validateStep(i);
      if (err) {
        toast.error(err);
        setStep(i);
        return;
      }
    }

    setSubmitting(true);
    try {
      const startIso = new Date(startLocal).toISOString();
      const endIso = new Date(endLocal).toISOString();

      const basePayload = {
        title: title.trim(),
        description: description.trim() || undefined,
        instructions: instructions.trim() || undefined,
        subjectId,
        passingMarks: 0,
        startTimeUtc: startIso,
        endTimeUtc: endIso,
        timingMode,
        durationMinutes: timingMode === 'PerStudentDuration' ? Number(durationMinutes) : null,
        negativeMarkPerWrong: Number(negativeMarkPerWrong) || 0,
        unansweredMarks: Number(unansweredMarks) || 0,
        enforceProctoring,
        maxViolations: Number(maxViolations),
        requireFullscreen,
        isResultPublished,
      };

      let saved: ExamDetailDto;
      if (existingExam) {
        saved = await examsApi.update(existingExam.id, { ...basePayload, passingMarks: 0 });
      } else {
        saved = await examsApi.create(basePayload);
      }

      saved = await examsApi.setQuestions(saved.id, selectedQuestionIds);
      saved = await examsApi.update(saved.id, {
        ...basePayload,
        passingMarks: Number(passingMarks),
      });
      saved = await examsApi.setAssignments(saved.id, selectedStudentIds);

      if (publishNow) {
        saved = await examsApi.publish(saved.id);
      }

      toast.success(publishNow ? 'Examination saved and published!' : 'Examination saved as draft!');
      queryClient.invalidateQueries({ queryKey: ['exams'] });
      queryClient.invalidateQueries({ queryKey: ['exam', saved.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-participation'] });
      onSaved?.(saved);
      onClose();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save examination.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={existingExam ? 'Edit Examination' : 'Create Examination'}
      description={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]} (Timezone: ${displayTimezone})`}
      size="xl"
    >
      {/* Stepper Header */}
      <div className="mb-6 flex items-center gap-2 overflow-x-auto pb-2">
        {STEPS.map((label, idx) => {
          const active = idx === step;
          const done = idx < step;
          return (
            <button
              key={label}
              type="button"
              onClick={() => idx < step && setStep(idx)}
              className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium shrink-0 transition-colors ${
                active
                  ? 'bg-indigo-600 text-white'
                  : done
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-black/10 text-[11px] font-mono">
                {done ? <Check className="w-3 h-3" /> : idx + 1}
              </span>
              {label}
            </button>
          );
        })}
      </div>

      {/* Step 1: Details */}
      {step === 0 && (
        <div className="space-y-4">
          <Input label="Exam Title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Data Structures Final" />
          <Select
            label="Subject"
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            options={[
              { value: '', label: 'Select subject...' },
              ...(subjectsQ.data ?? []).map((s) => ({ value: s.id, label: `${s.code} — ${s.name}` })),
            ]}
          />
          <div className="space-y-1.5">
            <label className="block text-sm font-medium">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-sm font-medium">Candidate Instructions</label>
            <textarea
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm"
            />
          </div>
        </div>
      )}

      {/* Step 2: Schedule & Proctoring */}
      {step === 1 && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={`Start Time (${displayTimezone})`}
              type="datetime-local"
              value={startLocal}
              onChange={(e) => setStartLocal(e.target.value)}
            />
            <Input
              label={`End Time (${displayTimezone})`}
              type="datetime-local"
              value={endLocal}
              onChange={(e) => setEndLocal(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium">Timing Mode</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTimingMode('FixedWindow')}
                className={`rounded-xl border p-3.5 text-left transition-all ${
                  timingMode === 'FixedWindow'
                    ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <p className="text-sm font-semibold">Fixed Window (Default)</p>
                <p className="text-xs text-slate-500 mt-0.5">Everyone ends at the scheduled end time, regardless of when they start.</p>
              </button>
              <button
                type="button"
                onClick={() => setTimingMode('PerStudentDuration')}
                className={`rounded-xl border p-3.5 text-left transition-all ${
                  timingMode === 'PerStudentDuration'
                    ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <p className="text-sm font-semibold">Per-Student Duration</p>
                <p className="text-xs text-slate-500 mt-0.5">Each student gets a fixed duration, capped at the scheduled end time.</p>
              </button>
            </div>
          </div>

          {timingMode === 'PerStudentDuration' && (
            <Input
              label="Duration (Minutes)"
              type="number"
              min={1}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
            />
          )}

          {schedulePreview && (
            <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 px-4 py-2.5 text-xs text-indigo-800 dark:text-indigo-200">
              {schedulePreview}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Negative Marks per Wrong Answer"
              type="number"
              step="0.25"
              min={0}
              value={negativeMarkPerWrong}
              onChange={(e) => setNegativeMarkPerWrong(Number(e.target.value))}
            />
            <Input
              label="Marks for Unanswered Question"
              type="number"
              step="0.25"
              value={unansweredMarks}
              onChange={(e) => setUnansweredMarks(Number(e.target.value))}
            />
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ShieldAlert className="w-4 h-4 text-rose-500" /> Proctoring Policy
            </div>
            <label className="flex items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={enforceProctoring}
                onChange={(e) => setEnforceProctoring(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              <span>Enforce proctoring policy (terminate attempts when violation limit is reached)</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Max Violations Allowed (1–10)"
                type="number"
                min={1}
                max={10}
                value={maxViolations}
                helperText="1 = terminate immediately on the first violation"
                onChange={(e) => setMaxViolations(Number(e.target.value))}
              />
              <label className="flex items-center gap-2.5 text-sm pt-6">
                <input
                  type="checkbox"
                  checked={requireFullscreen}
                  onChange={(e) => setRequireFullscreen(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <span>Require fullscreen during attempt</span>
              </label>
            </div>
            <label className="flex items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={isResultPublished}
                onChange={(e) => setIsResultPublished(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              <span>Publish results immediately upon submission (students see score right away)</span>
            </label>
          </div>
        </div>
      )}

      {/* Step 3: Questions */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="search"
              placeholder="Search questions..."
              value={questionSearch}
              onChange={(e) => setQuestionSearch(e.target.value)}
              className="flex-1 min-w-[200px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm"
            />
            <div className="flex items-center gap-3 text-sm">
              <Badge tone="indigo" className="font-mono">{selectedQuestionIds.length} selected</Badge>
              <Badge tone="emerald" className="font-mono">Total Marks: {runningTotalMarks}</Badge>
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {availableQuestions.length === 0 ? (
              <p className="p-4 text-sm text-slate-500 text-center">No questions available for this subject.</p>
            ) : (
              availableQuestions.map((q) => {
                const checked = selectedQuestionIds.includes(q.id);
                return (
                  <label key={q.id} className="flex items-start gap-3 p-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedQuestionIds((prev) => [...prev, q.id]);
                        } else {
                          setSelectedQuestionIds((prev) => prev.filter((id) => id !== q.id));
                        }
                      }}
                      className="mt-1 rounded border-slate-300 text-indigo-600"
                    />
                    <div className="flex-1 text-sm">
                      <p className="font-medium">{q.text}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {q.difficulty} · {q.marks} marks
                      </p>
                    </div>
                  </label>
                );
              })
            )}
          </div>

          <Input
            label="Passing Marks"
            type="number"
            step="0.5"
            min={0}
            max={runningTotalMarks}
            helperText={`Must be <= Total Marks (${runningTotalMarks})`}
            value={passingMarks}
            onChange={(e) => setPassingMarks(Number(e.target.value))}
          />
        </div>
      )}

      {/* Step 4: Students */}
      {step === 3 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="search"
              placeholder="Search students..."
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              className="flex-1 min-w-[200px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm"
            />
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedStudentIds((studentsQ.data ?? []).map((s) => s.id))}
              >
                Assign to all active students
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setSelectedStudentIds([])}>
                Clear
              </Button>
              <Badge tone="indigo" className="font-mono">{selectedStudentIds.length} assigned</Badge>
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {filteredStudents.map((s) => {
              const checked = selectedStudentIds.includes(s.id);
              return (
                <label key={s.id} className="flex items-center gap-3 p-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      if (e.target.checked) setSelectedStudentIds((prev) => [...prev, s.id]);
                      else setSelectedStudentIds((prev) => prev.filter((id) => id !== s.id));
                    }}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  <div>
                    <p className="text-sm font-medium">{s.fullName}</p>
                    <p className="text-xs font-mono text-slate-500">{s.email}</p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Step 5: Review & Publish */}
      {step === 4 && (
        <div className="space-y-4 text-sm">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <p className="text-xs text-slate-500">Title</p>
              <p className="font-semibold">{title}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Timing Mode</p>
              <p className="font-semibold">
                {timingMode === 'FixedWindow' ? 'Fixed Window' : `Per-Student (${durationMinutes} min)`}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Window ({displayTimezone})</p>
              <p className="font-mono text-xs">
                {startLocal && formatUtcInTimezone(new Date(startLocal).toISOString(), displayTimezone)} →{' '}
                {endLocal && formatUtcInTimezone(new Date(endLocal).toISOString(), displayTimezone)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Marks</p>
              <p className="font-semibold">
                Total: {runningTotalMarks} · Passing: {passingMarks} · Negative: -{negativeMarkPerWrong}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Proctoring</p>
              <p className="font-semibold">
                {enforceProctoring ? `Enforced (Max ${maxViolations} violations)` : 'Log Only'} ·{' '}
                {requireFullscreen ? 'Fullscreen Required' : 'Fullscreen Optional'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Scope</p>
              <p className="font-semibold">
                {selectedQuestionIds.length} Questions · {selectedStudentIds.length} Assigned Students
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Footer Navigation */}
      <div className="mt-6 flex items-center justify-between border-t border-slate-200 dark:border-slate-800 pt-4">
        <Button
          variant="outline"
          onClick={() => (step === 0 ? onClose() : setStep((s) => s - 1))}
          leftIcon={step > 0 ? <ChevronLeft className="w-4 h-4" /> : undefined}
          disabled={submitting}
        >
          {step === 0 ? 'Cancel' : 'Back'}
        </Button>

        <div className="flex items-center gap-2">
          {step < STEPS.length - 1 ? (
            <Button onClick={handleNext} leftIcon={<ChevronRight className="w-4 h-4" />}>
              Next
            </Button>
          ) : (
            <>
              <Button variant="secondary" onClick={() => handleSave(false)} isLoading={submitting}>
                Save Draft
              </Button>
              <Button onClick={() => handleSave(true)} isLoading={submitting}>
                Save &amp; Publish
              </Button>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
