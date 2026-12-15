import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { CalendarDays, ChevronLeft, ChevronRight, List } from 'lucide-react';
import { studentExamsApi } from '../../api/endpoints';
import { useServerClock } from '../../hooks/useServerClock';
import { formatShortDateTime } from '../../utils/time';
import { PageHeader } from '../../components/ui/Card';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { IconButton } from '../../components/ui/IconButton';
import { Badge } from '../../components/ui/Badge';
import { CardSkeletonGrid } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/Button';

export function StudentSchedulePage() {
  const navigate = useNavigate();
  const { displayTimezone } = useServerClock();
  const [view, setView] = useState<'month' | 'agenda'>('month');
  const [cursorMonth, setCursorMonth] = useState(() => new Date());

  const scheduleQ = useQuery({
    queryKey: ['student-schedule'],
    queryFn: () => studentExamsApi.schedule(),
  });

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursorMonth), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(cursorMonth), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [cursorMonth]);

  const exams = scheduleQ.data ?? [];

  const openExamTarget = (examId: string, status: string, attemptId?: string | null) => {
    if (status === 'InProgress' && attemptId) navigate(`/student/attempts/${attemptId}`);
    else if (status === 'Completed' && attemptId) navigate(`/student/results/${attemptId}`);
    else navigate(`/student/exams/${examId}/instructions`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exam Schedule"
        subtitle={`All assigned windows shown in ${displayTimezone}.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {view === 'month' && (
              <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#121A33] p-1">
                <IconButton label="Previous month" size="sm" onClick={() => setCursorMonth((m) => subMonths(m, 1))}>
                  <ChevronLeft className="w-4 h-4" />
                </IconButton>
                <span className="px-2.5 text-xs font-semibold min-w-[110px] text-center">
                  {format(cursorMonth, 'MMMM yyyy')}
                </span>
                <IconButton label="Next month" size="sm" onClick={() => setCursorMonth((m) => addMonths(m, 1))}>
                  <ChevronRight className="w-4 h-4" />
                </IconButton>
              </div>
            )}
            <SegmentedControl
              value={view}
              onChange={setView}
              ariaLabel="Calendar view"
              options={[
                { value: 'month', label: 'Month', icon: <CalendarDays className="w-3.5 h-3.5" /> },
                { value: 'agenda', label: 'Agenda', icon: <List className="w-3.5 h-3.5" /> },
              ]}
            />
          </div>
        }
      />

      {scheduleQ.isLoading ? (
        <CardSkeletonGrid count={4} />
      ) : exams.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="w-6 h-6" />}
          title="No scheduled exams"
          description="You have no assigned published examination windows on your calendar."
        />
      ) : view === 'month' ? (
        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#18224A]/60 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d} className="py-2.5">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-200/70 dark:divide-slate-800/70">
            {days.map((day) => {
              const inMonth = isSameMonth(day, cursorMonth);
              const isToday = isSameDay(day, new Date());
              const dayExams = exams.filter((e) => {
                const s = new Date(e.startTimeUtc);
                const end = new Date(e.endTimeUtc);
                return isSameDay(day, s) || isSameDay(day, end);
              });
              return (
                <div
                  key={day.toISOString()}
                  className={`min-h-[96px] p-2 space-y-1 ${!inMonth ? 'opacity-40 bg-slate-50/40 dark:bg-slate-950/30' : ''}`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-mono ${
                        isToday
                          ? 'flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-white font-bold'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {format(day, 'd')}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {dayExams.slice(0, 3).map((e) => {
                      const isStart = isSameDay(day, new Date(e.startTimeUtc));
                      return (
                        <button
                          key={`${day.toISOString()}-${e.id}`}
                          type="button"
                          onClick={() => openExamTarget(e.id, e.status, e.attemptId)}
                          className={`w-full text-left rounded-md px-1.5 py-0.5 text-[10px] font-medium truncate transition-colors ${
                            isStart
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25'
                              : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 hover:bg-amber-500/25'
                          }`}
                          title={`${e.title} (${isStart ? 'Opens' : 'Closes'})`}
                        >
                          {isStart ? 'Opens: ' : 'Closes: '}
                          {e.title}
                        </button>
                      );
                    })}
                    {dayExams.length > 3 && (
                      <span className="block text-[10px] font-mono text-slate-400 px-1">
                        +{dayExams.length - 3} more
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {exams.map((exam) => (
            <div
              key={exam.id}
              className="surface-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 hover:border-indigo-400/50 transition-all"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <Badge tone="indigo">{exam.subjectCode}</Badge>
                  <Badge tone={exam.status === 'Available' ? 'emerald' : exam.status === 'Terminated' ? 'rose' : 'neutral'}>
                    {exam.status}
                  </Badge>
                </div>
                <h3 className="text-base font-bold">{exam.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {formatShortDateTime(exam.startTimeUtc, displayTimezone)} →{' '}
                  {formatShortDateTime(exam.endTimeUtc, displayTimezone)} ·{' '}
                  {exam.timingMode === 'FixedWindow' ? 'Fixed Window' : `${exam.durationMinutes} min`}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => openExamTarget(exam.id, exam.status, exam.attemptId)}>
                Open Exam
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
