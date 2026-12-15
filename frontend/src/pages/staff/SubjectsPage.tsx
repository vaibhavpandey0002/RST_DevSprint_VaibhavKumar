import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Edit2, Plus, Trash2 } from 'lucide-react';
import { subjectsApi } from '../../api/endpoints';
import { getApiErrorMessage } from '../../utils/errors';
import type { SubjectDto } from '../../types';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';

const subjectSchema = z.object({
  name: z.string().min(2, 'Subject name is required').max(150),
  code: z.string().min(2, 'Subject code is required').max(32),
  description: z.string().max(1000).optional(),
  isActive: z.boolean().default(true),
});

type SubjectForm = z.infer<typeof subjectSchema>;

export function SubjectsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SubjectDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SubjectDto | null>(null);

  const subjectsQ = useQuery({
    queryKey: ['subjects', search],
    queryFn: () => subjectsApi.list({ search: search || undefined, includeInactive: true }),
  });

  const form = useForm<SubjectForm>({
    resolver: zodResolver(subjectSchema),
    defaultValues: { name: '', code: '', description: '', isActive: true },
  });

  const createMut = useMutation({
    mutationFn: subjectsApi.create,
    onSuccess: () => {
      toast.success('Subject created');
      queryClient.invalidateQueries({ queryKey: ['subjects'] });
      setModalOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: SubjectForm }) => subjectsApi.update(id, data),
    onSuccess: () => {
      toast.success('Subject updated');
      queryClient.invalidateQueries({ queryKey: ['subjects'] });
      setModalOpen(false);
      setEditing(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteMut = useMutation({
    mutationFn: subjectsApi.remove,
    onSuccess: () => {
      toast.success('Subject removed');
      queryClient.invalidateQueries({ queryKey: ['subjects'] });
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({ name: '', code: '', description: '', isActive: true });
    setModalOpen(true);
  };

  const openEdit = (s: SubjectDto) => {
    setEditing(s);
    form.reset({ name: s.name, code: s.code, description: s.description ?? '', isActive: s.isActive });
    setModalOpen(true);
  };

  const columns: Column<SubjectDto>[] = [
    {
      key: 'code',
      header: 'Code',
      sortable: true,
      sortValue: (r) => r.code,
      render: (r) => <Badge tone="indigo" className="font-mono">{r.code}</Badge>,
    },
    {
      key: 'name',
      header: 'Subject Name',
      sortable: true,
      sortValue: (r) => r.name,
      render: (r) => (
        <div>
          <p className="font-medium">{r.name}</p>
          {r.description && <p className="text-xs text-slate-500 line-clamp-1">{r.description}</p>}
        </div>
      ),
    },
    {
      key: 'questions',
      header: 'Questions',
      sortable: true,
      sortValue: (r) => r.questionCount,
      render: (r) => <span className="font-mono">{r.questionCount}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <Badge tone={r.isActive ? 'emerald' : 'neutral'}>{r.isActive ? 'Active' : 'Archived'}</Badge>,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => openEdit(r)} aria-label={`Edit ${r.name}`}>
            <Edit2 className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(r)} aria-label={`Delete ${r.name}`}>
            <Trash2 className="w-4 h-4 text-rose-500" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Subjects</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Organize question banks and examinations by academic subject.
          </p>
        </div>
        <Button onClick={openCreate} leftIcon={<Plus className="w-4 h-4" />}>
          New Subject
        </Button>
      </div>

      <DataTable
        data={subjectsQ.data ?? []}
        columns={columns}
        keyExtractor={(r) => r.id}
        isLoading={subjectsQ.isLoading}
        searchPlaceholder="Search subjects by name or code..."
        searchValue={search}
        onSearchChange={setSearch}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Subject' : 'Create Subject'}
      >
        <form
          onSubmit={form.handleSubmit((data) => {
            if (editing) {
              updateMut.mutate({ id: editing.id, data });
            } else {
              createMut.mutate({ name: data.name, code: data.code, description: data.description });
            }
          })}
          className="space-y-4"
        >
          <Input label="Subject Name" placeholder="e.g. Operating Systems" error={form.formState.errors.name?.message} {...form.register('name')} />
          <Input label="Subject Code" placeholder="e.g. CS401" error={form.formState.errors.code?.message} {...form.register('code')} />
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">Description</label>
            <textarea
              rows={3}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              {...form.register('description')}
            />
          </div>
          {editing && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" {...form.register('isActive')} className="rounded border-slate-300 text-indigo-600" />
              <span>Active</span>
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createMut.isPending || updateMut.isPending}>
              {editing ? 'Save Changes' : 'Create Subject'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
        isLoading={deleteMut.isPending}
        title="Delete Subject?"
        message={`If "${deleteTarget?.name}" is referenced by existing questions or exams, it will be archived (soft-deleted) instead of permanently removed.`}
        confirmLabel="Confirm"
      />
    </div>
  );
}
