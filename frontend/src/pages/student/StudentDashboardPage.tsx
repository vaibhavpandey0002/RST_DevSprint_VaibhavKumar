import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileCheck2,
  Play,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis } from 'recharts';
import { studentExamsApi } from '../../api/endpoints';
import { useAuth } from '../../store/AuthContext';
import { useServerClock } from '../../hooks/useServerClock';
import { formatCountdownMs, formatShortDateTime } from '../../utils/time';
import { getSubjectVisual } from '../../utils/subjects';
import { PageHeader } from '../../components/ui/Card';
import { StatCard } from '../../components/ui/StatCard';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { CardSkeletonGrid } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';

export function StudentDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { getServerNowMs, displayTimezone } = useServerClock();

  const dashQ = useQuery({
    queryKey: ['student-dashboard'],
    queryFn: studentExamsApi.dashboard,
    refetchInterval: 30_000,
  });

  if (dashQ.isLoading) return <CardSkeletonGrid count={4} />;

  const data = dashQ.data;
  if (!data) {
    return (
      <EmptyState
        title="Unable to load dashboard"
        description="Refresh the page or verify backend connectivity."
        action={<Button onClick={() => dashQ.refetch()}>Retry</Button>}
      />
    );
  }

  const todayLabel = new Intl.DateTimeFormat('en-IN', {
    timeZone: displayTimezone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(getServerNowMs()));

  const nextExam = data.nextExam;
  const inProgress = data.inProgressExam;
  const nowMs = getServerNowMs();

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.fullName?.split(' ')[0] ?? 'Student'}`}
        subtitle={`${todayLabel} · Synced with ${displayTimezone}`}
        badge={<Badge tone="cyan">Student Workspace</Badge>}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => navigate('/student/system-check')} leftIcon={<ShieldCheck className="w-4 h-4" />}>
              System Check
            </Button>
            <Button onClick={() => navigate('/student/exams')} leftIcon={<FileCheck2 className="w-4 h-4" />}>
              Browse Exams
            </Button>
          </div>
        }
      />

      {/* Hero Row: Continue Attempt OR Next Up Exam */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 gradient-border p-6 flex flex-col justify-between gap-5">
          {inProgress ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Badge tone="cyan">Attempt In Progress</Badge>
                  <h2 className="mt-2 text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                    {inProgress.title}
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    {inProgress.subjectCode} · {inProgress.questionCount} questions · {inProgress.totalMarks} marks
                  </p>
                </div>
                <div className="rounded-xl bg-cyan-500/15 border border-cyan-500/30 px-3 py-2 text-right font-mono tabular-nums">
                  <p className="text-[10px] uppercase tracking-wider text-cyan-600 dark:text-cyan-300">Time Left</p>
                  <p className="text-lg font-bold text-cyan-700 dark:text-cyan-200">
                    {inProgress.deadlineUtc
                      ? formatCountdownMs(Math.max(0, new Date(inProgress.deadlineUtc).getTime() - nowMs))
                      : '—'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200/70 dark:border-slate-800">
                <span className="text-xs text-slate-500">Your saved responses are preserved on the server.</span>
                <Button onClick={() => navigate(`/student/attempts/${inProgress.attemptId}`)} leftIcon={<RotateCcw className="w-4 h-4" />}>
                  Continue Exam
                </Button>
              </div>
            </>
          ) : nextExam ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${getSubjectVisual(nextExam.subjectCode, nextExam.subjectName).bg} ${getSubjectVisual(nextExam.subjectCode, nextExam.subjectName).text} ${getSubjectVisual(nextExam.subjectCode, nextExam.subjectName).border}`}
                  >
                    {getSubjectVisual(nextExam.subjectCode, nextExam.subjectName).icon}
                  </div>
                  <div>
                    <Badge tone={nextExam.status === 'Available' ? 'emerald' : 'indigo'}>
                      {nextExam.status === 'Available' ? 'Next Up · Open Now' : 'Next Scheduled Exam'}
                    </Badge>
                    <h2 className="mt-1.5 text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                      {nextExam.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                      {nextExam.subjectCode} · {nextExam.timingMode === 'FixedWindow' ? 'Fixed Window' : `${nextExam.durationMinutes} min`} ·{' '}
                      {nextExam.questionCount} Qs · {nextExam.totalMarks} marks
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-indigo-500/10 border border-indigo-500/25 px-3 py-2 text-right font-mono tabular-nums">
                  <p className="text-[10px] uppercase tracking-wider text-indigo-500">
                    {nextExam.status === 'Available' ? 'Closes in' : 'Opens in'}
                  </p>
                  <p className="text-base font-bold text-indigo-700 dark:text-indigo-200">
                    {formatCountdownMs(
                      Math.max(
                        0,
                        new Date(nextExam.status === 'Available' ? nextExam.endTimeUtc : nextExam.startTimeUtc).getTime() - nowMs
                      )
                    )}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200/70 dark:border-slate-800">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Window: {formatShortDateTime(nextExam.startTimeUtc, displayTimezone)} →{' '}
                  {formatShortDateTime(nextExam.endTimeUtc, displayTimezone)}
                </span>
                {nextExam.status === 'Available' ? (
                  <Button onClick={() => navigate(`/student/exams/${nextExam.id}/instructions`)} leftIcon={<Play className="w-4 h-4" />}>
                    Review &amp; Start
                  </Button>
                ) : (
                  <Button variant="outline" onClick={() => navigate('/student/schedule')} leftIcon={<CalendarDays className="w-4 h-4" />}>
                    View Schedule
                  </Button>
                )}
              </div>
            </>
          ) : (
            <div className="py-4 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
              <h2 className="text-lg font-bold">No Pending Examinations</h2>
              <p className="text-sm text-slate-500">You have completed every currently assigned examination window.</p>
            </div>
          )}
        </div>

        {/* Mini Weekly Activity Chart */}
        <div className="surface-card rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">7-Day Activity</p>
              <p className="text-base font-bold mt-0.5">Attempt Cadence</p>
            </div>
            <Activity className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="h-32">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.weeklyActivity}>
                <XAxis dataKey="date" tickFormatter={(v: string) => v.slice(5)} tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                <RechartsTooltip
                  contentStyle={{ borderRadius: 12, fontSize: 12 }}
                  formatter={(v: number) => [`${v} attempt(s)`, 'Started']}
                />
                <Bar dataKey="count" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Animated Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Available Now" value={data.availableCount} icon={<Play className="w-5 h-5" />} tone="emerald" hint="Ready to begin" />
        <StatCard label="Upcoming" value={data.upcomingCount} icon={<Clock className="w-5 h-5" />} tone="indigo" hint="Scheduled windows" />
        <StatCard label="Average Score" value={data.averagePercentage} suffix="%" decimals={1} icon={<TrendingUp className="w-5 h-5" />} tone="sky" hint="Published results" />
        <StatCard label="Pass Rate" value={data.passRate} suffix="%" decimals={1} icon={<Award className="w-5 h-5" />} tone="amber" hint={`${data.completedCount} completed`} />
      </div>

      {/* Bottom Split: Recent Results + Quick Links */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 surface-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Recent Published Results</h2>
            <Button variant="ghost" size="sm" onClick={() => navigate('/student/results')}>
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          {data.recentResults.length === 0 ? (
            <EmptyState
              title="No published results yet"
              description="Results appear here once an examiner publishes evaluated grades."
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {data.recentResults.map((r) => (
                <button
                  key={r.resultId}
                  type="button"
                  onClick={() => navigate(`/student/results/${r.attemptId}`)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-[#18224A]/40 rounded-xl px-2 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{r.examTitle}</p>
                    <p className="text-xs text-slate-500">
                      {r.subjectCode} · {formatShortDateTime(r.evaluatedAtUtc, displayTimezone)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-sm font-bold tabular-nums">{r.percentage}%</span>
                    <Badge tone={r.isTerminated ? 'rose' : r.isPassed ? 'emerald' : 'amber'}>
                      {r.isTerminated ? 'Terminated' : r.isPassed ? 'Passed' : 'Failed'}
                    </Badge>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="surface-card rounded-2xl p-5 space-y-3">
          <h2 className="text-base font-bold">Quick Destinations</h2>
          {[
            { label: 'Explore Subjects', desc: 'Scores & exam counts per topic', to: '/student/subjects', icon: <BookOpen className="w-4 h-4 text-amber-500" /> },
            { label: 'Exam Schedule', desc: 'Calendar & window timeline', to: '/student/schedule', icon: <CalendarDays className="w-4 h-4 text-indigo-500" /> },
            { label: 'Performance Analytics', desc: 'Trends & subject strengths', to: '/student/performance', icon: <TrendingUp className="w-4 h-4 text-emerald-500" /> },
            { label: 'Rules & System Check', desc: 'Verify browser readiness', to: '/student/system-check', icon: <ShieldCheck className="w-4 h-4 text-cyan-500" /> },
          ].map((item) => (
            <button
              key={item.to}
              type="button"
              onClick={() => navigate(item.to)}
              className="w-full rounded-xl border border-slate-200/80 dark:border-slate-800 p-3 flex items-center justify-between gap-3 text-left hover:border-indigo-400/50 hover:bg-slate-50 dark:hover:bg-[#18224A]/50 transition-all"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="rounded-lg bg-slate-100 dark:bg-[#0B1020]/70 p-2 shrink-0">{item.icon}</div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{item.label}</p>
                  <p className="text-xs text-slate-500 truncate">{item.desc}</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
