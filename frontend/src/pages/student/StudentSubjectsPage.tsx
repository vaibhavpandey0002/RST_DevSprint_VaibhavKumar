import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen } from 'lucide-react';
import { motion } from 'framer-motion';
import { studentExamsApi } from '../../api/endpoints';
import { getSubjectVisual } from '../../utils/subjects';
import { PageHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { ProgressRing } from '../../components/ui/ProgressRing';
import { CardSkeletonGrid } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/Button';

export function StudentSubjectsPage() {
  const navigate = useNavigate();
  const subjectsQ = useQuery({
    queryKey: ['student-subjects'],
    queryFn: studentExamsApi.subjects,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subjects"
        subtitle="Explore topic tracks, assigned assessment counts, and your highest recorded score per subject."
      />

      {subjectsQ.isLoading ? (
        <CardSkeletonGrid count={6} />
      ) : subjectsQ.isError ? (
        <EmptyState
          title="Could not load subjects"
          description="Please retry in a moment."
          action={<Button onClick={() => subjectsQ.refetch()}>Retry</Button>}
        />
      ) : !subjectsQ.data?.length ? (
        <EmptyState
          icon={<BookOpen className="w-6 h-6" />}
          title="No active subjects"
          description="Subjects will appear once your examiners publish assessments."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {subjectsQ.data.map((sub, idx) => {
            const vis = getSubjectVisual(sub.code, sub.name);
            return (
              <motion.button
                key={sub.subjectId}
                type="button"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.03, 0.25) }}
                whileHover={{ y: -3 }}
                onClick={() => navigate(`/student/exams?subject=${encodeURIComponent(sub.code)}`)}
                className="surface-card rounded-2xl p-5 text-left hover:border-indigo-500/40 dark:hover:shadow-glow transition-all flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3 w-full">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${vis.bg} ${vis.text} ${vis.border}`}>
                      {vis.icon}
                    </div>
                    <div className="min-w-0">
                      <span className={`text-[11px] font-mono font-semibold ${vis.text}`}>{sub.code}</span>
                      <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">{sub.name}</h2>
                    </div>
                  </div>
                  {sub.bestPercentage !== null && sub.bestPercentage !== undefined && (
                    <ProgressRing value={sub.bestPercentage} size={46} strokeWidth={4} tone={sub.bestPercentage >= 40 ? 'emerald' : 'amber'} />
                  )}
                </div>

                {sub.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{sub.description}</p>
                )}

                <div className="flex items-center justify-between pt-3 border-t border-slate-200/70 dark:border-slate-800 w-full text-xs">
                  <div className="flex items-center gap-2">
                    <Badge tone={sub.availableExamCount > 0 ? 'emerald' : 'neutral'}>
                      {sub.availableExamCount} open
                    </Badge>
                    <span className="text-slate-500 font-mono">
                      {sub.assignedExamCount} total · {sub.completedAttemptCount} done
                    </span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </div>
              </motion.button>
            );
          })}
        </div>
      )}
    </div>
  );
}
