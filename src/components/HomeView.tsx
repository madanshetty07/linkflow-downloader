import React from 'react';
import {
  AlertCircle,
  ClipboardPaste,
  Link2,
  Loader2,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AnalyzedVideo,
  AppSettings,
  DependencyStatus,
  MediaType,
  OutputFormatOption,
  QueueItem,
  VideoQualityOption,
} from '../types/ipc';
import { DownloadConfigPanel } from './DownloadConfigPanel';
import { ProgressCard } from './ProgressCard';
import { VideoInfoCard } from './VideoInfoCard';

interface HomeViewProps {
  urlInput: string;
  onUrlInputChange: (val: string) => void;
  isAnalyzing: boolean;
  analyzeError: { message: string; suggestion?: string } | null;
  analyzedVideo: AnalyzedVideo | null;
  clipboardSuggestion: string | null;
  onDismissClipboardSuggestion: () => void;
  onAnalyze: (targetUrl?: string) => void;
  onPasteFromClipboard: () => void;
  onClearUrl: () => void;
  mediaType: MediaType;
  quality: VideoQualityOption;
  outputFormat: OutputFormatOption;
  outputDir: string;
  settings: AppSettings;
  deps: DependencyStatus | null;
  isSubmitting: boolean;
  onMediaTypeChange: (t: MediaType) => void;
  onQualityChange: (q: VideoQualityOption) => void;
  onOutputFormatChange: (fmt: OutputFormatOption) => void;
  onSelectFolder: () => void;
  onDownloadNow: () => void;
  onAddToQueue: () => void;
  recentActiveItems: QueueItem[];
  onStartItem: (id: string) => void;
  onPauseItem: (id: string) => void;
  onResumeItem: (id: string) => void;
  onCancelItem: (id: string) => void;
  onRemoveItem: (id: string) => void;
  onOpenFile: (filePath: string) => void;
  onOpenFolder: (filePath: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  urlInput,
  onUrlInputChange,
  isAnalyzing,
  analyzeError,
  analyzedVideo,
  clipboardSuggestion,
  onDismissClipboardSuggestion,
  onAnalyze,
  onPasteFromClipboard,
  onClearUrl,
  mediaType,
  quality,
  outputFormat,
  outputDir,
  deps,
  isSubmitting,
  onMediaTypeChange,
  onQualityChange,
  onOutputFormatChange,
  onSelectFolder,
  onDownloadNow,
  onAddToQueue,
  recentActiveItems,
  onStartItem,
  onPauseItem,
  onResumeItem,
  onCancelItem,
  onRemoveItem,
  onOpenFile,
  onOpenFolder,
}) => {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAnalyze();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-8">
      {/* Header */}
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-text-primary">Ready to download?</h1>
        <p className="text-sm text-text-secondary">Paste a video link to get started.</p>
      </div>

      {/* Clipboard Auto-Detect Banner */}
      {clipboardSuggestion && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-accent-primary/15 border border-accent-primary/35">
          <div className="flex items-center gap-2.5 min-w-0">
            <Sparkles className="w-4 h-4 text-accent-secondary shrink-0" />
            <div className="min-w-0 text-xs">
              <span className="font-semibold text-text-primary">Link detected in clipboard: </span>
              <span className="text-text-secondary truncate block">{clipboardSuggestion}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onUrlInputChange(clipboardSuggestion);
                onDismissClipboardSuggestion();
                onAnalyze(clipboardSuggestion);
              }}
              className="px-3 py-1.5 rounded-lg bg-accent-primary hover:bg-accent-secondary text-white text-xs font-semibold transition-colors"
            >
              Use & Analyze
            </button>
            <button
              type="button"
              onClick={onDismissClipboardSuggestion}
              className="p-1.5 rounded-lg hover:bg-bg-card text-text-secondary hover:text-text-primary transition-colors"
              aria-label="Dismiss clipboard detection"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* URL Input Card */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-bg-card border border-border-subtle p-3 shadow-fluent space-y-3"
      >
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1 flex items-center">
            <Link2 className="w-4 h-4 text-text-secondary absolute left-3.5 pointer-events-none" />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => onUrlInputChange(e.target.value)}
              placeholder="Paste YouTube, Instagram or supported video URL..."
              className="w-full pl-10 pr-10 py-3 rounded-xl bg-bg-secondary border border-border-subtle text-sm text-text-primary placeholder:text-text-secondary/70 focus:outline-none focus:border-accent-primary transition-colors"
              disabled={isAnalyzing}
            />
            {urlInput && (
              <button
                type="button"
                onClick={onClearUrl}
                title="Clear URL"
                className="absolute right-2.5 p-1.5 rounded-lg hover:bg-bg-elevated text-text-secondary hover:text-text-primary transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onPasteFromClipboard}
              disabled={isAnalyzing}
              className="flex items-center gap-1.5 px-3.5 py-3 rounded-xl bg-bg-elevated hover:bg-bg-secondary border border-border-subtle text-sm font-medium text-text-primary transition-colors disabled:opacity-50"
            >
              <ClipboardPaste className="w-4 h-4 text-accent-secondary" />
              Paste
            </button>

            {urlInput && (
              <button
                type="button"
                onClick={onClearUrl}
                disabled={isAnalyzing}
                className="px-3.5 py-3 rounded-xl bg-bg-elevated hover:bg-bg-secondary border border-border-subtle text-sm font-medium text-text-secondary hover:text-text-primary transition-colors disabled:opacity-50"
              >
                Clear
              </button>
            )}

            <button
              type="submit"
              disabled={isAnalyzing || !urlInput.trim()}
              className="flex items-center gap-2 px-5 py-3 rounded-xl bg-accent-primary hover:bg-accent-secondary text-white text-sm font-semibold shadow-glow transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  Analyze
                </>
              )}
            </button>
          </div>
        </div>

        <p className="text-[11px] text-text-secondary px-1">
          Only download publicly accessible media or content you have authorization to save. LinkFlow does not bypass DRM, paywalls, or private login restrictions.
        </p>
      </form>

      {/* Analysis Error */}
      {analyzeError && (
        <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1 text-sm">
            <p className="font-semibold text-rose-300">{analyzeError.message}</p>
            {analyzeError.suggestion && <p className="text-text-secondary text-xs">{analyzeError.suggestion}</p>}
          </div>
        </div>
      )}

      {/* Loading Skeleton */}
      {isAnalyzing && (
        <div className="rounded-2xl bg-bg-card border border-border-subtle p-5 space-y-4 animate-pulse">
          <div className="flex gap-4">
            <div className="w-56 aspect-video rounded-xl bg-bg-elevated" />
            <div className="flex-1 space-y-3 py-1">
              <div className="h-4 w-24 rounded bg-bg-elevated" />
              <div className="h-5 w-3/4 rounded bg-bg-elevated" />
              <div className="h-4 w-1/2 rounded bg-bg-elevated" />
            </div>
          </div>
        </div>
      )}

      {/* Analyzed Video & Configuration */}
      {!isAnalyzing && analyzedVideo && (
        <div className="space-y-4">
          <VideoInfoCard video={analyzedVideo} />
          <DownloadConfigPanel
            video={analyzedVideo}
            mediaType={mediaType}
            quality={quality}
            outputFormat={outputFormat}
            outputDir={outputDir}
            ffmpegInstalled={Boolean(deps?.ffmpeg.installed)}
            isSubmitting={isSubmitting}
            onMediaTypeChange={onMediaTypeChange}
            onQualityChange={onQualityChange}
            onOutputFormatChange={onOutputFormatChange}
            onSelectFolder={onSelectFolder}
            onDownloadNow={onDownloadNow}
            onAddToQueue={onAddToQueue}
          />
        </div>
      )}

      {/* Live Active / Recent Downloads Preview */}
      {recentActiveItems.length > 0 && (
        <div className="space-y-3 pt-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-text-secondary">
            Active & Recent Downloads
          </h2>
          <div className="space-y-3">
            {recentActiveItems.map((item) => (
              <ProgressCard
                key={item.id}
                item={item}
                onStart={onStartItem}
                onPause={onPauseItem}
                onResume={onResumeItem}
                onCancel={onCancelItem}
                onRemove={onRemoveItem}
                onOpenFile={onOpenFile}
                onOpenFolder={onOpenFolder}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
