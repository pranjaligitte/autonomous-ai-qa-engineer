import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bug,
  Camera,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Globe,
  Terminal,
} from 'lucide-react';
import { api } from '../api/client';
import type { TestResult, TestRun } from '../types/qa';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';
import { ScreenshotModal } from '../components/ScreenshotModal';

export const TestResultsPage: React.FC = () => {
  const { runId } = useParams<{ runId: string }>();
  const navigate = useNavigate();

  const [testRun, setTestRun] = useState<TestRun | null>(null);
  const [results, setResults] = useState<TestResult[]>([]);
  const [recentRuns, setRecentRuns] = useState<TestRun[]>([]);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [modalImage, setModalImage] = useState<{ url: string; title: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);

    if (!runId) {
      api
        .getDashboardStats()
        .then((dash) => {
          setRecentRuns(dash.recentRuns);
          if (dash.recentRuns.length > 0) {
            navigate(`/results/${dash.recentRuns[0].id}`, { replace: true });
          }
        })
        .catch((err) => setError(err.message || 'Failed to load recent test runs'))
        .finally(() => setLoading(false));
      return;
    }

    api
      .getTestRunResults(runId)
      .then((res) => {
        setTestRun(res.testRun);
        setResults(res.results);
        // Auto-expand failed or blocked results for immediate triage
        setExpandedIds(
          new Set(
            res.results
              .filter((r) => r.status === 'FAILED' || r.status === 'BLOCKED')
              .map((r) => r.id)
          )
        );
      })
      .catch((err) => setError(err.message || 'Failed to load test run results'))
      .finally(() => setLoading(false));
  }, [runId, navigate]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (loading) {
    return <div className="h-64 rounded-xl bg-[#131722] border border-white/10 animate-pulse" />;
  }

  if (error) {
    return (
      <div className="rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-6 text-sm text-[#EF4444]">
        {error}
      </div>
    );
  }

  if (!runId && recentRuns.length === 0) {
    return (
      <EmptyState
        icon={ClipboardCheck}
        title="No test runs available"
        description="Run a Playwright test suite on one of your projects to inspect results and evidence."
        action={
          <Link
            to="/projects"
            className="rounded-lg bg-[#8B7CFF] px-4 py-2 text-sm font-medium text-white"
          >
            Go to Projects
          </Link>
        }
      />
    );
  }

  if (!testRun) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs text-[#9CA3AF]">
            <Link to={`/projects/${testRun.projectId}`} className="hover:text-[#8B7CFF]">
              {testRun.project?.name ?? 'Project'}
            </Link>{' '}
            / Test Run Results
          </p>
          <div className="flex items-center gap-3 mt-1">
            <h1 className="text-2xl font-semibold tracking-tight text-[#F3F4F6]">
              Execution Evidence & Results
            </h1>
            <StatusBadge value={testRun.status} />
          </div>
          <p className="text-xs font-mono text-[#9CA3AF] mt-1">
            Run ID: {testRun.id} · Started {new Date(testRun.startedAt).toLocaleString()}
          </p>
        </div>

        <Link
          to={`/projects/${testRun.projectId}/history`}
          className="rounded-lg border border-white/10 bg-[#1B2230] px-4 py-2 text-sm font-medium text-[#F3F4F6] hover:border-[#8B7CFF]/40 self-start"
        >
          View Run History
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Total Tests', value: testRun.totalTests, color: 'text-[#F3F4F6]' },
          { label: 'Passed', value: testRun.passedTests, color: 'text-[#22C55E]' },
          { label: 'Failed', value: testRun.failedTests, color: 'text-[#EF4444]' },
          { label: 'Blocked', value: testRun.blockedTests, color: 'text-[#F59E0B]' },
          { label: 'Inconclusive', value: testRun.inconclusiveTests, color: 'text-[#8B7CFF]' },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-white/10 bg-[#131722] p-4">
            <p className="text-[11px] uppercase tracking-wider text-[#9CA3AF]">{card.label}</p>
            <p className={`text-2xl font-semibold mt-1 tabular-nums ${card.color}`}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      <div className="space-y-3">
        {results.map((res) => {
          const isOpen = expandedIds.has(res.id);
          const steps = res.executedSteps ?? [];
          const consoleErrors = res.consoleErrors ?? [];
          const networkErrors = res.networkErrors ?? [];

          return (
            <div
              key={res.id}
              className="rounded-xl border border-white/10 bg-[#131722] overflow-hidden"
            >
              <button
                type="button"
                onClick={() => toggleExpand(res.id)}
                className="w-full px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-left hover:bg-[#1B2230]/40"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {isOpen ? (
                    <ChevronDown className="h-4 w-4 text-[#9CA3AF] shrink-0" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-[#9CA3AF] shrink-0" />
                  )}
                  <span className="font-mono text-xs text-[#8B7CFF] shrink-0">
                    {res.testCase?.externalId ?? 'TC'}
                  </span>
                  <span className="font-medium text-sm text-[#F3F4F6] truncate">
                    {res.testCase?.title ?? 'Test Case'}
                  </span>
                  <StatusBadge value={res.status} />
                </div>

                <div className="flex items-center gap-4 text-xs text-[#9CA3AF] shrink-0">
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Clock className="h-3.5 w-3.5" /> {res.executionDuration} ms
                  </span>
                  {res.screenshotUrl && (
                    <span className="inline-flex items-center gap-1 text-[#8B7CFF]">
                      <Camera className="h-3.5 w-3.5" /> Screenshot
                    </span>
                  )}
                  {res.bugReport && (
                    <span className="inline-flex items-center gap-1 text-[#EF4444]">
                      <Bug className="h-3.5 w-3.5" /> {res.bugReport.bugKey}
                    </span>
                  )}
                </div>
              </button>

              {isOpen && (
                <div className="px-5 pb-5 pt-3 border-t border-white/10 space-y-4 bg-[#0B0D12]/40">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF] mb-1">
                        Actual Outcome
                      </p>
                      <p className="text-sm text-[#F3F4F6]">{res.actualResult}</p>
                      {res.failureReason && (
                        <div className="mt-2 rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 p-3 text-xs text-[#EF4444] flex items-start gap-2">
                          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                          <span>{res.failureReason}</span>
                        </div>
                      )}
                    </div>

                    {res.bugReport && (
                      <div className="flex items-start justify-between rounded-lg border border-[#EF4444]/30 bg-[#131722] p-3.5">
                        <div>
                          <p className="text-xs font-mono text-[#EF4444]">
                            {res.bugReport.bugKey} · {res.bugReport.severity}
                          </p>
                          <p className="text-sm font-medium text-[#F3F4F6] mt-0.5">
                            {res.bugReport.title}
                          </p>
                        </div>
                        <Link
                          to={`/bug-reports/${res.bugReport.id}`}
                          className="rounded-md bg-[#EF4444]/15 border border-[#EF4444]/30 px-3 py-1.5 text-xs font-medium text-[#EF4444] hover:bg-[#EF4444]/25 shrink-0"
                        >
                          Open Bug
                        </Link>
                      </div>
                    )}
                  </div>

                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF] mb-2">
                      Executed Steps ({steps.length})
                    </p>
                    <div className="space-y-1.5">
                      {steps.map((s) => (
                        <div
                          key={s.index}
                          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-lg border border-white/10 bg-[#131722] px-3 py-2 text-xs"
                        >
                          <div className="font-mono">
                            <span className="text-[#9CA3AF] mr-2">#{s.index + 1}</span>
                            <span className="text-[#8B7CFF]">{s.action}</span>{' '}
                            <span className="text-[#F3F4F6]">"{s.target}"</span>
                            {s.value && <span className="text-[#22C55E]"> = "{s.value}"</span>}
                            {s.locatorUsed && (
                              <span className="text-[#9CA3AF] ml-2">[{s.locatorUsed}]</span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="text-[#9CA3AF] font-mono">{s.durationMs}ms</span>
                            <StatusBadge value={s.status} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-lg border border-white/10 bg-[#131722] p-3.5">
                      <p className="text-xs font-semibold text-[#F3F4F6] flex items-center gap-1.5 mb-2">
                        <Terminal className="h-3.5 w-3.5 text-[#F59E0B]" /> Console Errors (
                        {consoleErrors.length})
                      </p>
                      {consoleErrors.length === 0 ? (
                        <p className="text-xs text-[#9CA3AF]">No browser console errors captured.</p>
                      ) : (
                        <ul className="space-y-1 text-xs font-mono text-[#EF4444] max-h-40 overflow-auto">
                          {consoleErrors.map((errText, idx) => (
                            <li key={idx} className="break-all">
                              {errText}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="rounded-lg border border-white/10 bg-[#131722] p-3.5">
                      <p className="text-xs font-semibold text-[#F3F4F6] flex items-center gap-1.5 mb-2">
                        <Globe className="h-3.5 w-3.5 text-[#EF4444]" /> Failed Network Requests (
                        {networkErrors.length})
                      </p>
                      {networkErrors.length === 0 ? (
                        <p className="text-xs text-[#9CA3AF]">No failed HTTP requests captured.</p>
                      ) : (
                        <ul className="space-y-1 text-xs font-mono text-[#EF4444] max-h-40 overflow-auto">
                          {networkErrors.map((netErr, idx) => (
                            <li key={idx} className="break-all">
                              {netErr.method} {netErr.url} →{' '}
                              {netErr.status ?? netErr.failureText ?? 'failed'}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  {res.screenshotUrl && (
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF] mb-2">
                        Captured Screenshot Evidence (Click to enlarge)
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setModalImage({
                            url: res.screenshotUrl!,
                            title: `${res.testCase?.externalId ?? ''} — ${res.testCase?.title ?? ''}`,
                          })
                        }
                        className="block rounded-lg overflow-hidden border border-white/15 hover:border-[#8B7CFF] transition-colors max-w-md"
                      >
                        <img
                          src={res.screenshotUrl}
                          alt="Failure screenshot"
                          className="w-full h-auto"
                        />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <ScreenshotModal
        imageUrl={modalImage?.url ?? null}
        title={modalImage?.title}
        onClose={() => setModalImage(null)}
      />
    </div>
  );
};
