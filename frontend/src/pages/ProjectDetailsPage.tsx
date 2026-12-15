import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Compass,
  ExternalLink,
  History,
  Play,
  Sparkles,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../api/client';
import type { Project } from '../types/qa';
import { StatusBadge } from '../components/StatusBadge';

export const ProjectDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    api
      .getProject(id)
      .then(setProject)
      .catch((err) => setError(err.message || 'Failed to load project'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <div className="h-48 rounded-xl bg-[#131722] border border-white/10 animate-pulse" />;
  }

  if (error || !project) {
    return (
      <div className="rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-6 text-sm text-[#EF4444]">
        {error ?? 'Project not found.'}
      </div>
    );
  }

  const workflowCards = [
    {
      step: '1. Explore Website',
      title: 'Playwright Discovery',
      description: 'Open target URL, discover safe same-origin pages, headings, buttons, links, and forms.',
      to: `/projects/${project.id}/exploration`,
      icon: Compass,
      badge: `${project._count?.explorations ?? 0} snapshots`,
    },
    {
      step: '2. Generate Tests',
      title: 'Gemini AI Test Cases',
      description: 'Generate, inspect, and approve structured Playwright test cases.',
      to: `/projects/${project.id}/test-cases`,
      icon: Sparkles,
      badge: `${project._count?.testCases ?? 0} test cases`,
    },
    {
      step: '3. Execute Suite',
      title: 'Playwright Runner',
      description: 'Execute approved tests, capture failure screenshots, console errors, and network errors.',
      to: `/projects/${project.id}/execute`,
      icon: Play,
      badge: `${project._count?.testRuns ?? 0} runs`,
    },
    {
      step: '4. Audit History',
      title: 'Run Comparisons',
      description: 'Review past executions, compare pass/fail deltas, and inspect bug reports.',
      to: `/projects/${project.id}/history`,
      icon: History,
      badge: 'History',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-white/10 bg-[#131722] p-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-[#F3F4F6]">
                {project.name}
              </h1>
              {project.ownershipConfirmed && (
                <span className="inline-flex items-center gap-1 rounded-md bg-[#22C55E]/15 border border-[#22C55E]/30 px-2 py-0.5 text-xs text-[#22C55E]">
                  <CheckCircle2 className="h-3 w-3" /> Authorised
                </span>
              )}
            </div>
            <a
              href={project.websiteUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-mono text-[#8B7CFF] hover:underline"
            >
              {project.websiteUrl} <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
          <Link
            to={`/projects/${project.id}/exploration`}
            className="inline-flex items-center gap-2 rounded-lg bg-[#8B7CFF] hover:bg-[#7A6AF5] px-4 py-2 text-sm font-medium text-white"
          >
            <Compass className="h-4 w-4" /> Explore Website
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6 pt-6 border-t border-white/10">
          <div>
            <h3 className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF] mb-2">
              Description
            </h3>
            <p className="text-sm text-[#F3F4F6] whitespace-pre-line">{project.description}</p>
          </div>
          <div>
            <h3 className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF] mb-2">
              Expected Functionality
            </h3>
            <p className="text-sm text-[#F3F4F6] whitespace-pre-line">
              {project.expectedFunctionality}
            </p>
          </div>
        </div>

        {project.testingInstructions && (
          <div className="mt-4 pt-4 border-t border-white/10">
            <h3 className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF] mb-1">
              Testing Instructions
            </h3>
            <p className="text-sm text-[#9CA3AF] whitespace-pre-line">{project.testingInstructions}</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {workflowCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.step}
              to={card.to}
              className="rounded-xl border border-white/10 bg-[#131722] p-5 hover:border-[#8B7CFF]/40 transition-colors flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[#8B7CFF]">
                    {card.step}
                  </span>
                  <Icon className="h-4 w-4 text-[#8B7CFF]" />
                </div>
                <h2 className="text-base font-semibold text-[#F3F4F6] mt-2">{card.title}</h2>
                <p className="text-xs text-[#9CA3AF] mt-1.5 leading-relaxed">{card.description}</p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-white/10 text-xs">
                <span className="text-[#9CA3AF]">{card.badge}</span>
                <span className="inline-flex items-center gap-1 text-[#8B7CFF] font-medium">
                  Open <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      {project.testRuns && project.testRuns.length > 0 && (
        <div className="rounded-xl border border-white/10 bg-[#131722] p-5">
          <h2 className="text-sm font-semibold text-[#F3F4F6] mb-3">Latest Test Runs</h2>
          <div className="space-y-2">
            {project.testRuns.map((run) => (
              <Link
                key={run.id}
                to={`/results/${run.id}`}
                className="flex items-center justify-between rounded-lg border border-white/10 bg-[#1B2230]/60 px-4 py-3 hover:border-[#8B7CFF]/40"
              >
                <div className="flex items-center gap-3">
                  <StatusBadge value={run.status} />
                  <span className="text-xs font-mono text-[#9CA3AF]">{run.id}</span>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <span className="text-[#22C55E]">{run.passedTests} passed</span>
                  <span className="text-[#EF4444]">{run.failedTests} failed</span>
                  <span className="text-[#F59E0B]">{run.blockedTests} blocked</span>
                  <span className="text-[#9CA3AF]">
                    {new Date(run.startedAt).toLocaleString()}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
