import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Sparkles } from 'lucide-react';
import { examsApi, questionsApi, subjectsApi, usersApi } from '../../api/endpoints';
import { useServerClock } from '../../hooks/useServerClock';
import { getApiErrorMessage } from '../../utils/errors';
import { toDatetimeLocalValue } from '../../utils/time';
import type { TimingMode } from '../../types';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Badge } from '../ui/Badge';

interface QuickGenerateExamModalProps {
  open: boolean;
  onClose: () => void;
}

export function QuickGenerateExamModal({ open, onClose }: QuickGenerateExamModalProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { displayTimezone } = useServerClock();

  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [easyCount, setEasyCount] = useState(7);
  const [mediumCount, setMediumCount] = useState(8);
  const [hardCount, setHardCount] = useState(5);
  const [timingMode, setTimingMode] = useState<TimingMode>('PerStudentDuration');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [startLocal, setStartLocal] = useState('');
  const [endLocal, setEndLocal] = useState('');
  const [passingPercentage, setPassingPercentage] = useState(40);
  const [negativeMarkPerWrong, setNegativeMarkPerWrong] = useState(0);
  const [enforceProctoring, setEnforceProctoring] = useState(true);
  const [maxViolations, setMaxViolations] = useState(1);
  const [requireFullscreen, setRequireFullscreen] = useState(true);
  const [assignToAllStudents, setAssignToAllStudents] = useState(true);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [publish, setPublish] = useState(true);
  const [isResultPublished, setIsResultPublished] = useState(true);

  const subjectsQ = useQuery({
    queryKey: ['subjects-active'],
    queryFn: () => subjectsApi.list({ includeInactive: false }),
    enabled: open,
  });

  const questionsQ = useQuery({
    queryKey: ['questions-generate-counts', subjectId],
    queryFn: () => questionsApi.list({ subjectId, page: 1, pageSize: 100 }),
    enabled: open && Boolean(subjectId),
  });

  const studentsQ = useQuery({
    queryKey: ['students-picker'],
    queryFn: () => usersApi.studentsPicker(),
    enabled: open,
  });

  useEffect(() => {
    if (!open) return;
    const now = new Date();
    const start = new Date(now.getTime() - 5 * 60000);
    const end = new Date(now.getTime() + 14 * 86400000);
    setStartLocal(toDatetimeLocalValue(start.toISOString()));
    setEndLocal(toDatetimeLocalValue(end.toISOString()));
    setEasyCount(7);
    setMediumCount(8);
    setHardCount(5);
    setTimingMode('PerStudentDuration');
    setDurationMinutes(30);
    setPassingPercentage(40);
    setNegativeMarkPerWrong(0);
    setEnforceProctoring(true);
    setMaxViolations(1);
    setRequireFullscreen(true);
    setAssignToAllStudents(true);
    setSelectedStudentIds([]);
    setPublish(true);
    setIsResultPublished(true);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const first = subjectsQ.data?.[0];
    if (first && !subjectId) {
      setSubjectId(first.id);
      if (!title) setTitle(`${first.name} Assessment`);
    }
  }, [open, subjectsQ.data, subjectId, title]);

  const countsByDiff = useMemo(() => {
    const items = questionsQ.data?.items ?? [];
    const easy = items.filter((q) => q.difficulty === 'Easy');
    const medium = items.filter((q) => q.difficulty === 'Medium');
    const hard = items.filter((q) => q.difficulty === 'Hard');
    const avg = (list: typeof items, fallback: number) =>
      list.length === 0 ? fallback : list.reduce((s, q) => s + q.marks, 0) / list.length;

    return {
      easy: easy.length,
      medium: medium.length,
      hard: hard.length,
      easyAvgMarks: avg(easy, 1),
      mediumAvgMarks: avg(medium, 2),
      hardAvgMarks: avg(hard, 3),
    };
  }, [questionsQ.data]);

  const totalQuestions = easyCount + mediumCount + hardCount;
  const estimatedMarks = Math.round(
    (easyCount * countsByDiff.easyAvgMarks +
      mediumCount * countsByDiff.mediumAvgMarks +
      hardCount * countsByDiff.hardAvgMarks) *
      100
  ) / 100;
  const estimatedPassMarks = Math.round(estimatedMarks * (passingPercentage / 100) * 100) / 100;

  const generateMut = useMutation({
    mutationFn: () =>
      examsApi.generate({
        title: title.trim(),
        subjectId,
        easyCount,
        mediumCount,
        hardCount,
        durationMinutes: timingMode === 'FixedWindow' ? null : durationMinutes,
        timingMode,
        startTimeUtc: new Date(startLocal).toISOString(),
        endTimeUtc: new Date(endLocal).toISOString(),
        passingPercentage,
        negativeMarkPerWrong,
        unansweredMarks: 0,
        enforceProctoring,
        maxViolations,
        requireFullscreen,
        assignToAllStudents,
        studentIds: assignToAllStudents ? [] : selectedStudentIds,
        publish,
        isResultPublished,
      }),
    onSuccess: (created) => {
      toast.success('Exam generated from question bank');
      queryClient.invalidateQueries({ queryKey: ['exams'] });
      onClose();
      navigate(`/exams/${created.id}`);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Enter an examination title.');
      return;
    }
    if (!subjectId) {
      toast.error('Select a subject.');
      return;
    }
    if (totalQuestions <= 0) {
      toast.error('Select at least 1 question.');
      return;
    }
    if (
      easyCount > countsByDiff.easy ||
      mediumCount > countsByDiff.medium ||
      hardCount > countsByDiff.hard
    ) {
      toast.error('Requested question count exceeds available questions for this difficulty.');
      return;
    }
    if (new Date(endLocal) <= new Date(startLocal)) {
      toast.error('End time must be strictly after start time.');
      return;
    }
    if (!assignToAllStudents && selectedStudentIds.length === 0) {
      toast.error('Select at least one student or enable "Assign to all active students".');
      return;
    }
    generateMut.mutate();
  };

  return (
    <Modal open={open} onClose={onClose} title="Quick Generate Exam from Question Bank" size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-indigo-800 dark:text-indigo-200 text-sm font-medium">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>
              {totalQuestions} questions · ~{estimatedMarks} marks · pass at {estimatedPassMarks} ·{' '}
              {timingMode === 'FixedWindow' ? 'Fixed window' : `${durationMinutes} minutes`}
            </span>
          </div>
          <Badge tone="indigo">{passingPercentage}% pass</Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select
            label="Subject"
            value={subjectId}
            onChange={(e) => {
              const id = e.target.value;
              setSubjectId(id);
              const sub = subjectsQ.data?.find((s) => s.id === id);
              if (sub) setTitle(`${sub.name} Assessment`);
            }}
            options={(subjectsQ.data ?? []).map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
          />
          <Input
            label="Exam Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Java Weekly Test"
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Input
            label={`Easy (avail: ${countsByDiff.easy})`}
            type="number"
            min={0}
            max={countsByDiff.easy}
            value={easyCount}
            onChange={(e) => setEasyCount(Math.max(0, Number(e.target.value)))}
          />
          <Input
            label={`Medium (avail: ${countsByDiff.medium})`}
            type="number"
            min={0}
            max={countsByDiff.medium}
            value={mediumCount}
            onChange={(e) => setMediumCount(Math.max(0, Number(e.target.value)))}
          />
          <Input
            label={`Hard (avail: ${countsByDiff.hard})`}
            type="number"
            min={0}
            max={countsByDiff.hard}
            value={hardCount}
            onChange={(e) => setHardCount(Math.max(0, Number(e.target.value)))}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Select
            label="Timing Mode"
            value={timingMode}
            onChange={(e) => setTimingMode(e.target.value as TimingMode)}
            options={[
              { value: 'PerStudentDuration', label: 'Per-student duration' },
              { value: 'FixedWindow', label: 'Fixed window' },
            ]}
          />
          {timingMode === 'PerStudentDuration' ? (
            <Input
              label="Duration (minutes)"
              type="number"
              min={1}
              max={600}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Math.max(1, Number(e.target.value)))}
            />
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-500 flex items-center">
              All students finish at End Time.
            </div>
          )}
          <Input
            label="Passing (%)"
            type="number"
            min={0}
            max={100}
            value={passingPercentage}
            onChange={(e) => setPassingPercentage(Math.min(100, Math.max(0, Number(e.target.value))))}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={enforceProctoring}
                onChange={(e) => setEnforceProctoring(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              <span>Enforce strict proctoring</span>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={requireFullscreen}
                onChange={(e) => setRequireFullscreen(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              <span>Require fullscreen</span>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Max Violations (1–10)"
              type="number"
              min={1}
              max={10}
              value={maxViolations}
              helperText="1 = terminate immediately on first violation"
              onChange={(e) => setMaxViolations(Math.min(10, Math.max(1, Number(e.target.value))))}
            />
            <Input
              label="Negative Mark per Wrong"
              type="number"
              step="0.25"
              min={0}
              value={negativeMarkPerWrong}
              onChange={(e) => setNegativeMarkPerWrong(Math.max(0, Number(e.target.value)))}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={assignToAllStudents}
              onChange={(e) => setAssignToAllStudents(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600"
            />
            <span>Assign to all active students ({studentsQ.data?.length ?? 0})</span>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={publish}
              onChange={(e) => setPublish(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600"
            />
            <span>Publish immediately</span>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isResultPublished}
              onChange={(e) => setIsResultPublished(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600"
            />
            <span>Show results on submit</span>
          </label>
        </div>

        {!assignToAllStudents && (
          <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {(studentsQ.data ?? []).map((s) => (
              <label key={s.id} className="flex items-center gap-2.5 px-3 py-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedStudentIds.includes(s.id)}
                  onChange={(e) => {
                    if (e.target.checked) setSelectedStudentIds((prev) => [...prev, s.id]);
                    else setSelectedStudentIds((prev) => prev.filter((id) => id !== s.id));
                  }}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <span className="font-medium">{s.fullName}</span>
                <span className="text-xs font-mono text-slate-500">{s.email}</span>
              </label>
            ))}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={generateMut.isPending} leftIcon={<Sparkles className="w-4 h-4" />}>
            Generate Exam
          </Button>
        </div>
      </form>
    </Modal>
  );
}
