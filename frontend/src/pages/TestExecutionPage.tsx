import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Play, Sparkles, AlertCircle } from 'lucide-react';
import { api, ApiError } from '../api/client';
import type { Project, TestCase } from '../types/qa';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';

export const TestExecutionPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [project, setProject] = useState<Project | null>(null);
  const [testCases, setTestCases] = useState<TestCase[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([api.getProject(id), api.listTestCases(id)])
      .then(([proj, tcRes]) => {
        setProject(proj);
        setTestCases(tcRes.testCases);
        setSelectedIds(
          new Set(tcRes.testCases.filter((tc) => tc.approved).map((tc) => tc.id))
        );
      })
      .catch((err) => setError(err.message || 'Failed to load test cases'))
      .finally(() => setLoading(false));
  }, [id]);

  const toggleSelect = (tcId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(tcId)) next.delete(tcId);
      else next.add(tcId);
      return next;
    });
  };

  const handleRun = async () => {
    if (!id || selectedIds.size === 0) return;
    setRunning(true);
    setError(null);
    try {
      const res = await api.runTests(id, {
        testCaseIds: Array.from(selectedIds),
      });
      navigate(`/results/${res.testRun.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Test execution failed.');
      setRunning(false);
    }
  };

  if (loading) {
    return <div className="h-64 rounded-xl bg-[#131722] border border-white/10 animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs text-[#9CA3AF]">
            <Link to={`/projects/${id}`} className="hover:text-[#8B7CFF]">
              {project?.name ?? 'Project'}
            </Link>{' '}
            / Test Execution
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F3F4F6] mt-1">
            Playwright Test Execution Runner
          </h1>
          <p className="text-xs text-[#9CA3AF] mt-1">
            Select test cases to execute in isolated headless Chromium contexts.
          </p>
        </div>

        <button
          type="button"
          disabled={running || selectedIds.size === 0}
          onClick={handleRun}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-50 px-5 py-2.5 text-sm font-semibold text-[#0B0D12] transition-colors"
        >
          <Play className={`h-4 w-4 ${running ? 'animate-pulse' : ''}`} />
          {running ? 'Running Playwright Suite...' : `Execute ${selectedIds.size} Selected Tests`}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-4 text-sm text-[#EF4444] flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {running && (
        <div className="rounded-xl border border-[#8B7CFF]/30 bg-[#8B7CFF]/10 p-5 text-sm text-[#F3F4F6]">
          Launching isolated Playwright Chromium contexts, executing test steps, capturing console/network telemetry, and taking failure screenshots...
        </div>
      )}

      {testCases.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No test cases available"
          description="Generate test cases with Gemini or create manual test cases before executing a run."
          action={
            <Link
              to={`/projects/${id}/test-cases`}
              className="rounded-lg bg-[#8B7CFF] px-4 py-2 text-sm font-medium text-white"
            >
              Go to Test Cases
            </Link>
          }
        />
      ) : (
        <div className="rounded-xl border border-white/10 bg-[#131722] divide-y divide-white/10">
          <div className="px-5 py-3 flex items-center justify-between text-xs text-[#9CA3AF]">
            <span>{selectedIds.size} selected</span>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setSelectedIds(new Set(testCases.map((tc) => tc.id)))}
                className="text-[#8B7CFF] hover:underline"
              >
                Select all
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="hover:text-[#F3F4F6]"
              >
                Clear
              </button>
            </div>
          </div>
          {testCases.map((tc) => {
            const checked = selectedIds.has(tc.id);
            return (
              <label
                key={tc.id}
                className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-[#1B2230]/50 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSelect(tc.id)}
                    className="h-4 w-4 rounded border-white/20 bg-[#0B0D12] text-[#8B7CFF]"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-[#8B7CFF]">{tc.externalId}</span>
                      <span className="text-sm font-medium text-[#F3F4F6] truncate">
                        {tc.title}
                      </span>
                    </div>
                    <p className="text-xs text-[#9CA3AF] truncate mt-0.5">
                      {tc.category} · {tc.steps.length} step(s) · {tc.pageUrl}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {tc.approved && (
                    <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[#22C55E]">
                      <CheckCircle2 className="h-3 w-3" /> Approved
                    </span>
                  )}
                  <StatusBadge value={tc.priority} />
                </div>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
};
