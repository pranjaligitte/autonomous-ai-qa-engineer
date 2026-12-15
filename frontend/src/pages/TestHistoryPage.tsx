import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, History, Play } from 'lucide-react';
import {
  Bar,
  BarChart,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';
import type { Project, TestRun } from '../types/qa';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';

export const TestHistoryPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [runs, setRuns] = useState<TestRun[]>([]);
  const [baselineId, setBaselineId] = useState<string>('');
  const [targetId, setTargetId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api
      .getProjectHistory(id)
      .then((res) => {
        setProject(res.project);
        setRuns(res.runs);
        if (res.runs.length >= 2) {
          setTargetId(res.runs[0].id);
          setBaselineId(res.runs[1].id);
        } else if (res.runs.length === 1) {
          setTargetId(res.runs[0].id);
          setBaselineId(res.runs[0].id);
        }
      })
      .catch((err) => setError(err.message || 'Failed to load test history'))
      .finally(() => setLoading(false));
  }, [id]);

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

  const chartData = [...runs]
    .reverse()
    .map((r, idx) => ({
      name: `Run #${idx + 1}`,
      Passed: r.passedTests,
      Failed: r.failedTests,
      Blocked: r.blockedTests,
    }));

  const baseline = runs.find((r) => r.id === baselineId);
  const target = runs.find((r) => r.id === targetId);

  const deltaPassed = target && baseline ? target.passedTests - baseline.passedTests : 0;
  const deltaFailed = target && baseline ? target.failedTests - baseline.failedTests : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs text-[#9CA3AF]">
            <Link to={`/projects/${id}`} className="hover:text-[#8B7CFF]">
              {project?.name ?? 'Project'}
            </Link>{' '}
            / Test History
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F3F4F6] mt-1">
            Historical Test Runs & Comparison
          </h1>
        </div>

        <Link
          to={`/projects/${id}/execute`}
          className="inline-flex items-center gap-2 rounded-lg bg-[#8B7CFF] hover:bg-[#7A6AF5] px-4 py-2 text-sm font-medium text-white self-start"
        >
          <Play className="h-4 w-4" /> New Test Run
        </Link>
      </div>

      {runs.length === 0 ? (
        <EmptyState
          icon={History}
          title="No historical runs yet"
          description="Execute your test suite to build historical trend metrics and compare runs."
        />
      ) : (
        <>
          <div className="rounded-xl border border-white/10 bg-[#131722] p-5">
            <h2 className="text-sm font-semibold text-[#F3F4F6] mb-4">
              Pass / Fail Trend Across Runs
            </h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <XAxis dataKey="name" stroke="#9CA3AF" fontSize={12} tickLine={false} />
                  <YAxis stroke="#9CA3AF" fontSize={12} allowDecimals={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1B2230',
                      borderColor: 'rgba(255,255,255,0.12)',
                      borderRadius: '8px',
                      color: '#F3F4F6',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Passed" stackId="a" fill="#22C55E" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Failed" stackId="a" fill="#EF4444" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Blocked" stackId="a" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {runs.length >= 2 && baseline && target && (
            <div className="rounded-xl border border-white/10 bg-[#131722] p-5 space-y-4">
              <h2 className="text-sm font-semibold text-[#F3F4F6]">Compare Two Runs</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">Baseline Run</label>
                  <select
                    value={baselineId}
                    onChange={(e) => setBaselineId(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs font-mono text-[#F3F4F6]"
                  >
                    {runs.map((r) => (
                      <option key={r.id} value={r.id}>
                        {new Date(r.startedAt).toLocaleString()} ({r.passedTests}P / {r.failedTests}F)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">Target Run</label>
                  <select
                    value={targetId}
                    onChange={(e) => setTargetId(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs font-mono text-[#F3F4F6]"
                  >
                    {runs.map((r) => (
                      <option key={r.id} value={r.id}>
                        {new Date(r.startedAt).toLocaleString()} ({r.passedTests}P / {r.failedTests}F)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div className="rounded-lg bg-[#0B0D12] border border-white/10 p-3">
                  <p className="text-[11px] text-[#9CA3AF]">Passed Delta</p>
                  <p
                    className={`text-lg font-semibold mt-1 ${
                      deltaPassed >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'
                    }`}
                  >
                    {deltaPassed >= 0 ? `+${deltaPassed}` : deltaPassed}
                  </p>
                </div>
                <div className="rounded-lg bg-[#0B0D12] border border-white/10 p-3">
                  <p className="text-[11px] text-[#9CA3AF]">Failed Delta</p>
                  <p
                    className={`text-lg font-semibold mt-1 ${
                      deltaFailed <= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'
                    }`}
                  >
                    {deltaFailed > 0 ? `+${deltaFailed}` : deltaFailed}
                  </p>
                </div>
                <div className="rounded-lg bg-[#0B0D12] border border-white/10 p-3">
                  <p className="text-[11px] text-[#9CA3AF]">Baseline Total</p>
                  <p className="text-lg font-semibold text-[#F3F4F6] mt-1">{baseline.totalTests}</p>
                </div>
                <div className="rounded-lg bg-[#0B0D12] border border-white/10 p-3">
                  <p className="text-[11px] text-[#9CA3AF]">Target Total</p>
                  <p className="text-lg font-semibold text-[#F3F4F6] mt-1">{target.totalTests}</p>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-white/10 bg-[#131722] overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-[#9CA3AF] bg-[#1B2230]/50">
                  <th className="px-5 py-3 font-medium">Run Timestamp</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Passed</th>
                  <th className="px-5 py-3 font-medium">Failed</th>
                  <th className="px-5 py-3 font-medium">Blocked / Inc.</th>
                  <th className="px-5 py-3 font-medium text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {runs.map((run) => (
                  <tr key={run.id} className="hover:bg-[#1B2230]/40">
                    <td className="px-5 py-3.5 text-xs text-[#F3F4F6]">
                      {new Date(run.startedAt).toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value={run.status} />
                    </td>
                    <td className="px-5 py-3.5 text-xs font-mono text-[#22C55E]">
                      {run.passedTests}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-mono text-[#EF4444]">
                      {run.failedTests}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-mono text-[#F59E0B]">
                      {run.blockedTests} / {run.inconclusiveTests}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        to={`/results/${run.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#8B7CFF] hover:underline"
                      >
                        Inspect <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
