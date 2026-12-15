import React, { useEffect, useState } from 'react';
import { KeyRound, Shield, Cpu, HardDrive } from 'lucide-react';
import { api } from '../api/client';
import type { SettingsResponse } from '../types/qa';

export const SettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<SettingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getSettings()
      .then(setSettings)
      .catch((err) => setError(err.message || 'Failed to load settings'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="h-64 rounded-xl bg-[#131722] border border-white/10 animate-pulse" />;
  }

  if (error || !settings) {
    return (
      <div className="rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-6 text-sm text-[#EF4444]">
        {error ?? 'Failed to load runtime settings.'}
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#F3F4F6]">
          Platform Settings & Security Controls
        </h1>
        <p className="text-sm text-[#9CA3AF] mt-1">
          Environment-driven configuration for Gemini AI, Playwright limits, and SSRF guardrails.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-white/10 bg-[#131722] p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F3F4F6]">
            <KeyRound className="h-4 w-4 text-[#8B7CFF]" /> Gemini AI Integration
          </div>
          <div className="text-xs space-y-2 text-[#9CA3AF]">
            <div className="flex justify-between">
              <span>API Key Status</span>
              <span
                className={
                  settings.geminiConfigured ? 'text-[#22C55E] font-medium' : 'text-[#F59E0B] font-medium'
                }
              >
                {settings.geminiConfigured ? 'Configured in backend/.env' : 'Not configured'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Configured Model</span>
              <span className="font-mono text-[#F3F4F6]">{settings.geminiModel}</span>
            </div>
          </div>
          {!settings.geminiConfigured && (
            <div className="rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-3 text-xs text-[#F59E0B]">
              Set <code className="font-mono">GEMINI_API_KEY</code> in{' '}
              <code className="font-mono">backend/.env</code> and restart the backend server to enable AI test case generation and Gemini bug report summaries.
            </div>
          )}
        </div>

        <div className="rounded-xl border border-white/10 bg-[#131722] p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F3F4F6]">
            <Cpu className="h-4 w-4 text-[#8B7CFF]" /> Playwright Execution Limits
          </div>
          <div className="text-xs space-y-2 text-[#9CA3AF]">
            <div className="flex justify-between">
              <span>Headless Mode</span>
              <span className="font-mono text-[#F3F4F6]">{String(settings.playwrightHeadless)}</span>
            </div>
            <div className="flex justify-between">
              <span>Max Pages Explored</span>
              <span className="font-mono text-[#F3F4F6]">{settings.explorationMaxPages}</span>
            </div>
            <div className="flex justify-between">
              <span>Exploration Timeout</span>
              <span className="font-mono text-[#F3F4F6]">{settings.explorationTimeoutMs} ms</span>
            </div>
            <div className="flex justify-between">
              <span>Action Timeout</span>
              <span className="font-mono text-[#F3F4F6]">{settings.actionTimeoutMs} ms</span>
            </div>
            <div className="flex justify-between">
              <span>Max Actions / Test</span>
              <span className="font-mono text-[#F3F4F6]">{settings.maxActionsPerTest}</span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#131722] p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F3F4F6]">
            <Shield className="h-4 w-4 text-[#8B7CFF]" /> SSRF & Network Security
          </div>
          <div className="text-xs space-y-2 text-[#9CA3AF]">
            <div className="flex justify-between">
              <span>Private IPs & Metadata</span>
              <span className="text-[#22C55E] font-medium">Blocked</span>
            </div>
            <div className="flex justify-between">
              <span>Local Demo Allowlist</span>
              <span className="font-mono text-[#F3F4F6]">
                {settings.allowLocalDemoTesting ? 'Enabled' : 'Disabled'}
              </span>
            </div>
            <div>
              <span className="block mb-1">Allowlisted Local Origins</span>
              <div className="font-mono text-[#F3F4F6] bg-[#0B0D12] rounded p-2 border border-white/10">
                {settings.allowedLocalOrigins.length > 0
                  ? settings.allowedLocalOrigins.join(', ')
                  : 'None'}
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#131722] p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F3F4F6]">
            <HardDrive className="h-4 w-4 text-[#8B7CFF]" /> Artifact Storage
          </div>
          <div className="text-xs space-y-2 text-[#9CA3AF]">
            <div className="flex justify-between">
              <span>Storage Provider</span>
              <span className="font-mono text-[#F3F4F6]">{settings.artifactStorageMode}</span>
            </div>
            <p className="leading-relaxed">
              Failure screenshots are stored via the modular <code className="font-mono">ArtifactStorageProvider</code> interface and served statically under <code className="font-mono">/artifacts/</code>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
