import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CheckCircle2, Lock, ShieldCheck, Timer } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../store/AuthContext';
import { getApiErrorMessage } from '../utils/errors';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const fillDemo = (email: string, password: string) => {
    setValue('email', email, { shouldValidate: true });
    setValue('password', password, { shouldValidate: true });
    setServerError(null);
  };

  const onSubmit = async (data: LoginForm) => {
    setServerError(null);
    try {
      const profile = await login(data.email, data.password);
      toast.success(`Welcome back, ${profile.fullName}`);
      navigate(profile.role === 'Student' ? '/student/exams' : '/dashboard', { replace: true });
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Invalid email or password.');
      setServerError(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-slate-50 dark:bg-slate-950">
      {/* Hero Left */}
      <div className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 p-12 text-white relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-white/10 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <span className="text-2xl font-bold tracking-tight">ExamSphere</span>
        </div>

        <div className="relative z-10 max-w-lg space-y-6">
          <h1 className="text-4xl font-bold leading-tight">
            Reliable Online Examinations with Server-Enforced Integrity.
          </h1>
          <p className="text-indigo-100 text-base leading-relaxed">
            Authoritative UTC scheduling, atomic auto-finalization, real-time answer autosave, and strict activity monitoring built for high-stakes academic assessments.
          </p>
          <div className="space-y-3 pt-2 text-sm text-indigo-100">
            <div className="flex items-center gap-3">
              <Timer className="w-5 h-5 text-indigo-200 shrink-0" />
              <span>Fixed-window &amp; per-student deadlines synced to server UTC time</span>
            </div>
            <div className="flex items-center gap-3">
              <Lock className="w-5 h-5 text-indigo-200 shrink-0" />
              <span>Browser activity detection &amp; violation policy enforcement</span>
            </div>
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-indigo-200 shrink-0" />
              <span>Instant automated grading with complete audit trails</span>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-indigo-200">
          Note: Browser monitoring records activity and enforces exam rules best-effort; it deters and detects tab switches, focus loss, and copy/paste rather than claiming physical-device prevention.
        </p>
      </div>

      {/* Login Card Right */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="w-full max-w-md rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-8 shadow-xl"
        >
          <div className="lg:hidden flex items-center gap-2.5 mb-6">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <span className="text-xl font-bold">ExamSphere</span>
          </div>

          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Sign in</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Enter your ExamSphere credentials to continue.
          </p>

          {serverError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <Input
              label="Email address"
              type="email"
              placeholder="you@examsphere.com"
              autoComplete="email"
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              autoComplete="current-password"
              error={errors.password?.message}
              {...register('password')}
            />

            <Button type="submit" isLoading={isSubmitting} className="w-full" size="lg">
              Sign In
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400 mb-2.5">
              Demo Credentials (Development)
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fillDemo('admin@examsphere.com', 'Admin@123')}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-xs font-medium hover:border-indigo-400 transition-colors"
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => fillDemo('examiner@examsphere.com', 'Examiner@123')}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-xs font-medium hover:border-indigo-400 transition-colors"
              >
                Examiner 1
              </button>
              <button
                type="button"
                onClick={() => fillDemo('examiner2@examsphere.com', 'Examiner@123')}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-xs font-medium hover:border-indigo-400 transition-colors"
              >
                Examiner 2
              </button>
              <button
                type="button"
                onClick={() => fillDemo('student1@examsphere.com', 'Student@123')}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-xs font-medium hover:border-indigo-400 transition-colors"
              >
                Student 1
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
