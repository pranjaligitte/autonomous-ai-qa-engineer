import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bug,
  CheckCircle2,
  FolderKanban,
  PlayCircle,
  Plus,
  XCircle,
  Ban,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';
import type { DashboardStatsResponse } from '../types/qa';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';

export const DashboardPage: React.FC = () => {
  const [data, setData] = useState<DashboardStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getDashboardStats()
      .then(setData)
      .catch((err) => setError(err.message || 'Failed to load dashboard statistics'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 rounded-lg bg-[#131722] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-28 rounded-xl bg-[#131722] border border-white/10 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-6 text-sm text-[#EF4444]">
        {error ?? 'Unable to load dashboard data.'}
      </div>
    );
  }

  const { summary, recentRuns, recentBugReports } = data;

  const metrics = [
    {
      label: 'Total Testing Projects',
      value: summary.totalProjects,
      icon: FolderKanban,
      color: 'text-[#8B7CFF]',
    },
    {
      label: 'Total Test Runs',
      value: summary.totalTestRuns,
      icon: PlayCircle,
      color: 'text-[#8B7CFF]',
    },
    {
      label: 'Test Cases Executed',
      value: summary.totalTestCasesExecuted,
      icon: AlertTriangle,
      color: 'text-[#F3F4F6]',
    },
    {
      label: 'Passed Tests',
      value: summary.passedTests,
      icon: CheckCircle2,
      color: 'text-[#22C55E]',
    },
    {
      label: 'Failed Tests',
      value: summary.failedTests,
      icon: XCircle,
      color: 'text-[#EF4444]',
    },
    {
      label: 'Blocked Tests',
      value: summary.blockedTests,
      icon: Ban,
      color: 'text-[#F59E0B]',
    },
  ];

  const chartData = [
    { name: 'Passed', count: summary.passedTests, color: '#22C55E' },
    { name: 'Failed', count: summary.failedTests, color: '#EF4444' },
    { name: 'Blocked', count: summary.blockedTests, color: '#F59E0B' },
    { name: 'Inconclusive', count: summary.inconclusiveTests, color: '#8B7CFF' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F3F4F6]">
            QA Command Dashboard
          </h1>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Live Playwright execution telemetry, AI test coverage, and verified defect reports.
          </p>
        </div>
        <Link
          to="/projects/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#8B7CFF] hover:bg-[#7A6AF5] px-4 py-2.5 text-sm font-medium text-white transition-colors"
        >
          <Plus className="h-4 w-4" /> New Testing Project
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <div
              key={m.label}
              className="rounded-xl border border-white/10 bg-[#131722] p-5 flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
                  {m.label}
                </p>
                <p className="text-3xl font-semibold text-[#F3F4F6] mt-2 tabular-nums">
                  {m.value}
                </p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-[#1B2230] border border-white/10 flex items-center justify-center">
                <Icon className={`h-5 w-5 ${m.color}`} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 rounded-xl border border-white/10 bg-[#131722] p-5">
          <h2 className="text-sm font-semibold text-[#F3F4F6] mb-1">
            Test Outcome Distribution
          </h2>
          <p className="text-xs text-[#9CA3AF] mb-4">
            Aggregated across all recorded test runs ({summary.inconclusiveTests} inconclusive)
          </p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <XAxis
                  dataKey="name"
                  stroke="#9CA3AF"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#9CA3AF"
                  fontSize={12}
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  contentStyle={{
                    backgroundColor: '#1B2230',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: '8px',
                    color: '#F3F4F6',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-3 rounded-xl border border-white/10 bg-[#131722] p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#F3F4F6]">Recent Testing Activity</h2>
              <p className="text-xs text-[#9CA3AF]">Latest Playwright execution runs</p>
            </div>
            <Link to="/history" className="text-xs text-[#8B7CFF] hover:underline">
              View history
            </Link>
          </div>

          {recentRuns.length === 0 ? (
            <EmptyState
              icon={PlayCircle}
              title="No test runs recorded yet"
              description="Create a project, explore its pages with Playwright, and execute your first test suite."
              action={
                <Link
                  to="/projects/new"
                  className="rounded-lg bg-[#1B2230] border border-white/10 px-3.5 py-2 text-xs font-medium text-[#F3F4F6] hover:border-[#8B7CFF]/40"
                >
                  Create Project
                </Link>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-[#9CA3AF]">
                    <th className="pb-2.5 font-medium">Project</th>
                    <th className="pb-2.5 font-medium">Status</th>
                    <th className="pb-2.5 font-medium">Pass / Fail</th>
                    <th className="pb-2.5 font-medium text-right">Started</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {recentRuns.map((run) => (
                    <tr key={run.id} className="hover:bg-[#1B2230]/50">
                      <td className="py-3 pr-3">
                        <Link
                          to={`/results/${run.id}`}
                          className="font-medium text-[#F3F4F6] hover:text-[#8B7CFF]"
                        >
                          {run.project?.name ?? run.projectId}
                        </Link>
                      </td>
                      <td className="py-3 pr-3">
                        <StatusBadge value={run.status} />
                      </td>
                      <td className="py-3 pr-3 text-xs tabular-nums">
                        <span className="text-[#22C55E]">{run.passedTests} passed</span>
                        <span className="text-[#9CA3AF]"> / </span>
                        <span className="text-[#EF4444]">{run.failedTests} failed</span>
                      </td>
                      <td className="py-3 text-right text-xs text-[#9CA3AF]">
                        {new Date(run.startedAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-[#131722] p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-semibold text-[#F3F4F6]">Recent Bug Reports</h2>
            <p className="text-xs text-[#9CA3AF]">
              Evidence-backed defects created from failed test executions
            </p>
          </div>
          <Link to="/bug-reports" className="text-xs text-[#8B7CFF] hover:underline">
            All bug reports
          </Link>
        </div>

        {recentBugReports.length === 0 ? (
          <EmptyState
            icon={Bug}
            title="No bug reports yet"
            description="When a Playwright test fails with verifiable evidence, an evidence-backed bug report appears here."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recentBugReports.map((bug) => (
              <Link
                key={bug.id}
                to={`/bug-reports/${bug.id}`}
                className="rounded-lg border border-white/10 bg-[#1B2230]/70 hover:border-[#8B7CFF]/40 p-4 transition-colors block"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-mono text-[#8B7CFF]">{bug.bugKey}</span>
                  <StatusBadge value={bug.severity} />
                </div>
                <p className="text-sm font-medium text-[#F3F4F6] line-clamp-1">{bug.title}</p>
                <p className="text-xs text-[#9CA3AF] mt-1 line-clamp-2">{bug.actualBehaviour}</p>
                <p className="text-[11px] text-[#9CA3AF] mt-2 font-mono truncate">
                  {bug.affectedPage}
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
