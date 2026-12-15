import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Maximize2, RefreshCw, ShieldAlert, Wifi, XCircle } from 'lucide-react';
import { metaApi } from '../../api/endpoints';
import { PageHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';

interface CheckItem {
  name: string;
  passed: boolean;
  detail: string;
  tip: string;
}

export function StudentSystemCheckPage() {
  const [checking, setChecking] = useState(false);
  const [checks, setChecks] = useState<CheckItem[]>([]);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [offsetMs, setOffsetMs] = useState<number | null>(null);

  const runDiagnostics = useCallback(async () => {
    setChecking(true);
    const t0 = performance.now();
    let pingOk = false;
    let measuredLatency = 0;
    let measuredOffset = 0;

    try {
      const res = await metaApi.getTime();
      measuredLatency = Math.round(performance.now() - t0);
      measuredOffset = Math.round(new Date(res.serverNowUtc).getTime() - Date.now());
      pingOk = true;
    } catch {
      pingOk = false;
    }

    setLatencyMs(pingOk ? measuredLatency : null);
    setOffsetMs(pingOk ? measuredOffset : null);

    const hasFullscreen = Boolean(document.fullscreenEnabled && typeof document.documentElement.requestFullscreen === 'function');
    const hasVisibility = typeof document.visibilityState !== 'undefined' && typeof document.hidden !== 'undefined';
    const hasClipboard = typeof navigator.clipboard !== 'undefined' || 'oncopy' in document;
    const viewportOk = window.innerWidth >= 768;

    setChecks([
      {
        name: 'Fullscreen API Support',
        passed: hasFullscreen,
        detail: hasFullscreen ? 'Supported and enabled in browser' : 'Blocked or unavailable in this browser',
        tip: 'Use desktop Chrome, Microsoft Edge, or Mozilla Firefox with fullscreen permissions allowed.',
      },
      {
        name: 'Page Visibility API',
        passed: hasVisibility,
        detail: hasVisibility ? 'Available for tab-switch monitoring' : 'Not detected',
        tip: 'Update your browser to a modern Chromium or Firefox release.',
      },
      {
        name: 'Clipboard & Shortcut Listeners',
        passed: hasClipboard,
        detail: hasClipboard ? 'Standard DOM clipboard events supported' : 'Restricted clipboard capability',
        tip: 'Ensure browser security extensions do not suppress DOM clipboard events.',
      },
      {
        name: 'Server Connectivity (/api/time)',
        passed: pingOk && measuredLatency < 2500,
        detail: pingOk ? `Reachable (${measuredLatency} ms round-trip, offset ${measuredOffset} ms)` : 'API unreachable',
        tip: 'Verify internet/network stability before launching a timed exam.',
      },
      {
        name: 'Screen & Viewport Size',
        passed: viewportOk,
        detail: `${window.innerWidth} × ${window.innerHeight} px`,
        tip: 'Recommended width >= 768 px on desktop or laptop for split-panel question navigation.',
      },
    ]);
    setChecking(false);
  }, []);

  useEffect(() => {
    runDiagnostics();
  }, [runDiagnostics]);

  const allPassed = checks.length > 0 && checks.every((c) => c.passed);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exam Rules & System Check"
        subtitle="Verify your browser compatibility and review proctoring & timing policies before starting an assessment."
        badge={
          checks.length > 0 ? (
            <Badge tone={allPassed ? 'emerald' : 'amber'}>{allPassed ? 'System Ready' : 'Needs Attention'}</Badge>
          ) : undefined
        }
        actions={
          <Button onClick={runDiagnostics} isLoading={checking} leftIcon={<RefreshCw className="w-4 h-4" />}>
            Re-run Checks
          </Button>
        }
      />

      {/* Readiness Banner */}
      <div className="gradient-border p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {allPassed ? (
            <CheckCircle2 className="w-8 h-8 text-emerald-500 shrink-0" />
          ) : (
            <XCircle className="w-8 h-8 text-amber-500 shrink-0" />
          )}
          <div>
            <h2 className="text-base font-bold">
              {allPassed ? 'Your environment is ready for proctored exams' : 'One or more checks require attention'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {latencyMs !== null
                ? `Server latency: ${latencyMs} ms · Clock offset vs server UTC: ${offsetMs} ms`
                : 'Unable to measure latency against server.'}
            </p>
          </div>
        </div>
        <Badge tone={allPassed ? 'emerald' : 'amber'} className="font-mono">
          {checks.filter((c) => c.passed).length} / {checks.length} Passed
        </Badge>
      </div>

      {/* Diagnostic Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {checks.map((item) => (
          <div key={item.name} className="surface-card rounded-2xl p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-sm">{item.name}</span>
              <Badge tone={item.passed ? 'emerald' : 'rose'}>{item.passed ? 'PASS' : 'FAIL'}</Badge>
            </div>
            <p className="text-xs font-mono text-slate-600 dark:text-slate-300">{item.detail}</p>
            {!item.passed && <p className="text-xs text-amber-600 dark:text-amber-400">Tip: {item.tip}</p>}
          </div>
        ))}
      </div>

      {/* Rules Summary */}
      <div className="surface-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-base font-bold">
          <ShieldAlert className="w-5 h-5 text-rose-500" /> Exam Monitoring &amp; Timing Rules
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <div className="rounded-xl bg-slate-50 dark:bg-[#0B1020]/60 p-4 space-y-1.5 border border-slate-200/70 dark:border-slate-800">
            <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Wifi className="w-4 h-4 text-indigo-500" /> Server Time &amp; Auto-Submit
            </p>
            <p>
              All deadlines are enforced by authoritative server UTC time. Refreshing preserves your deadline and answers; leaving the tab does not pause the clock.
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-[#0B1020]/60 p-4 space-y-1.5 border border-slate-200/70 dark:border-slate-800">
            <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Maximize2 className="w-4 h-4 text-rose-500" /> Strict Policy Violations
            </p>
            <p>
              Tab switches, window focus loss, fullscreen exits, copy/cut/paste, right-click, and DevTools shortcuts are recorded and count toward violation limits.
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-[#0B1020]/60 p-4 space-y-1.5 border border-slate-200/70 dark:border-slate-800">
            <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
              <ClipboardCheck className="w-4 h-4 text-emerald-500" /> Best-Effort Telemetry
            </p>
            <p>
              Browser monitoring records and enforces session rules during your attempt on a best-effort basis and does not guarantee cheating prevention against external devices.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
