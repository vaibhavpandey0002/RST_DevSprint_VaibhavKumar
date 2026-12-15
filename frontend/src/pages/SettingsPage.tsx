import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { Globe, KeyRound, Monitor, Moon, PanelLeft, Sparkles, Sun, User } from 'lucide-react';
import { authApi } from '../api/endpoints';
import { useAuth } from '../store/AuthContext';
import { useTheme, type DensityMode, type ThemeMode } from '../store/ThemeContext';
import { useServerClock } from '../hooks/useServerClock';
import { formatUtcInTimezone } from '../utils/time';
import { getApiErrorMessage } from '../utils/errors';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { SegmentedControl } from '../components/ui/SegmentedControl';

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'Must be at least 8 characters')
      .regex(/[A-Z]/, 'Must include an uppercase letter')
      .regex(/[a-z]/, 'Must include a lowercase letter')
      .regex(/[0-9]/, 'Must include a digit')
      .regex(/[^a-zA-Z0-9]/, 'Must include a special character'),
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type ChangePasswordForm = z.infer<typeof changePasswordSchema>;

function computeStrength(pw: string): { score: number; label: string; color: string } {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[a-z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^a-zA-Z0-9]/.test(pw)) score++;

  if (score <= 2) return { score, label: 'Weak', color: 'bg-rose-500' };
  if (score <= 4) return { score, label: 'Good', color: 'bg-amber-500' };
  return { score, label: 'Strong', color: 'bg-emerald-500' };
}

export function SettingsPage() {
  const { user, logout } = useAuth();
  const { theme, setTheme, sidebarCollapsed, setSidebarCollapsed, density, setDensity, reduceMotion, setReduceMotion } = useTheme();
  const { displayTimezone } = useServerClock();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordForm>({
    resolver: zodResolver(changePasswordSchema),
  });

  const newPwValue = watch('newPassword') ?? '';
  const strength = computeStrength(newPwValue);

  const onChangePassword = async (data: ChangePasswordForm) => {
    setServerError(null);
    try {
      await authApi.changePassword({
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      });
      toast.success('Password updated. Please sign in with your new password.');
      logout();
      navigate('/login', { replace: true });
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Unable to change password.');
      setServerError(msg);
      toast.error(msg);
    }
  };

  const themeOptions: { value: ThemeMode; label: string; icon: JSX.Element }[] = [
    { value: 'light', label: 'Light', icon: <Sun className="w-4 h-4" /> },
    { value: 'dark', label: 'Dark', icon: <Moon className="w-4 h-4" /> },
    { value: 'system', label: 'System', icon: <Monitor className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage your profile, password, appearance, and workspace preferences.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile Card */}
        <section className="surface-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-3">
            <Avatar name={user?.fullName ?? 'User'} size="lg" />
            <div>
              <h2 className="text-base font-semibold flex items-center gap-2">
                <User className="w-4 h-4 text-indigo-500" /> Profile
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Your ExamSphere account details</p>
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-sm">
            <div>
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Full name</dt>
              <dd className="mt-1 font-semibold">{user?.fullName}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Role</dt>
              <dd className="mt-1">
                <Badge tone="indigo">{user?.role}</Badge>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Email</dt>
              <dd className="mt-1 font-mono text-xs">{user?.email}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Last login</dt>
              <dd className="mt-1 text-xs">{formatUtcInTimezone(user?.lastLoginAtUtc, displayTimezone)}</dd>
            </div>
          </dl>
        </section>

        {/* Preferences Card */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-violet-50 dark:bg-violet-950/60 p-2.5 text-violet-600 dark:text-violet-400">
              <Monitor className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Appearance &amp; Workspace</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Saved automatically on this device</p>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Theme</label>
            <div className="grid grid-cols-3 gap-2">
              {themeOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setTheme(opt.value);
                    toast.success(`Theme set to ${opt.label}`);
                  }}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-all ${
                    theme === opt.value
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {opt.icon}
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
            <div className="flex items-center gap-3">
              <PanelLeft className="w-4 h-4 text-slate-500" />
              <div>
                <p className="text-sm font-medium">Collapsed sidebar by default</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Compact icon-only navigation on desktop</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={sidebarCollapsed}
              aria-label="Toggle collapsed sidebar"
              onClick={() => {
                const next = !sidebarCollapsed;
                setSidebarCollapsed(next);
                toast.success(next ? 'Sidebar collapsed' : 'Sidebar expanded');
              }}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                sidebarCollapsed ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                  sidebarCollapsed ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
            <div>
              <p className="text-sm font-medium">Interface density</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Adjust card padding across tables and views</p>
            </div>
            <SegmentedControl<DensityMode>
              ariaLabel="Interface density"
              value={density}
              onChange={(d) => {
                setDensity(d);
                toast.success(`Density set to ${d}`);
              }}
              options={[
                { value: 'comfortable', label: 'Comfortable' },
                { value: 'compact', label: 'Compact' },
              ]}
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
            <div className="flex items-center gap-3">
              <Sparkles className="w-4 h-4 text-slate-500" />
              <div>
                <p className="text-sm font-medium">Reduce motion</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Minimize animations and disable celebratory confetti</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={reduceMotion}
              aria-label="Toggle reduce motion"
              onClick={() => {
                const next = !reduceMotion;
                setReduceMotion(next);
                toast.success(next ? 'Reduced motion enabled' : 'Standard motion enabled');
              }}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                reduceMotion ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                  reduceMotion ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-800/60 px-3.5 py-3 text-sm">
            <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
              <Globe className="w-4 h-4 text-indigo-500" />
              <span>Configured Display Timezone</span>
            </div>
            <Badge tone="sky" className="font-mono">
              {displayTimezone}
            </Badge>
          </div>
        </section>

        {/* Change Password */}
        <section className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-5">
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/60 p-2.5 text-amber-600 dark:text-amber-400">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Change Password</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                After changing your password you will be signed out and asked to log in again.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit(onChangePassword)} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
            <Input
              label="Current Password"
              type="password"
              autoComplete="current-password"
              error={errors.currentPassword?.message || serverError || undefined}
              {...register('currentPassword')}
            />

            <div>
              <Input
                label="New Password"
                type="password"
                autoComplete="new-password"
                error={errors.newPassword?.message}
                {...register('newPassword')}
              />
              {newPwValue && (
                <div className="mt-2 space-y-1">
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ${strength.color}`}
                      style={{ width: `${(strength.score / 5) * 100}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Strength: {strength.label}</p>
                </div>
              )}
            </div>

            <Input
              label="Confirm New Password"
              type="password"
              autoComplete="new-password"
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />

            <div className="md:col-span-3 flex justify-end pt-2">
              <Button type="submit" isLoading={isSubmitting}>
                Update Password
              </Button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
