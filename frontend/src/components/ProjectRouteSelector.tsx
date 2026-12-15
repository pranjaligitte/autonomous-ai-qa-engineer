import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { Project } from '../types/qa';
import { EmptyState } from '../components/EmptyState';
import { FolderKanban } from 'lucide-react';

interface ProjectSelectorProps {
  title: string;
  description: string;
  targetSegment: 'exploration' | 'test-cases' | 'execute' | 'history';
}

export const ProjectRouteSelector: React.FC<ProjectSelectorProps> = ({
  title,
  description,
  targetSegment,
}) => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api
      .listProjects()
      .then((res) => {
        setProjects(res.projects);
        if (res.projects.length === 1) {
          navigate(`/projects/${res.projects[0].id}/${targetSegment}`, { replace: true });
        }
      })
      .finally(() => setLoading(false));
  }, [navigate, targetSegment]);

  if (loading) {
    return <div className="h-40 rounded-xl bg-[#131722] border border-white/10 animate-pulse" />;
  }

  if (projects.length === 0) {
    return (
      <EmptyState
        icon={FolderKanban}
        title="No projects available"
        description="Create a testing project first before continuing."
        action={
          <button
            type="button"
            onClick={() => navigate('/projects/new')}
            className="rounded-lg bg-[#8B7CFF] px-4 py-2 text-sm font-medium text-white"
          >
            Create Project
          </button>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-[#F3F4F6]">{title}</h1>
        <p className="text-sm text-[#9CA3AF] mt-1">{description}</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {projects.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => navigate(`/projects/${p.id}/${targetSegment}`)}
            className="text-left rounded-xl border border-white/10 bg-[#131722] p-5 hover:border-[#8B7CFF]/50 transition-colors"
          >
            <p className="font-semibold text-[#F3F4F6]">{p.name}</p>
            <p className="text-xs font-mono text-[#8B7CFF] mt-1">{p.websiteUrl}</p>
          </button>
        ))}
      </div>
    </div>
  );
};
