import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Compass,
  ExternalLink,
  FileText,
  FormInput,
  Link2,
  MousePointerClick,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import type { DiscoveredPage, ExplorationRun, Project } from '../types/qa';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/StatusBadge';

export const ExplorationPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [exploration, setExploration] = useState<ExplorationRun | null>(null);
  const [selectedPageIdx, setSelectedPageIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [exploring, setExploring] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([api.getProject(id), api.getExploration(id)])
      .then(([proj, expRes]) => {
        setProject(proj);
        setExploration(expRes.exploration);
      })
      .catch((err) => setError(err.message || 'Failed to load exploration data'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleExplore = async () => {
    if (!id) return;
    setExploring(true);
    setError(null);
    try {
      const res = await api.exploreProject(id);
      setExploration(res.exploration);
      setSelectedPageIdx(0);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Exploration failed.');
    } finally {
      setExploring(false);
    }
  };

  if (loading) {
    return <div className="h-64 rounded-xl bg-[#131722] border border-white/10 animate-pulse" />;
  }

  const pages: DiscoveredPage[] = Array.isArray(exploration?.pages) ? exploration.pages : [];
  const activePage = pages[selectedPageIdx] ?? pages[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs text-[#9CA3AF]">
            <Link to={`/projects/${id}`} className="hover:text-[#8B7CFF]">
              {project?.name ?? 'Project'}
            </Link>{' '}
            / Website Exploration
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F3F4F6] mt-1">
            Playwright Website Exploration
          </h1>
          {project && (
            <p className="text-xs font-mono text-[#8B7CFF] mt-1">{project.websiteUrl}</p>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={exploring}
            onClick={handleExplore}
            className="inline-flex items-center gap-2 rounded-lg bg-[#8B7CFF] hover:bg-[#7A6AF5] disabled:opacity-50 px-4 py-2.5 text-sm font-medium text-white transition-colors"
          >
            <RefreshCw className={`h-4 w-4 ${exploring ? 'animate-spin' : ''}`} />
            {exploring ? 'Exploring with Chromium...' : exploration ? 'Re-run Exploration' : 'Start Exploration'}
          </button>
          {exploration && (
            <Link
              to={`/projects/${id}/test-cases`}
              className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#1B2230] hover:border-[#8B7CFF]/40 px-4 py-2.5 text-sm font-medium text-[#F3F4F6]"
            >
              <Sparkles className="h-4 w-4 text-[#8B7CFF]" /> Generate AI Tests
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-4 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {!exploration ? (
        <EmptyState
          icon={Compass}
          title="Website not explored yet"
          description="Launch headless Chromium to inspect headings, buttons, links, form fields, and Playwright locator strategies."
          action={
            <button
              type="button"
              disabled={exploring}
              onClick={handleExplore}
              className="rounded-lg bg-[#8B7CFF] hover:bg-[#7A6AF5] px-4 py-2 text-sm font-medium text-white"
            >
              {exploring ? 'Exploring...' : 'Explore Website Now'}
            </button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: 'Status', value: <StatusBadge value={exploration.status} /> },
              { label: 'Pages Visited', value: exploration.summary.pagesVisited },
              { label: 'Buttons Found', value: exploration.summary.totalButtons },
              { label: 'Links Found', value: exploration.summary.totalLinks },
              { label: 'Form Inputs', value: exploration.summary.totalInputs },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-white/10 bg-[#131722] p-4"
              >
                <p className="text-[11px] uppercase tracking-wider text-[#9CA3AF]">
                  {stat.label}
                </p>
                <div className="text-lg font-semibold text-[#F3F4F6] mt-1">{stat.value}</div>
              </div>
            ))}
          </div>

          {pages.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 rounded-xl border border-white/10 bg-[#131722] p-4 space-y-2 h-fit">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#9CA3AF] px-2 pb-1">
                  Discovered Same-Origin Pages ({pages.length})
                </h2>
                {pages.map((p, idx) => (
                  <button
                    key={p.url}
                    type="button"
                    onClick={() => setSelectedPageIdx(idx)}
                    className={`w-full text-left rounded-lg p-3 border transition-colors ${
                      idx === selectedPageIdx
                        ? 'bg-[#8B7CFF]/15 border-[#8B7CFF]/40 text-[#F3F4F6]'
                        : 'bg-[#1B2230]/50 border-white/5 text-[#9CA3AF] hover:text-[#F3F4F6]'
                    }`}
                  >
                    <p className="text-sm font-medium truncate">{p.title || p.path}</p>
                    <p className="text-xs font-mono text-[#8B7CFF] truncate mt-0.5">{p.path}</p>
                    <p className="text-[11px] text-[#9CA3AF] mt-1">
                      {p.buttons.length} buttons · {p.inputs.length} inputs · {p.links.length} links
                    </p>
                  </button>
                ))}
              </div>

              {activePage && (
                <div className="lg:col-span-8 space-y-5">
                  <div className="rounded-xl border border-white/10 bg-[#131722] p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold text-[#F3F4F6]">
                          {activePage.title || 'Untitled Page'}
                        </h3>
                        <a
                          href={activePage.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-mono text-[#8B7CFF] inline-flex items-center gap-1 mt-1 hover:underline"
                        >
                          {activePage.url} <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                      {activePage.statusCode && (
                        <span className="rounded-md bg-[#1B2230] border border-white/10 px-2.5 py-1 text-xs font-mono text-[#22C55E]">
                          HTTP {activePage.statusCode}
                        </span>
                      )}
                    </div>

                    {activePage.headings.length > 0 && (
                      <div className="mt-4 pt-4 border-t border-white/10">
                        <p className="text-xs font-medium text-[#9CA3AF] flex items-center gap-1.5 mb-2">
                          <FileText className="h-3.5 w-3.5" /> Visible Headings
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {activePage.headings.map((h, i) => (
                            <span
                              key={i}
                              className="rounded-md bg-[#1B2230] border border-white/10 px-2.5 py-1 text-xs text-[#F3F4F6]"
                            >
                              {h}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#131722] p-5">
                    <h4 className="text-sm font-semibold text-[#F3F4F6] flex items-center gap-2 mb-3">
                      <FormInput className="h-4 w-4 text-[#8B7CFF]" /> Form Fields ({activePage.inputs.length})
                    </h4>
                    {activePage.inputs.length === 0 ? (
                      <p className="text-xs text-[#9CA3AF]">No visible form inputs discovered on this page.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-white/10 text-[#9CA3AF]">
                              <th className="pb-2">Type</th>
                              <th className="pb-2">Label / Placeholder</th>
                              <th className="pb-2">Locator Strategy</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5">
                            {activePage.inputs.map((inp, i) => (
                              <tr key={i}>
                                <td className="py-2 pr-3 font-mono text-[#8B7CFF]">{inp.inputType}</td>
                                <td className="py-2 pr-3 text-[#F3F4F6]">
                                  {inp.label || inp.placeholder || inp.name || 'Unnamed'}
                                </td>
                                <td className="py-2 font-mono text-[#9CA3AF]">
                                  {inp.locatorStrategy}("{inp.locatorValue}")
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#131722] p-5">
                    <h4 className="text-sm font-semibold text-[#F3F4F6] flex items-center gap-2 mb-3">
                      <MousePointerClick className="h-4 w-4 text-[#8B7CFF]" /> Buttons ({activePage.buttons.length})
                    </h4>
                    {activePage.buttons.length === 0 ? (
                      <p className="text-xs text-[#9CA3AF]">No visible buttons discovered.</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {activePage.buttons.map((btn, i) => (
                          <div
                            key={i}
                            className="rounded-lg border border-white/10 bg-[#1B2230]/60 p-3 text-xs"
                          >
                            <p className="font-medium text-[#F3F4F6]">{btn.name}</p>
                            <p className="font-mono text-[#9CA3AF] mt-1 truncate">
                              {btn.locatorStrategy}("{btn.locatorValue}")
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#131722] p-5">
                    <h4 className="text-sm font-semibold text-[#F3F4F6] flex items-center gap-2 mb-3">
                      <Link2 className="h-4 w-4 text-[#8B7CFF]" /> Links ({activePage.links.length})
                    </h4>
                    {activePage.links.length === 0 ? (
                      <p className="text-xs text-[#9CA3AF]">No visible links discovered.</p>
                    ) : (
                      <div className="space-y-1.5 max-h-60 overflow-y-auto">
                        {activePage.links.map((lnk, i) => (
                          <div
                            key={i}
                            className="flex items-center justify-between gap-4 rounded-lg border border-white/5 bg-[#1B2230]/40 px-3 py-2 text-xs"
                          >
                            <span className="text-[#F3F4F6] truncate">{lnk.text || lnk.name}</span>
                            <span className="font-mono text-[#9CA3AF] truncate">{lnk.href}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
