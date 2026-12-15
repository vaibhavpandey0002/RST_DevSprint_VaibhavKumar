import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Navigate, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CheckCircle2, Eye, EyeOff, Lock, ShieldCheck, Timer, UserPlus } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../store/AuthContext';
import { getApiErrorMessage } from '../utils/errors';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().default(true),
});

const registerSchema = z
  .object({
    fullName: z.string().min(2, 'Full name must be at least 2 characters').max(150),
    email: z.string().email('Enter a valid email address'),
    password: z
      .string()
      .min(8, 'Must be at least 8 characters')
      .regex(/[A-Z]/, 'Must include an uppercase letter')
      .regex(/[a-z]/, 'Must include a lowercase letter')
      .regex(/[0-9]/, 'Must include a digit')
      .regex(/[^a-zA-Z0-9]/, 'Must include a special character'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
    rememberMe: z.boolean().default(true),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type LoginForm = z.infer<typeof loginSchema>;
type RegisterForm = z.infer<typeof registerSchema>;

export function LoginPage() {
  const { isAuthenticated, isLoading, user, login, registerAccount } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const loginForm = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', rememberMe: true },
  });

  const registerForm = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', password: '', confirmPassword: '', rememberMe: true },
  });

  if (!isLoading && isAuthenticated && user) {
    return <Navigate to={user.role === 'Student' ? '/student/dashboard' : '/dashboard'} replace />;
  }

  const fillDemo = (email: string, password: string) => {
    setMode('login');
    loginForm.setValue('email', email, { shouldValidate: true });
    loginForm.setValue('password', password, { shouldValidate: true });
    setServerError(null);
  };

  const onLoginSubmit = async (data: LoginForm) => {
    setServerError(null);
    try {
      const profile = await login(data.email, data.password, data.rememberMe);
      toast.success(`Welcome back, ${profile.fullName}`);
      navigate(profile.role === 'Student' ? '/student/dashboard' : '/dashboard', { replace: true });
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Invalid email or password.');
      setServerError(msg);
      toast.error(msg);
    }
  };

  const onRegisterSubmit = async (data: RegisterForm) => {
    setServerError(null);
    try {
      const profile = await registerAccount(data.fullName, data.email, data.password, data.rememberMe);
      toast.success(`Account created! Welcome, ${profile.fullName}`);
      navigate('/student/dashboard', { replace: true });
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Unable to create account.');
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

      {/* Auth Card Right */}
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

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setServerError(null);
              }}
              className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setServerError(null);
              }}
              className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                mode === 'register'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Create Account
            </button>
          </div>

          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            {mode === 'login' ? 'Sign in' : 'Create your account'}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {mode === 'login'
              ? 'Enter your ExamSphere credentials to continue.'
              : 'Register with your own name, email, and password as a Student.'}
          </p>

          {serverError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
            >
              {serverError}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} className="mt-6 space-y-4">
              <Input
                label="Email address"
                type="email"
                placeholder="you@examsphere.com"
                autoComplete="email"
                error={loginForm.formState.errors.email?.message}
                {...loginForm.register('email')}
              />

              <div className="relative">
                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  className="pr-10"
                  error={loginForm.formState.errors.password?.message}
                  {...loginForm.register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-[34px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <label className="flex items-center gap-2.5 text-sm text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  {...loginForm.register('rememberMe')}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Remember me on this device</span>
              </label>

              <Button type="submit" isLoading={loginForm.formState.isSubmitting} className="w-full" size="lg">
                Sign In
              </Button>
            </form>
          ) : (
            <form onSubmit={registerForm.handleSubmit(onRegisterSubmit)} className="mt-6 space-y-4">
              <Input
                label="Full Name"
                type="text"
                placeholder="Your full name"
                autoComplete="name"
                error={registerForm.formState.errors.fullName?.message}
                {...registerForm.register('fullName')}
              />

              <Input
                label="Email address"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                error={registerForm.formState.errors.email?.message}
                {...registerForm.register('email')}
              />

              <div className="relative">
                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Min 8 chars, upper, lower, digit, symbol"
                  autoComplete="new-password"
                  className="pr-10"
                  error={registerForm.formState.errors.password?.message}
                  {...registerForm.register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-[34px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <Input
                label="Confirm Password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Re-enter your password"
                autoComplete="new-password"
                error={registerForm.formState.errors.confirmPassword?.message}
                {...registerForm.register('confirmPassword')}
              />

              <label className="flex items-center gap-2.5 text-sm text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  {...registerForm.register('rememberMe')}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Keep me signed in (Remember me)</span>
              </label>

              <Button
                type="submit"
                isLoading={registerForm.formState.isSubmitting}
                className="w-full"
                size="lg"
                leftIcon={<UserPlus className="w-4 h-4" />}
              >
                Create Account &amp; Sign In
              </Button>
            </form>
          )}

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
