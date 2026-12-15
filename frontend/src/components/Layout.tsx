import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Activity,
  Bug,
  ClipboardCheck,
  Compass,
  FolderKanban,
  History,
  LayoutDashboard,
  Play,
  PlusSquare,
  Settings,
  ShieldCheck,
  Sparkles,
  Menu,
  X,
} from 'lucide-react';
import { api } from '../api/client';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/projects', label: 'Projects', icon: FolderKanban, end: true },
  { to: '/projects/new', label: 'Create Project', icon: PlusSquare },
  { to: '/exploration', label: 'Website Exploration', icon: Compass },
  { to: '/test-cases', label: 'Generated Test Cases', icon: Sparkles },
  { to: '/execution', label: 'Test Execution', icon: Play },
  { to: '/results', label: 'Test Results', icon: ClipboardCheck },
  { to: '/bug-reports', label: 'Bug Reports', icon: Bug },
  { to: '/history', label: 'Test History', icon: History },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const Layout: React.FC = () => {
  const [health, setHealth] = useState<{
    database: string;
    geminiConfigured: boolean;
  } | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    api
      .getHealth()
      .then((res) => setHealth({ database: res.database, geminiConfigured: res.geminiConfigured }))
      .catch(() => setHealth({ database: 'disconnected', geminiConfigured: false }));
  }, []);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#131722] border-r border-white/10">
      <div>
        <div className="flex items-center gap-3 px-5 py-5 border-b border-white/10">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#8B7CFF]/15 border border-[#8B7CFF]/30 text-[#8B7CFF]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-tight text-[#F3F4F6] truncate">
              Autonomous AI QA
            </p>
            <p className="text-[11px] text-[#9CA3AF]">Playwright + Gemini Engine</p>
          </div>
        </div>

        <nav className="px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#8B7CFF]/15 text-[#F3F4F6] border border-[#8B7CFF]/30'
                      : 'text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#1B2230]/80 border border-transparent'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0 text-[#8B7CFF]" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-white/10 space-y-2 text-xs">
        <div className="flex items-center justify-between text-[#9CA3AF]">
          <span className="flex items-center gap-1.5">
            <Activity className="h-3.5 w-3.5" /> PostgreSQL
          </span>
          <span
            className={
              health?.database === 'connected' ? 'text-[#22C55E] font-medium' : 'text-[#EF4444]'
            }
          >
            {health ? health.database : 'checking...'}
          </span>
        </div>
        <div className="flex items-center justify-between text-[#9CA3AF]">
          <span>Gemini API</span>
          <span
            className={
              health?.geminiConfigured ? 'text-[#22C55E] font-medium' : 'text-[#F59E0B]'
            }
          >
            {health ? (health.geminiConfigured ? 'configured' : 'key needed') : '...'}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0B0D12] text-[#F3F4F6] flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full relative z-10">{sidebarContent}</div>
          <div
            className="flex-1 bg-black/70"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden flex items-center justify-between px-4 py-3 bg-[#131722] border-b border-white/10">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#8B7CFF]" />
            <span className="font-semibold text-sm">Autonomous AI QA</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="p-2 rounded-lg text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#1B2230]"
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
