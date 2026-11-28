import React from 'react';
import {
  Download,
  History,
  Home,
  Info,
  ListVideo,
  Settings,
} from 'lucide-react';
import type { DependencyStatus, NavPage } from '../types/ipc';

interface SidebarProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  activeDownloadsCount: number;
  queuedCount: number;
  appVersion: string;
  deps: DependencyStatus | null;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onNavigate,
  activeDownloadsCount,
  queuedCount,
  appVersion,
  deps,
}) => {
  const navItems: Array<{
    id: NavPage;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'downloads', label: 'Downloads', icon: Download, badge: activeDownloadsCount },
    { id: 'queue', label: 'Download Queue', icon: ListVideo, badge: queuedCount },
    { id: 'history', label: 'History', icon: History },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'about', label: 'About', icon: Info },
  ];

  const engineHealthy = Boolean(deps?.ytDlp.installed && deps?.ffmpeg.installed);

  return (
    <aside className="w-60 shrink-0 bg-bg-secondary border-r border-border-subtle flex flex-col justify-between p-3">
      <div>
        {/* Brand block */}
        <div className="flex items-center gap-3 px-3 py-3 mb-3 rounded-xl bg-bg-card/60 border border-border-subtle">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-accent-secondary to-accent-primary flex items-center justify-center shadow-glow shrink-0">
            <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.3">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v11m0 0l-4-4m4 4l4-4M5 19h14" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-text-primary leading-tight truncate">LinkFlow</div>
            <div className="text-[11px] text-text-secondary leading-tight">Media Downloader</div>
          </div>
        </div>

        {/* Navigation links */}
        <nav className="space-y-1" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-accent-primary/15 text-accent-secondary border border-accent-primary/30 shadow-sm'
                    : 'text-text-secondary hover:text-text-primary hover:bg-bg-card/70 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-accent-secondary' : ''}`} />
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`px-2 py-0.5 text-[11px] font-semibold rounded-full ${
                      isActive
                        ? 'bg-accent-primary text-white'
                        : 'bg-bg-elevated text-text-primary'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer status & version */}
      <div className="px-3 py-2.5 rounded-xl bg-bg-card/50 border border-border-subtle space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-text-secondary">Engine</span>
          <span className="flex items-center gap-1.5 font-medium text-text-primary">
            <span
              className={`w-2 h-2 rounded-full ${
                deps === null
                  ? 'bg-amber-400'
                  : engineHealthy
                    ? 'bg-emerald-400'
                    : 'bg-rose-400'
              }`}
            />
            {deps === null ? 'Checking...' : engineHealthy ? 'Ready' : 'Attention'}
          </span>
        </div>
        <div className="flex items-center justify-between text-[11px] text-text-secondary">
          <span>LinkFlow Downloader</span>
          <span className="font-mono">v{appVersion}</span>
        </div>
      </div>
    </aside>
  );
};
