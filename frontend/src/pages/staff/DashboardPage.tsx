import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertOctagon, ArrowRight, CheckCircle2, Clock, FileCheck2, GraduationCap, ShieldAlert, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { dashboardApi, examsApi, monitoringApi } from '../../api/endpoints';
import { useAuth } from '../../store/AuthContext';
import { useServerClock } from '../../hooks/useServerClock';
import { formatShortDateTime } from '../../utils/time';
import { PageHeader } from '../../components/ui/Card';
import { StatCard } from '../../components/ui/StatCard';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { CardSkeletonGrid, TableSkeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';

const PIE_COLORS = ['#6366f1', '#10b981', '#64748b'];

export function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { getServerNowMs, displayTimezone } = useServerClock();

  const summaryQ = useQuery({ queryKey: ['dashboard-summary'], queryFn: dashboardApi.summary });
  const participationQ = useQuery({ queryKey: ['dashboard-participation'], queryFn: dashboardApi.participation });
  const resultsQ = useQuery({ queryKey: ['dashboard-results-summary'], queryFn: dashboardApi.resultsSummary });
  const activityQ = useQuery({ queryKey: ['dashboard-activity'], queryFn: dashboardApi.activity });
  const upcomingExamsQ = useQuery({
    queryKey: ['exams-upcoming-attention'],
    queryFn: () => examsApi.list({ status: 'upcoming', page: 1, pageSize: 5 }),
  });
  const liveQ = useQuery({
    queryKey: ['monitoring-live-dash'],
    queryFn: monitoringApi.live,
    refetchInterval: 15_000,
  });

  const summary = summaryQ.data;
  const terminatedStudents = (activityQ.data ?? []).filter((a) => a.terminatedAttempts > 0);
  const soonExams = (upcomingExamsQ.data?.items ?? []).filter((e) => {
    const diff = new Date(e.startTimeUtc).getTime() - getServerNowMs();
    return diff > 0 && diff <= 24 * 3600 * 1000;
  });
  const examStatusData = summary
    ? [
        { name: 'Upcoming', value: summary.upcomingExams },
        { name: 'Active', value: summary.activeExams },
        { name: 'Completed', value: summary.completedExams },
      ]
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={user?.role === 'Administrator' ? 'Platform Overview' : 'Examiner Dashboard'}
        subtitle="Real-time examination participation, outcomes, live monitoring, and proctoring alerts."
        badge={<Badge tone="cyan" className="font-mono">{liveQ.data?.length ?? 0} Live Now</Badge>}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => navigate('/monitoring/live')} leftIcon={<Activity className="w-4 h-4" />}>
              Live Monitor
            </Button>
            <Button onClick={() => navigate('/exams')} leftIcon={<FileCheck2 className="w-4 h-4" />}>
              Manage Exams
            </Button>
          </div>
        }
      />

      {summaryQ.isLoading ? (
        <CardSkeletonGrid count={4} />
      ) : summary ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Active Students"
            value={summary.totalStudents}
            hint={`${summary.totalExaminers} active examiner(s)`}
            icon={<GraduationCap className="w-5 h-5" />}
            tone="indigo"
          />
          <StatCard
            label="Total Examinations"
            value={summary.totalExams}
            hint={`${summary.activeExams} active · ${summary.upcomingExams} upcoming`}
            icon={<FileCheck2 className="w-5 h-5" />}
            tone="emerald"
          />
          <StatCard
            label="Total Attempts"
            value={summary.totalAttempts}
            hint={`${summary.completedExams} completed exam(s)`}
            icon={<Users className="w-5 h-5" />}
            tone="sky"
          />
          <StatCard
            label="Terminated Attempts"
            value={summary.terminatedAttempts}
            hint="Policy violation terminations"
            icon={<AlertOctagon className="w-5 h-5" />}
            tone="rose"
          />
        </div>
      ) : null}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Activity className="w-4 h-4 text-indigo-500" /> Exam Lifecycle Breakdown
          </h2>
          {examStatusData.every((d) => d.value === 0) ? (
            <EmptyState title="No exams yet" description="Create an exam to see lifecycle distribution." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={examStatusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={4}
                  >
                    {examStatusData.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-500" /> Participation per Examination
          </h2>
          {participationQ.data && participationQ.data.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={participationQ.data.slice(0, 6)}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                  <XAxis dataKey="examTitle" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="assignedCount" name="Assigned" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="startedCount" name="Started" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="submittedCount" name="Submitted" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="terminatedCount" name="Terminated" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="No participation data" description="Assign students to exams to track participation." />
          )}
        </div>
      </div>

      {/* Needs Attention & Results Bento Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 surface-card rounded-2xl p-5">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Pass vs Fail Summary per Examination
          </h2>
          {resultsQ.data && resultsQ.data.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={resultsQ.data}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                  <XAxis dataKey="examTitle" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="passedCount" stackId="a" name="Passed" fill="#10b981" />
                  <Bar dataKey="failedCount" stackId="a" name="Failed / Terminated" fill="#f43f5e" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="No evaluated results yet" description="Results appear here once attempts are finalized." />
          )}
        </div>

        {/* Needs Attention Card */}
        <div className="gradient-border p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <AlertOctagon className="w-4 h-4 text-rose-500" /> Needs Attention
            </h2>
            <Badge tone={terminatedStudents.length + soonExams.length > 0 ? 'rose' : 'emerald'}>
              {terminatedStudents.length + soonExams.length} Alert(s)
            </Badge>
          </div>

          {terminatedStudents.length === 0 && soonExams.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              No terminated attempts or imminent exam starts right now.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              {terminatedStudents.slice(0, 4).map((st) => (
                <button
                  key={st.studentId}
                  type="button"
                  onClick={() => navigate('/monitoring/logs')}
                  className="w-full rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-left flex items-center justify-between gap-2 hover:bg-rose-500/15 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-rose-700 dark:text-rose-300 truncate">{st.studentName}</p>
                    <p className="text-[11px] text-rose-600/80 dark:text-rose-400">
                      {st.terminatedAttempts} terminated · {st.totalViolations} violation(s)
                    </p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                </button>
              ))}
              {soonExams.slice(0, 3).map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => navigate(`/exams/${ex.id}`)}
                  className="w-full rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-left flex items-center justify-between gap-2 hover:bg-amber-500/15 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-amber-800 dark:text-amber-300 truncate flex items-center gap-1">
                      <Clock className="w-3 h-3 shrink-0" /> {ex.title}
                    </p>
                    <p className="text-[11px] text-amber-700/80 dark:text-amber-400">
                      Opens {formatShortDateTime(ex.startTimeUtc, displayTimezone)}
                    </p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Student Activity Summary Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-500" /> Student Proctoring Activity Summary
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Aggregated browser activity events recorded across examinations
            </p>
          </div>
        </div>

        {activityQ.isLoading ? (
          <TableSkeleton rows={4} />
        ) : !activityQ.data || activityQ.data.length === 0 ? (
          <EmptyState
            title="No activity events recorded yet"
            description="Monitoring events from student exam sessions will appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-3 pr-4">Student</th>
                  <th className="py-3 px-3">Tab Switch</th>
                  <th className="py-3 px-3">Blur</th>
                  <th className="py-3 px-3">Fullscreen Exit</th>
                  <th className="py-3 px-3">Copy/Paste</th>
                  <th className="py-3 px-3">Shortcuts</th>
                  <th className="py-3 px-3">Violations</th>
                  <th className="py-3 pl-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {activityQ.data.map((row) => (
                  <tr key={row.studentId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 pr-4">
                      <p className="font-medium">{row.studentName}</p>
                      <p className="text-xs text-slate-500">{row.studentEmail}</p>
                    </td>
                    <td className="py-3 px-3 font-mono">{row.tabSwitchCount}</td>
                    <td className="py-3 px-3 font-mono">{row.windowBlurCount}</td>
                    <td className="py-3 px-3 font-mono">{row.fullscreenExitCount}</td>
                    <td className="py-3 px-3 font-mono">{row.copyPasteCutCount}</td>
                    <td className="py-3 px-3 font-mono">{row.restrictedShortcutCount}</td>
                    <td className="py-3 px-3">
                      <Badge tone={row.totalViolations > 0 ? 'amber' : 'neutral'} className="font-mono">
                        {row.totalViolations}
                      </Badge>
                    </td>
                    <td className="py-3 pl-3">
                      {row.terminatedAttempts > 0 ? (
                        <Badge tone="rose">{row.terminatedAttempts} Terminated</Badge>
                      ) : (
                        <Badge tone="emerald">Clear</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
