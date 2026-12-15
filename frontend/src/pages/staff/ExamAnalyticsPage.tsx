import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { BarChart3, Download, Percent, Trophy, Users } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { examsApi, reportsApi } from '../../api/endpoints';
import { PageHeader } from '../../components/ui/Card';
import { Select } from '../../components/ui/Select';
import { StatCard } from '../../components/ui/StatCard';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { CardSkeletonGrid } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';

export function ExamAnalyticsPage() {
  const examsQ = useQuery({
    queryKey: ['exams-analytics-picker'],
    queryFn: () => examsApi.list({ page: 1, pageSize: 50 }),
  });

  const [selectedExamId, setSelectedExamId] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!selectedExamId && examsQ.data?.items.length) {
      setSelectedExamId(examsQ.data.items[0].id);
    }
  }, [examsQ.data, selectedExamId]);

  const analyticsQ = useQuery({
    queryKey: ['exam-analytics', selectedExamId],
    queryFn: () => reportsApi.examAnalytics(selectedExamId),
    enabled: Boolean(selectedExamId),
  });

  const handleExport = async () => {
    if (!selectedExamId) return;
    setExporting(true);
    try {
      const blob = await reportsApi.exportCsv(selectedExamId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `exam-results-${selectedExamId.slice(0, 8)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Results CSV downloaded');
    } catch {
      toast.error('Unable to export CSV');
    } finally {
      setExporting(false);
    }
  };

  const data = analyticsQ.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exam Analytics"
        subtitle="Score distribution histograms, summary statistics, and per-question difficulty performance."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="min-w-[260px]">
              <Select
                aria-label="Select examination"
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(e.target.value)}
                options={(examsQ.data?.items ?? []).map((e) => ({
                  value: e.id,
                  label: `${e.title} (${e.attemptCount} attempts)`,
                }))}
              />
            </div>
            <Button
              variant="outline"
              disabled={!selectedExamId}
              isLoading={exporting}
              onClick={handleExport}
              leftIcon={<Download className="w-4 h-4" />}
            >
              Export CSV
            </Button>
          </div>
        }
      />

      {analyticsQ.isLoading ? (
        <CardSkeletonGrid count={4} />
      ) : !data ? (
        <EmptyState
          icon={<BarChart3 className="w-6 h-6" />}
          title="Select an examination"
          description="Pick an exam from the selector above to inspect score distributions and item difficulty."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Evaluated" value={data.totalEvaluated} icon={<Users className="w-5 h-5" />} tone="indigo" hint={`Avg time: ${data.averageTimeUsedMinutes}m`} />
            <StatCard label="Average Score" value={data.averagePercentage} suffix="%" decimals={1} icon={<BarChart3 className="w-5 h-5" />} tone="sky" hint={`Median: ${data.medianPercentage}%`} />
            <StatCard label="Pass Rate" value={data.passRatePercentage} suffix="%" decimals={1} icon={<Percent className="w-5 h-5" />} tone="emerald" />
            <StatCard label="Highest Score" value={data.highestPercentage} suffix="%" decimals={1} icon={<Trophy className="w-5 h-5" />} tone="amber" hint={`Lowest: ${data.lowestPercentage}%`} />
          </div>

          <div className="surface-card rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-bold">Score Distribution Histogram</h2>
            {data.totalEvaluated === 0 ? (
              <EmptyState title="No evaluated results yet" description="Histogram buckets populate once students submit attempts." />
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.scoreDistribution}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                    <XAxis dataKey="rangeLabel" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <RechartsTooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                    <Bar dataKey="count" name="Students" fill="#6366f1" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="surface-card rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-bold">Per-Question Difficulty Analysis</h2>
            {data.questionStats.length === 0 ? (
              <EmptyState title="No questions" description="This exam has no questions attached yet." />
            ) : (
              <div className="space-y-3">
                {data.questionStats.map((q) => (
                  <div key={q.questionId} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-xs font-bold text-indigo-500">Q{q.displayOrder}</span>
                        <Badge tone={q.difficulty === 'Easy' ? 'emerald' : q.difficulty === 'Medium' ? 'amber' : 'rose'}>
                          {q.difficulty}
                        </Badge>
                        <p className="text-sm font-medium truncate">{q.text}</p>
                      </div>
                      <span className="font-mono text-xs font-bold tabular-nums shrink-0">
                        {q.correctCount} / {q.totalResponses} correct ({q.correctRatePercentage}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          q.correctRatePercentage >= 70
                            ? 'bg-emerald-500'
                            : q.correctRatePercentage >= 40
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                        }`}
                        style={{ width: `${Math.min(100, q.correctRatePercentage)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
