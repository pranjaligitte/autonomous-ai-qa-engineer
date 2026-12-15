import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Bug, Camera, Globe, Terminal } from 'lucide-react';
import { api } from '../api/client';
import type { BugReport, BugSeverity } from '../types/qa';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';
import { ScreenshotModal } from '../components/ScreenshotModal';

export const BugReportsPage: React.FC = () => {
  const { bugId } = useParams<{ bugId: string }>();
  const navigate = useNavigate();

  const [bugs, setBugs] = useState<BugReport[]>([]);
  const [selectedBug, setSelectedBug] = useState<BugReport | null>(null);
  const [severityFilter, setSeverityFilter] = useState<'ALL' | BugSeverity>('ALL');
  const [modalImage, setModalImage] = useState<{ url: string; title: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api
      .listBugReports()
      .then((res) => {
        setBugs(res.bugReports);
        if (bugId) {
          const match = res.bugReports.find((b) => b.id === bugId) ?? null;
          setSelectedBug(match);
        } else if (res.bugReports.length > 0) {
          setSelectedBug(res.bugReports[0]);
        }
      })
      .catch((err) => setError(err.message || 'Failed to load bug reports'))
      .finally(() => setLoading(false));
  }, [bugId]);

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

  const filtered =
    severityFilter === 'ALL' ? bugs : bugs.filter((b) => b.severity === severityFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F3F4F6]">
            Evidence-Backed Bug Reports
          </h1>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Structured defect reports generated exclusively from verified Playwright failure evidence.
          </p>
        </div>

        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value as 'ALL' | BugSeverity)}
          className="rounded-lg border border-white/10 bg-[#131722] px-3 py-2 text-sm text-[#F3F4F6] self-start"
        >
          <option value="ALL">All Severities ({bugs.length})</option>
          <option value="CRITICAL">CRITICAL</option>
          <option value="HIGH">HIGH</option>
          <option value="MEDIUM">MEDIUM</option>
          <option value="LOW">LOW</option>
        </select>
      </div>

      {bugs.length === 0 ? (
        <EmptyState
          icon={Bug}
          title="No bug reports recorded"
          description="Failed Playwright tests with verifiable failure evidence automatically create bug reports here."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-2.5">
            {filtered.map((bug) => {
              const active = selectedBug?.id === bug.id;
              return (
                <button
                  key={bug.id}
                  type="button"
                  onClick={() => {
                    setSelectedBug(bug);
                    navigate(`/bug-reports/${bug.id}`);
                  }}
                  className={`w-full text-left rounded-xl border p-4 transition-colors ${
                    active
                      ? 'bg-[#8B7CFF]/15 border-[#8B7CFF]/40'
                      : 'bg-[#131722] border-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-mono text-[#8B7CFF]">{bug.bugKey}</span>
                    <StatusBadge value={bug.severity} />
                  </div>
                  <p className="text-sm font-semibold text-[#F3F4F6] line-clamp-2">{bug.title}</p>
                  <p className="text-xs text-[#9CA3AF] mt-1 truncate">
                    {bug.testResult?.testRun?.project?.name ?? 'Project'} · {bug.affectedPage}
                  </p>
                </button>
              );
            })}
          </div>

          {selectedBug && (
            <div className="lg:col-span-8 rounded-xl border border-white/10 bg-[#131722] p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-4 border-b border-white/10">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="font-mono text-xs text-[#8B7CFF]">{selectedBug.bugKey}</span>
                    <StatusBadge value={selectedBug.severity} />
                    <span className="rounded-md bg-[#1B2230] border border-white/10 px-2 py-0.5 text-[11px] text-[#9CA3AF]">
                      {selectedBug.aiGenerated ? 'Gemini Evidence Summary' : 'Deterministic Evidence'}
                    </span>
                  </div>
                  <h2 className="text-lg font-semibold text-[#F3F4F6]">{selectedBug.title}</h2>
                  <p className="text-xs text-[#9CA3AF] mt-1">
                    Affected page: <span className="font-mono text-[#F3F4F6]">{selectedBug.affectedPage}</span> · Executed{' '}
                    {new Date(selectedBug.createdAt).toLocaleString()}
                  </p>
                </div>

                {selectedBug.testResult?.testRunId && (
                  <Link
                    to={`/results/${selectedBug.testResult.testRunId}`}
                    className="rounded-lg border border-white/10 bg-[#1B2230] px-3 py-1.5 text-xs font-medium text-[#8B7CFF] hover:border-[#8B7CFF]/40 shrink-0"
                  >
                    View Test Run
                  </Link>
                )}
              </div>

              <div>
                <h3 className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF] mb-1.5">
                  Description
                </h3>
                <p className="text-sm text-[#F3F4F6] leading-relaxed">{selectedBug.description}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-lg border border-[#22C55E]/25 bg-[#22C55E]/5 p-4">
                  <p className="text-xs font-semibold text-[#22C55E] mb-1">Expected Behaviour</p>
                  <p className="text-xs text-[#F3F4F6]">{selectedBug.expectedBehaviour}</p>
                </div>
                <div className="rounded-lg border border-[#EF4444]/25 bg-[#EF4444]/5 p-4">
                  <p className="text-xs font-semibold text-[#EF4444] mb-1">Actual Behaviour</p>
                  <p className="text-xs text-[#F3F4F6]">{selectedBug.actualBehaviour}</p>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF] mb-2">
                  Steps to Reproduce
                </h3>
                <div className="rounded-lg border border-white/10 bg-[#0B0D12] p-4 space-y-1.5">
                  {(selectedBug.reproductionSteps ?? []).map((step, idx) => (
                    <p key={idx} className="text-xs font-mono text-[#F3F4F6]">
                      {step}
                    </p>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-lg border border-white/10 bg-[#0B0D12] p-4">
                  <p className="text-xs font-semibold text-[#F3F4F6] flex items-center gap-1.5 mb-2">
                    <Terminal className="h-3.5 w-3.5 text-[#F59E0B]" /> Console Errors
                  </p>
                  {(selectedBug.testResult?.consoleErrors ?? []).length === 0 ? (
                    <p className="text-xs text-[#9CA3AF]">None</p>
                  ) : (
                    <ul className="space-y-1 text-xs font-mono text-[#EF4444]">
                      {(selectedBug.testResult?.consoleErrors ?? []).map((e, i) => (
                        <li key={i} className="break-all">
                          {e}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-lg border border-white/10 bg-[#0B0D12] p-4">
                  <p className="text-xs font-semibold text-[#F3F4F6] flex items-center gap-1.5 mb-2">
                    <Globe className="h-3.5 w-3.5 text-[#EF4444]" /> Network Errors
                  </p>
                  {(selectedBug.testResult?.networkErrors ?? []).length === 0 ? (
                    <p className="text-xs text-[#9CA3AF]">None</p>
                  ) : (
                    <ul className="space-y-1 text-xs font-mono text-[#EF4444]">
                      {(selectedBug.testResult?.networkErrors ?? []).map((n, i) => (
                        <li key={i} className="break-all">
                          {n.method} {n.url} ({n.status ?? n.failureText})
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {selectedBug.screenshotUrl && (
                <div>
                  <h3 className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF] flex items-center gap-1.5 mb-2">
                    <Camera className="h-3.5 w-3.5 text-[#8B7CFF]" /> Failure Screenshot (Click to enlarge)
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setModalImage({
                        url: selectedBug.screenshotUrl!,
                        title: `${selectedBug.bugKey} — ${selectedBug.title}`,
                      })
                    }
                    className="block rounded-lg overflow-hidden border border-white/15 hover:border-[#8B7CFF] max-w-lg"
                  >
                    <img
                      src={selectedBug.screenshotUrl}
                      alt={`${selectedBug.bugKey} screenshot`}
                      className="w-full h-auto"
                    />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <ScreenshotModal
        imageUrl={modalImage?.url ?? null}
        title={modalImage?.title}
        onClose={() => setModalImage(null)}
      />
    </div>
  );
};
