import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, Sparkles } from 'lucide-react';
import { api, ApiError } from '../api/client';

export const CreateProjectPage: React.FC = () => {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [description, setDescription] = useState('');
  const [expectedFunctionality, setExpectedFunctionality] = useState('');
  const [testingInstructions, setTestingInstructions] = useState('');
  const [ownershipConfirmed, setOwnershipConfirmed] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fillDemoPreset = () => {
    setName('Demo App QA Verification');
    setWebsiteUrl('http://localhost:4100');
    setDescription('Local verification demo web application with login, registration, dashboard, and profile validation.');
    setExpectedFunctionality(
      '- Users can register a new account.\n- Users can log in and view the attendance dashboard.\n- Form validation rejects invalid/empty submissions.\n- Export report button downloads or shows report status.'
    );
    setTestingInstructions('Focus on authentication, form validation, navigation links, and interactive dashboard controls.');
    setOwnershipConfirmed(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!ownershipConfirmed) {
      setError('You must confirm ownership or explicit authorisation to test this website.');
      return;
    }

    setSubmitting(true);
    try {
      const project = await api.createProject({
        name,
        websiteUrl,
        description,
        expectedFunctionality,
        testingInstructions,
        ownershipConfirmed,
      });
      navigate(`/projects/${project.id}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Failed to create project.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F3F4F6]">
            Create Testing Project
          </h1>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Define the target website and expected functionality before Playwright exploration.
          </p>
        </div>
        <button
          type="button"
          onClick={fillDemoPreset}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#1B2230] px-3 py-2 text-xs font-medium text-[#F3F4F6] hover:border-[#8B7CFF]/40"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#8B7CFF]" /> Load Local Demo Preset
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-white/10 bg-[#131722] p-6 space-y-5"
      >
        {error && (
          <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 p-3.5 text-sm text-[#EF4444]">
            {error}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-[#F3F4F6] mb-1.5">
            Project Name <span className="text-[#EF4444]">*</span>
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Student Attendance Portal"
            className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3.5 py-2.5 text-sm text-[#F3F4F6] placeholder-[#9CA3AF]/60 focus:border-[#8B7CFF] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-[#F3F4F6] mb-1.5">
            Website URL <span className="text-[#EF4444]">*</span>
          </label>
          <input
            type="url"
            required
            value={websiteUrl}
            onChange={(e) => setWebsiteUrl(e.target.value)}
            placeholder="https://example.com"
            className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3.5 py-2.5 text-sm font-mono text-[#F3F4F6] placeholder-[#9CA3AF]/60 focus:border-[#8B7CFF] focus:outline-none"
          />
          <p className="text-xs text-[#9CA3AF] mt-1.5">
            Private IPs, cloud metadata hosts, and unapproved local networks are automatically blocked.
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-[#F3F4F6] mb-1.5">
            Website Description <span className="text-[#EF4444]">*</span>
          </label>
          <textarea
            required
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what the website is and who uses it..."
            className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3.5 py-2.5 text-sm text-[#F3F4F6] placeholder-[#9CA3AF]/60 focus:border-[#8B7CFF] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-[#F3F4F6] mb-1.5">
            Expected Functionality <span className="text-[#EF4444]">*</span>
          </label>
          <textarea
            required
            rows={4}
            value={expectedFunctionality}
            onChange={(e) => setExpectedFunctionality(e.target.value)}
            placeholder="- Users can log in.&#10;- Users can view attendance records.&#10;- Validation messages appear for missing fields."
            className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3.5 py-2.5 text-sm text-[#F3F4F6] placeholder-[#9CA3AF]/60 focus:border-[#8B7CFF] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-[#F3F4F6] mb-1.5">
            Optional Testing Instructions
          </label>
          <textarea
            rows={2}
            value={testingInstructions}
            onChange={(e) => setTestingInstructions(e.target.value)}
            placeholder="Any specific edge cases, negative tests, or pages to prioritize..."
            className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3.5 py-2.5 text-sm text-[#F3F4F6] placeholder-[#9CA3AF]/60 focus:border-[#8B7CFF] focus:outline-none"
          />
        </div>

        <div className="rounded-lg border border-[#F59E0B]/25 bg-[#F59E0B]/5 p-4">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={ownershipConfirmed}
              onChange={(e) => setOwnershipConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#0B0D12] text-[#8B7CFF] focus:ring-[#8B7CFF]"
            />
            <span className="text-xs text-[#F3F4F6] leading-relaxed">
              <span className="font-semibold flex items-center gap-1.5 text-[#F59E0B] mb-0.5">
                <ShieldAlert className="h-3.5 w-3.5" /> Authorisation Confirmation
              </span>
              I confirm that I own this website or have explicit written authorisation to run automated QA tests against it.
            </span>
          </label>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/projects')}
            className="rounded-lg border border-white/10 bg-[#1B2230] px-4 py-2.5 text-sm font-medium text-[#9CA3AF] hover:text-[#F3F4F6]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[#8B7CFF] hover:bg-[#7A6AF5] disabled:opacity-50 px-5 py-2.5 text-sm font-medium text-white transition-colors"
          >
            {submitting ? 'Validating & Creating...' : 'Create Project'}
          </button>
        </div>
      </form>
    </div>
  );
};
