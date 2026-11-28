import React from 'react';
import { Activity } from 'lucide-react';

interface TitleBarProps {
  activeDownloadsCount: number;
}

export const TitleBar: React.FC<TitleBarProps> = ({ activeDownloadsCount }) => {
  return (
    <header className="titlebar-drag h-10 shrink-0 flex items-center justify-between px-4 bg-bg-primary border-b border-border-subtle pr-[145px]">
      <div className="flex items-center gap-2.5">
        <div className="w-5 h-5 rounded-md bg-gradient-to-br from-accent-secondary to-accent-primary flex items-center justify-center shadow-sm">
          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" strokeWidth="2.4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v11m0 0l-4-4m4 4l4-4M5 19h14" />
          </svg>
        </div>
        <span className="text-xs font-semibold tracking-wide text-text-primary">LinkFlow Downloader</span>
      </div>

      {activeDownloadsCount > 0 && (
        <div className="titlebar-no-drag flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-accent-primary/15 border border-accent-primary/30 text-[11px] font-medium text-accent-secondary">
          <Activity className="w-3 h-3 animate-pulse" />
          <span>
            {activeDownloadsCount} active {activeDownloadsCount === 1 ? 'download' : 'downloads'}
          </span>
        </div>
      )}
    </header>
  );
};
