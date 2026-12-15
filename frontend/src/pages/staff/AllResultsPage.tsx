import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Download } from 'lucide-react';
import { examsApi, resultsApi } from '../../api/endpoints';
import { useServerClock } from '../../hooks/useServerClock';
import { formatUtcInTimezone } from '../../utils/time';
import type { ExamResultDto } from '../../types';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Badge } from '../../components/ui/Badge';
import { DataTable, type Column } from '../../components/ui/DataTable';

export function AllResultsPage() {
  const { displayTimezone } = useServerClock();
  const [examId, setExamId] = useState('');
  const [page, setPage] = useState(1);

  const examsQ = useQuery({
    queryKey: ['exams-filter-list'],
    queryFn: () => examsApi.list({ page: 1, pageSize: 100 }),
  });

  const resultsQ = useQuery({
    queryKey: ['all-results', { examId, page }],
    queryFn: () => resultsApi.all({ examId: examId || undefined, page, pageSize: 20 }),
  });

  const exportCsv = () => {
    const rows = resultsQ.data?.items ?? [];
    if (!rows.length) {
      toast.error('No results to export');
      return;
    }
    const headers = ['Exam', 'Student', 'Email', 'MarksObtained', 'TotalMarks', 'Percentage', 'Passed', 'Terminated', 'EvaluatedAtUtc'];
    const lines = [
      headers.join(','),
      ...rows.map((r) =>
        [`"${r.examTitle}"`, `"${r.studentName}"`, r.studentEmail, r.marksObtained, r.totalMarks, r.percentage, r.isPassed, r.isTerminated, r.evaluatedAtUtc].join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'examsphere_all_results.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('CSV exported');
  };

  const columns: Column<ExamResultDto>[] = [
    {
      key: 'exam',
      header: 'Examination',
      sortable: true,
      sortValue: (r) => r.examTitle,
      render: (r) => (
        <div>
          <p className="font-medium">{r.examTitle}</p>
          <p className="text-xs text-slate-500">{r.subjectName}</p>
        </div>
      ),
    },
    {
      key: 'student',
      header: 'Student',
      sortable: true,
      sortValue: (r) => r.studentName,
      render: (r) => (
        <div>
          <p className="font-medium">{r.studentName}</p>
          <p className="text-xs font-mono text-slate-500">{r.studentEmail}</p>
        </div>
      ),
    },
    {
      key: 'score',
      header: 'Score',
      sortable: true,
      sortValue: (r) => r.percentage,
      render: (r) => (
        <span className="font-mono font-semibold">
          {r.marksObtained}/{r.totalMarks} ({r.percentage}%)
        </span>
      ),
    },
    {
      key: 'outcome',
      header: 'Outcome',
      render: (r) =>
        r.isTerminated ? (
          <Badge tone="rose">Terminated</Badge>
        ) : (
          <Badge tone={r.isPassed ? 'emerald' : 'rose'}>{r.isPassed ? 'Passed' : 'Failed'}</Badge>
        ),
    },
    {
      key: 'evaluated',
      header: 'Evaluated',
      render: (r) => <span className="text-xs">{formatUtcInTimezone(r.evaluatedAtUtc, displayTimezone)}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">All Examination Results</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Platform-wide result ledger across all examinations.
          </p>
        </div>
        <Button variant="outline" onClick={exportCsv} leftIcon={<Download className="w-4 h-4" />}>
          Export CSV
        </Button>
      </div>

      <DataTable
        data={resultsQ.data?.items ?? []}
        columns={columns}
        keyExtractor={(r) => r.id}
        isLoading={resultsQ.isLoading}
        page={page}
        pageSize={20}
        totalCount={resultsQ.data?.totalCount}
        onPageChange={setPage}
        toolbarExtra={
          <Select
            aria-label="Filter results by exam"
            value={examId}
            onChange={(e) => {
              setExamId(e.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'All Examinations' },
              ...(examsQ.data?.items ?? []).map((e) => ({ value: e.id, label: e.title })),
            ]}
          />
        }
      />
    </div>
  );
}
