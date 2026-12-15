import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CheckSquare,
  Play,
  Plus,
  Sparkles,
  Square,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import type { AllowedAction, Project, TestCase, TestPriority, TestStep } from '../types/qa';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/StatusBadge';

const ALLOWED_ACTIONS: AllowedAction[] = [
  'navigate',
  'click',
  'fill',
  'select',
  'scroll',
  'assertVisible',
  'assertText',
  'assertUrl',
  'waitForElement',
];

export const TestCasesPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [testCases, setTestCases] = useState<TestCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [showManualForm, setShowManualForm] = useState(false);

  // Manual test case builder state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [pageUrl, setPageUrl] = useState('/');
  const [category, setCategory] = useState('Basic User Workflow');
  const [priority, setPriority] = useState<TestPriority>('HIGH');
  const [expectedResult, setExpectedResult] = useState('');
  const [steps, setSteps] = useState<TestStep[]>([
    { action: 'navigate', target: '/' },
    { action: 'assertVisible', target: 'Login' },
  ]);

  const loadData = () => {
    if (!id) return;
    setLoading(true);
    Promise.all([api.getProject(id), api.listTestCases(id)])
      .then(([proj, tcRes]) => {
        setProject(proj);
        setTestCases(tcRes.testCases);
      })
      .catch((err) => setError(err.message || 'Failed to load test cases'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const handleGenerate = async () => {
    if (!id) return;
    setGenerating(true);
    setError(null);
    setInfoMsg(null);
    try {
      const res = await api.generateTests(id);
      setInfoMsg(`Generated ${res.testCases.length} test cases using ${res.modelUsed}.`);
      loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to generate tests.');
    } finally {
      setGenerating(false);
    }
  };

  const toggleApproval = async (tc: TestCase) => {
    try {
      const res = await api.updateTestCase(tc.id, { approved: !tc.approved });
      setTestCases((prev) => prev.map((item) => (item.id === tc.id ? res.testCase : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update approval');
    }
  };

  const handleDelete = async (testCaseId: string) => {
    try {
      await api.deleteTestCase(testCaseId);
      setTestCases((prev) => prev.filter((item) => item.id !== testCaseId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete test case');
    }
  };

  const handleCreateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setError(null);
    try {
      const res = await api.createManualTestCase(id, {
        title,
        description,
        pageUrl,
        category,
        priority,
        steps,
        expectedResult,
      });
      setTestCases((prev) => [res.testCase, ...prev]);
      setShowManualForm(false);
      setTitle('');
      setDescription('');
      setExpectedResult('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create test case');
    }
  };

  if (loading) {
    return <div className="h-64 rounded-xl bg-[#131722] border border-white/10 animate-pulse" />;
  }

  const approvedCount = testCases.filter((tc) => tc.approved).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs text-[#9CA3AF]">
            <Link to={`/projects/${id}`} className="hover:text-[#8B7CFF]">
              {project?.name ?? 'Project'}
            </Link>{' '}
            / Test Cases
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F3F4F6] mt-1">
            AI & Reviewed Test Cases
          </h1>
          <p className="text-xs text-[#9CA3AF] mt-1">
            {approvedCount} of {testCases.length} test cases approved for Playwright execution.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowManualForm((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#1B2230] hover:border-[#8B7CFF]/40 px-3.5 py-2 text-sm font-medium text-[#F3F4F6]"
          >
            <Plus className="h-4 w-4" /> Add Manual Test
          </button>
          <button
            type="button"
            disabled={generating}
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 rounded-lg bg-[#8B7CFF] hover:bg-[#7A6AF5] disabled:opacity-50 px-4 py-2 text-sm font-medium text-white"
          >
            <Sparkles className={`h-4 w-4 ${generating ? 'animate-pulse' : ''}`} />
            {generating ? 'Generating with Gemini...' : 'Generate with Gemini'}
          </button>
          {approvedCount > 0 && (
            <Link
              to={`/projects/${id}/execute`}
              className="inline-flex items-center gap-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] px-4 py-2 text-sm font-medium text-[#0B0D12]"
            >
              <Play className="h-4 w-4" /> Run Approved ({approvedCount})
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-4 text-sm text-[#EF4444] flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>{error}</div>
        </div>
      )}

      {infoMsg && (
        <div className="rounded-xl border border-[#22C55E]/30 bg-[#22C55E]/10 p-4 text-sm text-[#22C55E]">
          {infoMsg}
        </div>
      )}

      {showManualForm && (
        <form
          onSubmit={handleCreateManual}
          className="rounded-xl border border-[#8B7CFF]/30 bg-[#131722] p-5 space-y-4"
        >
          <h2 className="text-sm font-semibold text-[#F3F4F6]">Create Structured Test Case</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              required
              placeholder="Test Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-sm text-[#F3F4F6]"
            />
            <input
              type="text"
              required
              placeholder="Page URL or path (e.g. /login)"
              value={pageUrl}
              onChange={(e) => setPageUrl(e.target.value)}
              className="rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-sm font-mono text-[#F3F4F6]"
            />
            <input
              type="text"
              required
              placeholder="Category (e.g. Form Validation)"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-sm text-[#F3F4F6]"
            />
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TestPriority)}
              className="rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-sm text-[#F3F4F6]"
            >
              <option value="HIGH">HIGH Priority</option>
              <option value="MEDIUM">MEDIUM Priority</option>
              <option value="LOW">LOW Priority</option>
            </select>
          </div>
          <textarea
            required
            rows={2}
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-sm text-[#F3F4F6]"
          />
          <input
            type="text"
            required
            placeholder="Expected Result"
            value={expectedResult}
            onChange={(e) => setExpectedResult(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-sm text-[#F3F4F6]"
          />

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#9CA3AF]">Steps</span>
              <button
                type="button"
                onClick={() =>
                  setSteps((prev) => [...prev, { action: 'click', target: '' }])
                }
                className="text-xs text-[#8B7CFF] hover:underline"
              >
                + Add Step
              </button>
            </div>
            {steps.map((step, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <select
                  value={step.action}
                  onChange={(e) =>
                    setSteps((prev) =>
                      prev.map((s, i) =>
                        i === idx ? { ...s, action: e.target.value as AllowedAction } : s
                      )
                    )
                  }
                  className="col-span-4 rounded-lg border border-white/10 bg-[#0B0D12] px-2.5 py-1.5 text-xs font-mono text-[#F3F4F6]"
                >
                  {ALLOWED_ACTIONS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Target (label, text, or path)"
                  value={step.target}
                  onChange={(e) =>
                    setSteps((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, target: e.target.value } : s))
                    )
                  }
                  className="col-span-4 rounded-lg border border-white/10 bg-[#0B0D12] px-2.5 py-1.5 text-xs text-[#F3F4F6]"
                />
                <input
                  type="text"
                  placeholder="Value (optional)"
                  value={step.value ?? ''}
                  onChange={(e) =>
                    setSteps((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, value: e.target.value } : s))
                    )
                  }
                  className="col-span-3 rounded-lg border border-white/10 bg-[#0B0D12] px-2.5 py-1.5 text-xs text-[#F3F4F6]"
                />
                <button
                  type="button"
                  onClick={() => setSteps((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 text-xs text-[#EF4444] hover:underline"
                >
                  Del
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              className="rounded-lg border border-white/10 px-3.5 py-2 text-xs text-[#9CA3AF]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#8B7CFF] px-4 py-2 text-xs font-medium text-white"
            >
              Save Test Case
            </button>
          </div>
        </form>
      )}

      {testCases.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No test cases yet"
          description="Explore the website first, then click 'Generate with Gemini' (requires GEMINI_API_KEY in backend/.env) or add a structured manual test case."
        />
      ) : (
        <div className="space-y-4">
          {testCases.map((tc) => (
            <div
              key={tc.id}
              className={`rounded-xl border p-5 transition-colors ${
                tc.approved
                  ? 'border-white/10 bg-[#131722]'
                  : 'border-white/5 bg-[#131722]/50 opacity-75'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleApproval(tc)}
                      className="text-[#8B7CFF] hover:text-white"
                      title={tc.approved ? 'Approved for execution' : 'Excluded from execution'}
                    >
                      {tc.approved ? (
                        <CheckSquare className="h-4 w-4" />
                      ) : (
                        <Square className="h-4 w-4 text-[#9CA3AF]" />
                      )}
                    </button>
                    <span className="font-mono text-xs text-[#8B7CFF]">{tc.externalId}</span>
                    <h3 className="text-base font-semibold text-[#F3F4F6]">{tc.title}</h3>
                    <StatusBadge value={tc.priority} />
                    <span className="rounded-md bg-[#1B2230] border border-white/10 px-2 py-0.5 text-[11px] text-[#9CA3AF]">
                      {tc.category}
                    </span>
                    <span className="rounded-md bg-[#1B2230] border border-white/10 px-2 py-0.5 text-[11px] font-mono text-[#9CA3AF]">
                      {tc.source}
                    </span>
                  </div>
                  <p className="text-sm text-[#9CA3AF]">{tc.description}</p>
                </div>

                <button
                  type="button"
                  onClick={() => handleDelete(tc.id)}
                  className="p-2 rounded-lg text-[#9CA3AF] hover:text-[#EF4444] hover:bg-[#EF4444]/10 self-start"
                  title="Delete test case"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-white/10">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF] mb-2">
                    Playwright Action Steps ({tc.pageUrl})
                  </p>
                  <ol className="space-y-1.5">
                    {(tc.steps ?? []).map((step, i) => (
                      <li
                        key={i}
                        className="text-xs font-mono bg-[#0B0D12] border border-white/5 rounded px-2.5 py-1.5 text-[#F3F4F6]"
                      >
                        <span className="text-[#8B7CFF]">{step.action}</span>{' '}
                        <span className="text-[#9CA3AF]">→</span> "{step.target}"
                        {step.value !== undefined && step.value !== '' && (
                          <span className="text-[#22C55E]"> = "{step.value}"</span>
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF] mb-2">
                    Expected Result
                  </p>
                  <div className="rounded-lg bg-[#0B0D12] border border-white/5 p-3 text-xs text-[#F3F4F6]">
                    {tc.expectedResult}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
