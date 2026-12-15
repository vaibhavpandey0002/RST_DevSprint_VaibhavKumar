import { useQuery } from '@tanstack/react-query';
import { Award, Clock, Sparkles, TrendingUp, Trophy } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { studentExamsApi } from '../../api/endpoints';
import { PageHeader } from '../../components/ui/Card';
import { StatCard } from '../../components/ui/StatCard';
import { CardSkeletonGrid } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/Button';
import { useNavigate } from 'react-router-dom';

export function StudentPerformancePage() {
  const navigate = useNavigate();
  const analyticsQ = useQuery({
    queryKey: ['student-analytics'],
    queryFn: studentExamsApi.analytics,
  });

  if (analyticsQ.isLoading) return <CardSkeletonGrid count={4} />;
  const data = analyticsQ.data;

  if (!data) {
    return (
      <EmptyState
        title="Analytics unavailable"
        description="Unable to load your performance insights."
        action={<Button onClick={() => analyticsQ.refetch()}>Retry</Button>}
      />
    );
  }

  const outcomePie = [
    { name: 'Passed', value: data.passedCount, color: '#10b981' },
    { name: 'Failed', value: data.failedCount, color: '#f59e0b' },
    { name: 'Terminated', value: data.terminatedCount, color: '#f43f5e' },
  ].filter((x) => x.value > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Performance Analytics"
        subtitle="Real-time insights computed from your published examination results."
      />

      {/* Strengths Banner */}
      <div className="gradient-border p-5 flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-fuchsia-600 text-white">
          <Sparkles className="w-5 h-5" />
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-indigo-500">Performance Summary</p>
          <p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-100">{data.strengthSummary}</p>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Passed Exams" value={data.passedCount} icon={<Trophy className="w-5 h-5" />} tone="emerald" />
        <StatCard label="Best Subject" value={data.subjectStats[0]?.averagePercentage ?? 0} suffix="%" decimals={1} icon={<Award className="w-5 h-5" />} tone="indigo" hint={data.bestSubject ?? 'No data yet'} />
        <StatCard label="Avg Time Used" value={data.averageTimeUsedMinutes} suffix="m" decimals={1} icon={<Clock className="w-5 h-5" />} tone="sky" hint={`Out of ${data.averageAllowedMinutes}m avg allowed`} />
        <StatCard label="Subjects Tested" value={data.subjectStats.length} icon={<TrendingUp className="w-5 h-5" />} tone="amber" hint={data.weakestSubject ? `Focus: ${data.weakestSubject}` : 'Consistent'} />
      </div>

      {data.scoreTrend.length === 0 ? (
        <EmptyState
          title="No published results yet"
          description="Complete an examination and wait for results to be published to populate your trend charts."
          action={<Button onClick={() => navigate('/student/exams')}>Explore Exams</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Score Trend Line */}
          <div className="lg:col-span-2 surface-card rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-bold">Score Trend Over Time (%)</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.scoreTrend}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <RechartsTooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                  <Line type="monotone" dataKey="percentage" stroke="#6366f1" strokeWidth={3} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Outcome Donut */}
          <div className="surface-card rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-bold">Outcome Split</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={outcomePie} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={4}>
                    {outcomePie.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Subject-wise Average Bar Chart */}
          <div className="lg:col-span-3 surface-card rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-bold">Subject-wise Average &amp; Best Scores (%)</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.subjectStats}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                  <XAxis dataKey="subjectCode" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <RechartsTooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                  <Bar dataKey="averagePercentage" name="Average %" fill="#7c3aed" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="bestPercentage" name="Best %" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
