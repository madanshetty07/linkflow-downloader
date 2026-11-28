import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Film,
  FolderOpen,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { QueueItem } from '../types/ipc';
import { formatBytes, formatEta, formatSpeed } from '../utils/format';

interface ProgressCardProps {
  item: QueueItem;
  onStart: (id: string) => void;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onCancel: (id: string) => void;
  onRemove: (id: string) => void;
  onOpenFile: (filePath: string) => void;
  onOpenFolder: (filePath: string) => void;
}

const STATUS_BADGES: Record<QueueItem['status'], { label: string; className: string }> = {
  queued: { label: 'Queued', className: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30' },
  analyzing: { label: 'Preparing', className: 'bg-sky-500/15 text-sky-400 border-sky-500/30' },
  downloading: { label: 'Downloading', className: 'bg-accent-primary/20 text-accent-secondary border-accent-primary/35' },
  merging: { label: 'Merging Streams', className: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/35' },
  paused: { label: 'Paused', className: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
  completed: { label: 'Download completed', className: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
  failed: { label: 'Failed', className: 'bg-rose-500/15 text-rose-400 border-rose-500/30' },
  cancelled: { label: 'Cancelled', className: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30' },
};

export const ProgressCard: React.FC<ProgressCardProps> = ({
  item,
  onStart,
  onPause,
  onResume,
  onCancel,
  onRemove,
  onOpenFile,
  onOpenFolder,
}) => {
  const badge = STATUS_BADGES[item.status];
  const isActive = item.status === 'downloading' || item.status === 'merging' || item.status === 'analyzing';

  return (
    <div className="rounded-2xl bg-bg-card border border-border-subtle p-4 shadow-sm transition-all">
      <div className="flex flex-col sm:flex-row gap-4">
        {/* Thumbnail */}
        <div className="w-full sm:w-36 aspect-video rounded-xl overflow-hidden bg-bg-elevated shrink-0 border border-border-subtle">
          {item.thumbnail ? (
            <img
              src={item.thumbnail}
              alt={item.title}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-text-secondary">
              <Film className="w-6 h-6 opacity-50" />
            </div>
          )}
        </div>

        {/* Main details */}
        <div className="flex-1 min-w-0 space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h4 className="text-sm font-semibold text-text-primary truncate">{item.title}</h4>
              <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-text-secondary">
                <span>{item.platform}</span>
                <span>•</span>
                <span className="uppercase font-medium text-text-primary">
                  {item.mediaType === 'audio' ? item.outputFormat : `${item.quality === 'best' ? 'Best' : `${item.quality}p`} ${item.outputFormat}`}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${badge.className}`}>
                  {badge.label}
                </span>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-1.5 shrink-0">
              {item.status === 'queued' && (
                <button
                  type="button"
                  onClick={() => onStart(item.id)}
                  title="Start now"
                  className="p-2 rounded-lg bg-bg-elevated hover:bg-accent-primary/20 text-text-primary hover:text-accent-secondary transition-colors"
                >
                  <Play className="w-4 h-4" />
                </button>
              )}

              {item.status === 'downloading' && item.canPause && (
                <button
                  type="button"
                  onClick={() => onPause(item.id)}
                  title="Pause download"
                  className="p-2 rounded-lg bg-bg-elevated hover:bg-amber-500/20 text-text-primary hover:text-amber-400 transition-colors"
                >
                  <Pause className="w-4 h-4" />
                </button>
              )}

              {item.status === 'paused' && item.canResume && (
                <button
                  type="button"
                  onClick={() => onResume(item.id)}
                  title="Resume download"
                  className="p-2 rounded-lg bg-bg-elevated hover:bg-accent-primary/20 text-text-primary hover:text-accent-secondary transition-colors"
                >
                  <Play className="w-4 h-4" />
                </button>
              )}

              {(isActive || item.status === 'queued' || item.status === 'paused') && (
                <button
                  type="button"
                  onClick={() => onCancel(item.id)}
                  title="Cancel download"
                  className="p-2 rounded-lg bg-bg-elevated hover:bg-rose-500/20 text-text-secondary hover:text-rose-400 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              {item.status === 'failed' && (
                <button
                  type="button"
                  onClick={() => onStart(item.id)}
                  title="Retry download"
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-bg-elevated hover:bg-accent-primary/20 text-xs font-medium text-text-primary hover:text-accent-secondary transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Retry
                </button>
              )}

              {item.status === 'completed' && item.filePath && (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenFile(item.filePath!)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent-primary/15 hover:bg-accent-primary/25 text-xs font-medium text-accent-secondary transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open File
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenFolder(item.filePath!)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-bg-elevated hover:bg-bg-secondary border border-border-subtle text-xs font-medium text-text-primary transition-colors"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Open Folder
                  </button>
                </>
              )}

              {(item.status === 'completed' || item.status === 'failed' || item.status === 'cancelled') && (
                <button
                  type="button"
                  onClick={() => onRemove(item.id)}
                  title="Remove from list"
                  className="p-2 rounded-lg hover:bg-rose-500/15 text-text-secondary hover:text-rose-400 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Progress Bar & Metrics */}
          <div className="space-y-1.5">
            <div className="w-full h-2 rounded-full bg-bg-elevated overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  item.status === 'completed'
                    ? 'bg-emerald-500'
                    : item.status === 'failed'
                      ? 'bg-rose-500'
                      : item.status === 'paused'
                        ? 'bg-amber-500'
                        : 'bg-gradient-to-r from-accent-primary to-accent-secondary'
                } ${item.status === 'merging' ? 'animate-pulse' : ''}`}
                style={{ width: `${Math.min(100, Math.max(0, item.progress))}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
              <div className="flex items-center gap-3 font-mono">
                <span className="text-text-primary font-semibold">{item.progress.toFixed(1)}%</span>
                <span>
                  {formatBytes(item.downloadedBytes)}
                  {item.totalBytes ? ` / ${formatBytes(item.totalBytes)}` : ''}
                </span>
              </div>

              <div className="flex items-center gap-3 font-mono">
                {item.status === 'downloading' && (
                  <>
                    <span>{formatSpeed(item.speedBytesPerSec)}</span>
                    <span>ETA {formatEta(item.etaSeconds)}</span>
                  </>
                )}
                {item.status === 'completed' && (
                  <span className="flex items-center gap-1 text-emerald-400 font-sans font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Download completed
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Error Display */}
          {item.status === 'failed' && item.errorMessage && (
            <div className="flex items-start gap-2 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="text-rose-300 font-medium">{item.errorMessage}</p>
                {item.errorSuggestion && <p className="text-text-secondary">{item.errorSuggestion}</p>}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
