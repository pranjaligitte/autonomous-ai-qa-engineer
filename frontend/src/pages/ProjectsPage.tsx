import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, FolderKanban, Plus, Trash2, ArrowRight } from 'lucide-react';
import { api } from '../api/client';
import type { Project } from '../types/qa';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/StatusBadge';

export const ProjectsPage: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadProjects = () => {
    setLoading(true);
    api
      .listProjects()
      .then((res) => setProjects(res.projects))
      .catch((err) => setError(err.message || 'Failed to load projects'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadProjects();
  }, []);

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Delete project "${name}" and all its explorations, test cases, runs, and bug reports?`)) {
      return;
    }
    setDeletingId(id);
    try {
      await api.deleteProject(id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete project');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F3F4F6]">Projects</h1>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Authorised target websites configured for exploration and automated QA testing.
          </p>
        </div>
        <Link
          to="/projects/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#8B7CFF] hover:bg-[#7A6AF5] px-4 py-2.5 text-sm font-medium text-white transition-colors"
        >
          <Plus className="h-4 w-4" /> Create Project
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-4 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-44 rounded-xl bg-[#131722] border border-white/10 animate-pulse" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No testing projects yet"
          description="Create your first QA project by entering an authorised website URL and expected user workflows."
          action={
            <Link
              to="/projects/new"
              className="rounded-lg bg-[#8B7CFF] hover:bg-[#7A6AF5] px-4 py-2 text-sm font-medium text-white"
            >
              Create Testing Project
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((project) => {
            const latestRun = project.testRuns?.[0];
            return (
              <div
                key={project.id}
                className="rounded-xl border border-white/10 bg-[#131722] p-5 flex flex-col justify-between gap-4 hover:border-white/20 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        to={`/projects/${project.id}`}
                        className="text-base font-semibold text-[#F3F4F6] hover:text-[#8B7CFF] transition-colors"
                      >
                        {project.name}
                      </Link>
                      <a
                        href={project.websiteUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 flex items-center gap-1.5 text-xs font-mono text-[#8B7CFF] hover:underline truncate"
                      >
                        {project.websiteUrl}
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    </div>
                    <button
                      type="button"
                      disabled={deletingId === project.id}
                      onClick={() => handleDelete(project.id, project.name)}
                      className="p-2 rounded-lg text-[#9CA3AF] hover:text-[#EF4444] hover:bg-[#EF4444]/10 transition-colors disabled:opacity-50"
                      title="Delete project"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <p className="text-sm text-[#9CA3AF] mt-3 line-clamp-2">{project.description}</p>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 text-xs text-[#9CA3AF]">
                    <span>{project._count?.testCases ?? 0} test cases</span>
                    <span>•</span>
                    <span>{project._count?.testRuns ?? 0} runs</span>
                    {latestRun && <StatusBadge value={latestRun.status} />}
                  </div>

                  <Link
                    to={`/projects/${project.id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#8B7CFF] hover:underline"
                  >
                    Open <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
