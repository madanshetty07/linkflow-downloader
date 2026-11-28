import React, { useState } from 'react';
import {
  CheckCircle2,
  FolderOpen,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  AppSettings,
  AudioFormatOption,
  DependencyStatus,
  ThemeMode,
  UpdateCheckResult,
  VideoFormatOption,
  VideoQualityOption,
} from '../types/ipc';

interface SettingsViewProps {
  settings: AppSettings;
  deps: DependencyStatus | null;
  updateResult: UpdateCheckResult | null;
  onUpdateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  onSelectDefaultFolder: () => Promise<void>;
  onRefreshDeps: () => Promise<void>;
  onUpdateYtDlp: () => Promise<void>;
  onCheckAppUpdates: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  deps,
  updateResult,
  onUpdateSettings,
  onSelectDefaultFolder,
  onRefreshDeps,
  onUpdateYtDlp,
  onCheckAppUpdates,
}) => {
  const [updatingYtDlp, setUpdatingYtDlp] = useState(false);
  const [checkingAppUpdates, setCheckingAppUpdates] = useState(false);

  const handleUpdateYtDlp = async () => {
    setUpdatingYtDlp(true);
    try {
      await onUpdateYtDlp();
    } finally {
      setUpdatingYtDlp(false);
    }
  };

  const handleCheckUpdates = async () => {
    setCheckingAppUpdates(true);
    try {
      await onCheckAppUpdates();
    } finally {
      setCheckingAppUpdates(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-text-primary">Settings</h1>
        <p className="text-sm text-text-secondary">
          Configure download preferences, appearance, and bundled media engines.
        </p>
      </div>

      {/* Downloads & Defaults */}
      <section className="rounded-2xl bg-bg-card border border-border-subtle p-5 space-y-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-text-secondary">
          Download Preferences
        </h2>

        {/* Default Folder */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-text-primary block">Default Download Directory</label>
          <div className="flex items-center gap-2">
            <div
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-bg-secondary border border-border-subtle text-sm font-mono text-text-primary truncate"
              title={settings.defaultDownloadDir}
            >
              {settings.defaultDownloadDir}
            </div>
            <button
              type="button"
              onClick={onSelectDefaultFolder}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-bg-elevated hover:bg-bg-secondary border border-border-subtle text-sm font-medium text-text-primary transition-colors"
            >
              <FolderOpen className="w-4 h-4 text-accent-secondary" />
              Browse
            </button>
          </div>
        </div>

        {/* Quality & Format Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-text-secondary block">Default Video Quality</label>
            <select
              value={settings.defaultVideoQuality}
              onChange={(e) => onUpdateSettings({ defaultVideoQuality: e.target.value as VideoQualityOption })}
              className="w-full px-3 py-2.5 rounded-xl bg-bg-secondary border border-border-subtle text-sm text-text-primary focus:outline-none focus:border-accent-primary"
            >
              <option value="best">Best available</option>
              <option value="2160">2160p (4K)</option>
              <option value="1440">1440p (2K)</option>
              <option value="1080">1080p (Full HD)</option>
              <option value="720">720p (HD)</option>
              <option value="480">480p</option>
              <option value="360">360p</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-text-secondary block">Default Video Format</label>
            <select
              value={settings.defaultVideoFormat}
              onChange={(e) => onUpdateSettings({ defaultVideoFormat: e.target.value as VideoFormatOption })}
              className="w-full px-3 py-2.5 rounded-xl bg-bg-secondary border border-border-subtle text-sm text-text-primary focus:outline-none focus:border-accent-primary"
            >
              <option value="mp4">MP4</option>
              <option value="mkv">MKV</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-text-secondary block">Default Audio Format</label>
            <select
              value={settings.defaultAudioFormat}
              onChange={(e) => onUpdateSettings({ defaultAudioFormat: e.target.value as AudioFormatOption })}
              className="w-full px-3 py-2.5 rounded-xl bg-bg-secondary border border-border-subtle text-sm text-text-primary focus:outline-none focus:border-accent-primary"
            >
              <option value="mp3">MP3</option>
              <option value="m4a">M4A</option>
              <option value="wav">WAV</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-text-secondary block">Simultaneous Downloads</label>
            <select
              value={settings.maxSimultaneousDownloads}
              onChange={(e) => onUpdateSettings({ maxSimultaneousDownloads: Number(e.target.value) })}
              className="w-full px-3 py-2.5 rounded-xl bg-bg-secondary border border-border-subtle text-sm text-text-primary focus:outline-none focus:border-accent-primary"
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'download' : 'downloads'}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Appearance & Behavior */}
      <section className="rounded-2xl bg-bg-card border border-border-subtle p-5 space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-text-secondary">
          Appearance & Behavior
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-4 py-1">
          <div>
            <div className="text-sm font-medium text-text-primary">Theme</div>
            <div className="text-xs text-text-secondary">Switch between Dark, Light, or Windows system theme.</div>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-bg-secondary border border-border-subtle">
            {(['dark', 'light', 'system'] as ThemeMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onUpdateSettings({ theme: mode })}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
                  settings.theme === mode
                    ? 'bg-accent-primary text-white'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <ToggleRow
          label="Clipboard Auto-Detection"
          description="Automatically detect supported video URLs copied to your clipboard."
          checked={settings.clipboardAutoDetect}
          onChange={(val) => onUpdateSettings({ clipboardAutoDetect: val })}
        />

        <ToggleRow
          label="Desktop Notifications"
          description="Show a Windows notification when a download finishes."
          checked={settings.notificationsEnabled}
          onChange={(val) => onUpdateSettings({ notificationsEnabled: val })}
        />

        <ToggleRow
          label="Automatically Check for Application Updates"
          description="Check for LinkFlow Downloader updates at startup."
          checked={settings.autoCheckUpdates}
          onChange={(val) => onUpdateSettings({ autoCheckUpdates: val })}
        />
      </section>

      {/* Dependencies & Updates */}
      <section className="rounded-2xl bg-bg-card border border-border-subtle p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-text-secondary">
              Engine Dependencies
            </h2>
            <p className="text-xs text-text-secondary mt-0.5">
              Bundled standalone binaries — no separate Python installation required.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefreshDeps}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-bg-elevated hover:bg-bg-secondary border border-border-subtle text-xs font-medium text-text-primary transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Re-check
            </button>
            <button
              type="button"
              onClick={handleUpdateYtDlp}
              disabled={updatingYtDlp}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-accent-primary hover:bg-accent-secondary text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              {updatingYtDlp ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5" />
              )}
              {updatingYtDlp ? 'Updating yt-dlp...' : 'Update yt-dlp (SHA-256)'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <DependencyCard name="yt-dlp" info={deps?.ytDlp} />
          <DependencyCard name="FFmpeg" info={deps?.ffmpeg} />
          <DependencyCard name="FFprobe" info={deps?.ffprobe} />
        </div>

        <div className="pt-2 border-t border-border-subtle flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-text-secondary">
            {updateResult ? (
              updateResult.error ? (
                <span className="text-amber-400">Update check: {updateResult.error}</span>
              ) : updateResult.updateAvailable ? (
                <span className="text-accent-secondary font-medium">
                  Version {updateResult.latestVersion} is available!
                </span>
              ) : (
                <span>{updateResult.notes || `LinkFlow v${updateResult.currentVersion} is up to date.`}</span>
              )
            ) : (
              <span>Check for LinkFlow Downloader updates.</span>
            )}
          </div>
          <button
            type="button"
            onClick={handleCheckUpdates}
            disabled={checkingAppUpdates}
            className="px-3.5 py-1.5 rounded-xl bg-bg-elevated hover:bg-bg-secondary border border-border-subtle text-xs font-medium text-text-primary transition-colors disabled:opacity-50"
          >
            {checkingAppUpdates ? 'Checking...' : 'Check for App Updates'}
          </button>
        </div>
      </section>
    </div>
  );
};

const ToggleRow: React.FC<{
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}> = ({ label, description, checked, onChange }) => (
  <div className="flex items-center justify-between gap-4 py-1">
    <div>
      <div className="text-sm font-medium text-text-primary">{label}</div>
      <div className="text-xs text-text-secondary">{description}</div>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
        checked ? 'bg-accent-primary' : 'bg-bg-elevated border border-border-subtle'
      }`}
    >
      <span
        className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);

const DependencyCard: React.FC<{
  name: string;
  info?: DependencyStatus['ytDlp'] | DependencyStatus['ffmpeg'];
}> = ({ name, info }) => (
  <div className="rounded-xl bg-bg-secondary border border-border-subtle p-3.5 space-y-1.5">
    <div className="flex items-center justify-between">
      <span className="text-sm font-semibold text-text-primary">{name}</span>
      {info?.installed ? (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Installed
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-400">
          <XCircle className="w-3.5 h-3.5" />
          Missing
        </span>
      )}
    </div>
    <div className="text-xs text-text-secondary font-mono truncate">
      {info?.version ? `v${info.version}` : info?.error || 'Checking...'}
    </div>
    {info?.source && info.source !== 'missing' && (
      <div className="text-[11px] text-text-secondary capitalize">Source: {info.source}</div>
    )}
  </div>
);
