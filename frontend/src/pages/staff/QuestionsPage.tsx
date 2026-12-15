import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { CheckCircle2, Edit2, Plus, Trash2 } from 'lucide-react';
import { questionsApi, subjectsApi } from '../../api/endpoints';
import { getApiErrorMessage } from '../../utils/errors';
import type { QuestionDetailDto, QuestionDifficulty } from '../../types';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Badge } from '../../components/ui/Badge';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';

const questionSchema = z.object({
  subjectId: z.string().min(1, 'Subject is required'),
  text: z.string().min(3, 'Question text is required').max(4000),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']),
  marks: z.coerce.number().positive('Marks must be > 0').max(1000),
  explanation: z.string().max(2000).optional(),
  option1: z.string().min(1, 'Option 1 is required'),
  option2: z.string().min(1, 'Option 2 is required'),
  option3: z.string().min(1, 'Option 3 is required'),
  option4: z.string().min(1, 'Option 4 is required'),
  correctIndex: z.coerce.number().int().min(1).max(4),
});

type QuestionForm = z.infer<typeof questionSchema>;

export function QuestionsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [difficulty, setDifficulty] = useState<QuestionDifficulty | ''>('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<QuestionDetailDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<QuestionDetailDto | null>(null);

  const subjectsQ = useQuery({ queryKey: ['subjects-active'], queryFn: () => subjectsApi.list({ includeInactive: false }) });

  const questionsQ = useQuery({
    queryKey: ['questions', { search, subjectId, difficulty, page }],
    queryFn: () =>
      questionsApi.list({
        search: search || undefined,
        subjectId: subjectId || undefined,
        difficulty: difficulty || undefined,
        page,
        pageSize: 15,
      }),
  });

  const form = useForm<QuestionForm>({
    resolver: zodResolver(questionSchema),
    defaultValues: {
      subjectId: '',
      text: '',
      difficulty: 'Medium',
      marks: 2,
      explanation: '',
      option1: '',
      option2: '',
      option3: '',
      option4: '',
      correctIndex: 1,
    },
  });

  const saveMut = useMutation({
    mutationFn: (data: QuestionForm) => {
      const payload = {
        subjectId: data.subjectId,
        text: data.text,
        difficulty: data.difficulty,
        marks: data.marks,
        explanation: data.explanation || undefined,
        options: [
          { text: data.option1, isCorrect: data.correctIndex === 1, displayOrder: 1 },
          { text: data.option2, isCorrect: data.correctIndex === 2, displayOrder: 2 },
          { text: data.option3, isCorrect: data.correctIndex === 3, displayOrder: 3 },
          { text: data.option4, isCorrect: data.correctIndex === 4, displayOrder: 4 },
        ],
      };
      return editing ? questionsApi.update(editing.id, payload) : questionsApi.create(payload);
    },
    onSuccess: () => {
      toast.success(editing ? 'Question updated' : 'Question created');
      queryClient.invalidateQueries({ queryKey: ['questions'] });
      queryClient.invalidateQueries({ queryKey: ['subjects'] });
      setModalOpen(false);
      setEditing(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteMut = useMutation({
    mutationFn: questionsApi.remove,
    onSuccess: () => {
      toast.success('Question deleted');
      queryClient.invalidateQueries({ queryKey: ['questions'] });
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      subjectId: subjectsQ.data?.[0]?.id ?? '',
      text: '',
      difficulty: 'Medium',
      marks: 2,
      explanation: '',
      option1: '',
      option2: '',
      option3: '',
      option4: '',
      correctIndex: 1,
    });
    setModalOpen(true);
  };

  const openEdit = (q: QuestionDetailDto) => {
    setEditing(q);
    const ordered = [...q.options].sort((a, b) => a.displayOrder - b.displayOrder);
    const correctOrd = ordered.find((o) => o.isCorrect)?.displayOrder ?? 1;
    form.reset({
      subjectId: q.subjectId,
      text: q.text,
      difficulty: q.difficulty,
      marks: q.marks,
      explanation: q.explanation ?? '',
      option1: ordered[0]?.text ?? '',
      option2: ordered[1]?.text ?? '',
      option3: ordered[2]?.text ?? '',
      option4: ordered[3]?.text ?? '',
      correctIndex: correctOrd,
    });
    setModalOpen(true);
  };

  const columns: Column<QuestionDetailDto>[] = [
    {
      key: 'text',
      header: 'Question',
      render: (r) => (
        <div className="max-w-lg">
          <p className="font-medium line-clamp-2">{r.text}</p>
          <div className="mt-1 flex flex-wrap gap-1.5 text-xs text-slate-500">
            {r.options.map((o) => (
              <span
                key={o.id}
                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 ${
                  o.isCorrect
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 font-medium'
                    : 'bg-slate-100 dark:bg-slate-800'
                }`}
              >
                {o.isCorrect && <CheckCircle2 className="w-3 h-3" />}
                {o.text}
              </span>
            ))}
          </div>
        </div>
      ),
    },
    {
      key: 'subject',
      header: 'Subject',
      render: (r) => <Badge tone="indigo">{r.subjectCode}</Badge>,
    },
    {
      key: 'difficulty',
      header: 'Difficulty',
      render: (r) => (
        <Badge tone={r.difficulty === 'Easy' ? 'emerald' : r.difficulty === 'Medium' ? 'amber' : 'rose'}>
          {r.difficulty}
        </Badge>
      ),
    },
    {
      key: 'marks',
      header: 'Marks',
      sortable: true,
      sortValue: (r) => r.marks,
      render: (r) => <span className="font-mono font-semibold">{r.marks}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => openEdit(r)} aria-label="Edit question">
            <Edit2 className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(r)} aria-label="Delete question">
            <Trash2 className="w-4 h-4 text-rose-500" />
          </Button>
        </div>
      ),
    },
  ];

  const correctIndexWatch = form.watch('correctIndex');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Question Bank</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage multiple-choice questions with 4 options and exactly 1 correct answer.
          </p>
        </div>
        <Button onClick={openCreate} leftIcon={<Plus className="w-4 h-4" />}>
          Add Question
        </Button>
      </div>

      <DataTable
        data={questionsQ.data?.items ?? []}
        columns={columns}
        keyExtractor={(r) => r.id}
        isLoading={questionsQ.isLoading}
        searchPlaceholder="Search question text..."
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        page={page}
        pageSize={15}
        totalCount={questionsQ.data?.totalCount}
        onPageChange={setPage}
        toolbarExtra={
          <>
            <Select
              aria-label="Filter by subject"
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: 'All Subjects' },
                ...(subjectsQ.data ?? []).map((s) => ({ value: s.id, label: `${s.code} — ${s.name}` })),
              ]}
            />
            <Select
              aria-label="Filter by difficulty"
              value={difficulty}
              onChange={(e) => {
                setDifficulty(e.target.value as QuestionDifficulty | '');
                setPage(1);
              }}
              options={[
                { value: '', label: 'All Difficulties' },
                { value: 'Easy', label: 'Easy' },
                { value: 'Medium', label: 'Medium' },
                { value: 'Hard', label: 'Hard' },
              ]}
            />
          </>
        }
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Question' : 'Create MCQ Question'}
        size="lg"
      >
        <form onSubmit={form.handleSubmit((data) => saveMut.mutate(data))} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select
              label="Subject"
              error={form.formState.errors.subjectId?.message}
              options={[
                { value: '', label: 'Select subject...' },
                ...(subjectsQ.data ?? []).map((s) => ({ value: s.id, label: `${s.code} — ${s.name}` })),
              ]}
              {...form.register('subjectId')}
            />
            <Select
              label="Difficulty"
              options={[
                { value: 'Easy', label: 'Easy' },
                { value: 'Medium', label: 'Medium' },
                { value: 'Hard', label: 'Hard' },
              ]}
              {...form.register('difficulty')}
            />
            <Input
              label="Marks"
              type="number"
              step="0.5"
              error={form.formState.errors.marks?.message}
              {...form.register('marks')}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">Question Text</label>
            <textarea
              rows={3}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              {...form.register('text')}
            />
            {form.formState.errors.text && (
              <p className="text-xs font-medium text-rose-600">{form.formState.errors.text.message}</p>
            )}
          </div>

          <div className="space-y-2.5">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Options (select the single correct option)
            </label>
            {[1, 2, 3, 4].map((num) => {
              const field = `option${num}` as 'option1' | 'option2' | 'option3' | 'option4';
              const errMsg = form.formState.errors[field]?.message;
              const isSelected = Number(correctIndexWatch) === num;
              return (
                <div
                  key={num}
                  className={`flex items-center gap-3 rounded-xl border p-2.5 ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <input
                    type="radio"
                    name="correctOptionRadio"
                    aria-label={`Mark option ${num} as correct`}
                    checked={isSelected}
                    onChange={() => form.setValue('correctIndex', num)}
                    className="h-4 w-4 text-emerald-600 focus:ring-emerald-500"
                  />
                  <div className="flex-1">
                    <input
                      type="text"
                      placeholder={`Option ${num}`}
                      className="w-full bg-transparent text-sm focus:outline-none"
                      {...form.register(field)}
                    />
                    {errMsg && <p className="text-xs text-rose-600 mt-0.5">{errMsg}</p>}
                  </div>
                </div>
              );
            })}
          </div>

          <Input
            label="Explanation (optional, hidden from students during exam)"
            {...form.register('explanation')}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saveMut.isPending}>
              {editing ? 'Update Question' : 'Create Question'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
        isLoading={deleteMut.isPending}
        title="Delete Question?"
        message="Questions used in existing exams are soft-deleted so historical results remain intact."
        confirmLabel="Delete"
      />
    </div>
  );
}
