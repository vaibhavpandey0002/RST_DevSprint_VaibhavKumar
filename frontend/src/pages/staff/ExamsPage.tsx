import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Eye, Globe, Lock, Plus, Send, Sparkles, Copy, Trash2 } from 'lucide-react';
import { examsApi } from '../../api/endpoints';
import { useServerClock } from '../../hooks/useServerClock';
import { formatUtcInTimezone } from '../../utils/time';
import { getApiErrorMessage } from '../../utils/errors';
import type { ExamSummaryDto } from '../../types';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Tabs } from '../../components/ui/Tabs';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ExamWizardModal } from '../../components/exams/ExamWizardModal';
import { QuickGenerateExamModal } from '../../components/exams/QuickGenerateExamModal';

export function ExamsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { displayTimezone } = useServerClock();

  const [statusTab, setStatusTab] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [quickGenOpen, setQuickGenOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ExamSummaryDto | null>(null);

  const examsQ = useQuery({
    queryKey: ['exams', { statusTab, search, page }],
    queryFn: () =>
      examsApi.list({
        status: statusTab || undefined,
        search: search || undefined,
        page,
        pageSize: 15,
      }),
  });

  const publishMut = useMutation({
    mutationFn: (id: string) => examsApi.publish(id),
    onSuccess: () => {
      toast.success('Examination published');
      queryClient.invalidateQueries({ queryKey: ['exams'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const unpublishMut = useMutation({
    mutationFn: (id: string) => examsApi.unpublish(id),
    onSuccess: () => {
      toast.success('Examination unpublished');
      queryClient.invalidateQueries({ queryKey: ['exams'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const publishResultsMut = useMutation({
    mutationFn: (id: string) => examsApi.publishResults(id),
    onSuccess: () => {
      toast.success('Results published to students');
      queryClient.invalidateQueries({ queryKey: ['exams'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteMut = useMutation({
    mutationFn: examsApi.remove,
    onSuccess: () => {
      toast.success('Examination deleted');
      queryClient.invalidateQueries({ queryKey: ['exams'] });
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const duplicateMut = useMutation({
    mutationFn: examsApi.duplicate,
    onSuccess: (created) => {
      toast.success(`Duplicated into "${created.title}"`);
      queryClient.invalidateQueries({ queryKey: ['exams'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const columns: Column<ExamSummaryDto>[] = [
    {
      key: 'title',
      header: 'Examination',
      sortable: true,
      sortValue: (r) => r.title,
      render: (r) => (
        <div>
          <button
            type="button"
            onClick={() => navigate(`/exams/${r.id}`)}
            className="font-semibold text-left hover:text-indigo-600 dark:hover:text-indigo-400"
          >
            {r.title}
          </button>
          <p className="text-xs text-slate-500">
            {r.subjectCode} · {r.questionCount} Qs · {r.totalMarks} marks ·{' '}
            {r.timingMode === 'FixedWindow' ? 'Fixed Window' : `${r.durationMinutes}m Per-Student`}
          </p>
        </div>
      ),
    },
    {
      key: 'window',
      header: `Schedule (${displayTimezone})`,
      render: (r) => (
        <div className="text-xs font-mono space-y-0.5">
          <p>{formatUtcInTimezone(r.startTimeUtc, displayTimezone)}</p>
          <p className="text-slate-400">to {formatUtcInTimezone(r.endTimeUtc, displayTimezone)}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <div className="flex flex-wrap gap-1.5">
          <Badge tone={r.status === 'Active' ? 'emerald' : r.status === 'Upcoming' ? 'indigo' : 'neutral'}>
            {r.status}
          </Badge>
          <Badge tone={r.isPublished ? 'sky' : 'amber'}>{r.isPublished ? 'Published' : 'Draft'}</Badge>
          {r.enforceProctoring && <Badge tone="rose">Max {r.maxViolations} viol.</Badge>}
        </div>
      ),
    },
    {
      key: 'counts',
      header: 'Assigned / Attempts',
      render: (r) => (
        <span className="font-mono text-xs">
          {r.assignedCount} assigned · {r.attemptCount} attempts
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => navigate(`/exams/${r.id}`)} title="View Details" aria-label={`View ${r.title}`}>
            <Eye className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => duplicateMut.mutate(r.id)}
            isLoading={duplicateMut.isPending && duplicateMut.variables === r.id}
            title="Duplicate Exam"
            aria-label={`Duplicate ${r.title}`}
          >
            <Copy className="w-4 h-4 text-cyan-500" />
          </Button>
          {r.isPublished ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => unpublishMut.mutate(r.id)}
              title="Unpublish"
              aria-label={`Unpublish ${r.title}`}
            >
              <Lock className="w-4 h-4 text-amber-500" />
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => publishMut.mutate(r.id)}
              title="Publish Exam"
              aria-label={`Publish ${r.title}`}
            >
              <Globe className="w-4 h-4 text-emerald-500" />
            </Button>
          )}
          {!r.isResultPublished && r.attemptCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => publishResultsMut.mutate(r.id)}
              title="Publish Results"
              aria-label={`Publish results for ${r.title}`}
            >
              <Send className="w-4 h-4 text-indigo-500" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            disabled={r.hasAttempts}
            onClick={() => setDeleteTarget(r)}
            title={r.hasAttempts ? 'Cannot delete exam with attempts' : 'Delete Exam'}
            aria-label={`Delete ${r.title}`}
          >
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
          <h1 className="text-2xl font-bold tracking-tight">Examinations</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Schedule exams, configure strict proctoring policies, assign students, and publish results.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => setQuickGenOpen(true)} leftIcon={<Sparkles className="w-4 h-4" />}>
            Quick Generate from Bank
          </Button>
          <Button onClick={() => setWizardOpen(true)} leftIcon={<Plus className="w-4 h-4" />}>
            Create Exam
          </Button>
        </div>
      </div>

      <Tabs
        activeTab={statusTab}
        onChange={(id) => {
          setStatusTab(id);
          setPage(1);
        }}
        tabs={[
          { id: '', label: 'All' },
          { id: 'active', label: 'Active' },
          { id: 'upcoming', label: 'Upcoming' },
          { id: 'completed', label: 'Completed' },
        ]}
      />

      <DataTable
        data={examsQ.data?.items ?? []}
        columns={columns}
        keyExtractor={(r) => r.id}
        isLoading={examsQ.isLoading}
        searchPlaceholder="Search exams by title or subject..."
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        page={page}
        pageSize={15}
        totalCount={examsQ.data?.totalCount}
        onPageChange={setPage}
      />

      <ExamWizardModal open={wizardOpen} onClose={() => setWizardOpen(false)} />
      <QuickGenerateExamModal open={quickGenOpen} onClose={() => setQuickGenOpen(false)} />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
        isLoading={deleteMut.isPending}
        title="Delete Examination?"
        message={`Permanently delete "${deleteTarget?.title}"? This action cannot be undone.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
