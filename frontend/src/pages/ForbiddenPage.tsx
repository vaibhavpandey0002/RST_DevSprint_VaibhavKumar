import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button } from '../components/ui/Button';

export function ForbiddenPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-950">
      <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center shadow-lg">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h1 className="mt-4 text-2xl font-bold">403 — Access Denied</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Your role does not have permission to view this page.
        </p>
        <Link to="/" className="mt-6 inline-block">
          <Button>Go to My Workspace</Button>
        </Link>
      </div>
    </div>
  );
}
