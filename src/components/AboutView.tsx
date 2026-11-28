import React from 'react';
import { CheckCircle2, Shield } from 'lucide-react';
import type { AppInfo } from '../types/ipc';

interface AboutViewProps {
  appInfo: AppInfo | null;
}

export const AboutView: React.FC<AboutViewProps> = ({ appInfo }) => {
  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-text-primary">About LinkFlow Downloader</h1>
        <p className="text-sm text-text-secondary">
          Native-feeling Windows 11 desktop media downloader built with security and reliability first.
        </p>
      </div>

      <div className="rounded-2xl bg-bg-card border border-border-subtle p-6 space-y-5">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-accent-secondary to-accent-primary flex items-center justify-center shadow-glow">
            <svg viewBox="0 0 24 24" className="w-8 h-8 text-white" fill="none" stroke="currentColor" strokeWidth="2.3">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v11m0 0l-4-4m4 4l4-4M5 19h14" />
            </svg>
          </div>
          <div>
            <h2 className="text-lg font-bold text-text-primary">LinkFlow Downloader</h2>
            <p className="text-sm text-text-secondary">
              Version {appInfo?.version ?? '1.0.0'} • Windows 11 (x64)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <InfoStat label="Electron" value={appInfo?.electronVersion ?? '—'} />
          <InfoStat label="Chromium" value={appInfo?.chromeVersion ?? '—'} />
          <InfoStat label="Node.js" value={appInfo?.nodeVersion ?? '—'} />
          <InfoStat label="Architecture" value={appInfo?.arch ?? 'x64'} />
        </div>
      </div>

      <div className="rounded-2xl bg-bg-card border border-border-subtle p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
          <Shield className="w-4 h-4 text-accent-secondary" />
          Responsible Use & Architecture
        </div>
        <ul className="space-y-2 text-xs text-text-secondary">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Designed only for publicly accessible media or content you are authorized to download. Never bypasses DRM, paywalls, or login restrictions.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Zero credentials, cookies, or authentication tokens are collected or stored.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Secured with Electron Context Isolation, Sandboxed Renderer, strict URL validation, and SHA-256 verified binary updates.
            </span>
          </li>
        </ul>
      </div>
    </div>
  );
};

const InfoStat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="rounded-xl bg-bg-secondary border border-border-subtle p-3">
    <div className="text-[11px] text-text-secondary">{label}</div>
    <div className="text-xs font-semibold font-mono text-text-primary mt-0.5">{value}</div>
  </div>
);
