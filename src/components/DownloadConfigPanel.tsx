import React from 'react';
import { Download, FolderOpen, ListPlus, Music, Video } from 'lucide-react';
import type {
  AnalyzedVideo,
  AudioFormatOption,
  MediaType,
  OutputFormatOption,
  VideoFormatOption,
  VideoQualityOption,
} from '../types/ipc';
import { formatBytes } from '../utils/format';

interface DownloadConfigPanelProps {
  video: AnalyzedVideo;
  mediaType: MediaType;
  quality: VideoQualityOption;
  outputFormat: OutputFormatOption;
  outputDir: string;
  ffmpegInstalled: boolean;
  isSubmitting: boolean;
  onMediaTypeChange: (type: MediaType) => void;
  onQualityChange: (q: VideoQualityOption) => void;
  onOutputFormatChange: (fmt: OutputFormatOption) => void;
  onSelectFolder: () => void;
  onDownloadNow: () => void;
  onAddToQueue: () => void;
}

const QUALITY_LABELS: Record<VideoQualityOption, string> = {
  best: 'Best available',
  '2160': '2160p (4K)',
  '1440': '1440p (2K)',
  '1080': '1080p (FHD)',
  '720': '720p (HD)',
  '480': '480p',
  '360': '360p',
};

export const DownloadConfigPanel: React.FC<DownloadConfigPanelProps> = ({
  video,
  mediaType,
  quality,
  outputFormat,
  outputDir,
  ffmpegInstalled,
  isSubmitting,
  onMediaTypeChange,
  onQualityChange,
  onOutputFormatChange,
  onSelectFolder,
  onDownloadNow,
  onAddToQueue,
}) => {
  const formatOptions: Array<VideoFormatOption | AudioFormatOption> =
    mediaType === 'video' ? video.availableVideoFormats : video.availableAudioFormats;

  const estimatedSize =
    mediaType === 'video'
      ? video.estimatedSizes[quality] ?? null
      : (outputFormat === 'mp3' || outputFormat === 'm4a' || outputFormat === 'wav'
          ? video.estimatedSizes[outputFormat]
          : null) ?? null;

  const audioUnsupportedWithoutFfmpeg = mediaType === 'audio' && formatOptions.length === 0;

  return (
    <div className="rounded-2xl bg-bg-card border border-border-subtle p-5 shadow-fluent space-y-5">
      {/* Mode + Format Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Media Type */}
        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
            Download Type
          </label>
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-bg-secondary border border-border-subtle">
            <button
              type="button"
              onClick={() => onMediaTypeChange('video')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-sm font-medium transition-all ${
                mediaType === 'video'
                  ? 'bg-accent-primary text-white shadow-sm'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <Video className="w-4 h-4" />
              Video
            </button>
            <button
              type="button"
              onClick={() => onMediaTypeChange('audio')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-sm font-medium transition-all ${
                mediaType === 'audio'
                  ? 'bg-accent-primary text-white shadow-sm'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <Music className="w-4 h-4" />
              Audio Only
            </button>
          </div>
        </div>

        {/* Output Format */}
        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
            Output Format
          </label>
          {formatOptions.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {formatOptions.map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => onOutputFormatChange(fmt)}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold uppercase border transition-all ${
                    outputFormat === fmt
                      ? 'bg-accent-primary/20 border-accent-primary text-accent-secondary'
                      : 'bg-bg-secondary border-border-subtle text-text-secondary hover:text-text-primary hover:border-text-secondary/30'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          ) : (
            <div className="text-xs text-rose-400 py-2">
              No supported audio conversion format available (FFmpeg is missing).
            </div>
          )}
        </div>
      </div>

      {/* Video Resolution Selector */}
      {mediaType === 'video' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Available Video Resolution
            </label>
            {estimatedSize && (
              <span className="text-xs text-text-secondary">
                Est. size: <span className="text-text-primary font-medium">{formatBytes(estimatedSize)}</span>
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {video.availableQualities.map((q) => {
              const size = video.estimatedSizes[q];
              return (
                <button
                  key={q}
                  type="button"
                  onClick={() => onQualityChange(q)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                    quality === q
                      ? 'bg-accent-primary/20 border-accent-primary text-accent-secondary shadow-sm'
                      : 'bg-bg-secondary border-border-subtle text-text-secondary hover:text-text-primary hover:border-text-secondary/30'
                  }`}
                >
                  <span>{QUALITY_LABELS[q]}</span>
                  {size ? <span className="opacity-70 font-normal">({formatBytes(size)})</span> : null}
                </button>
              );
            })}
          </div>
          {!ffmpegInstalled && (
            <p className="text-xs text-amber-400 pt-1">
              FFmpeg was not detected — high-resolution streams requiring video+audio merging may be limited. Check Settings → Dependencies.
            </p>
          )}
        </div>
      )}

      {/* Output Directory */}
      <div className="space-y-2">
        <label className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
          Download Location
        </label>
        <div className="flex items-center gap-2">
          <div
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-bg-secondary border border-border-subtle text-sm text-text-primary truncate font-mono"
            title={outputDir}
          >
            {outputDir}
          </div>
          <button
            type="button"
            onClick={onSelectFolder}
            className="shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-bg-elevated hover:bg-bg-secondary border border-border-subtle text-sm font-medium text-text-primary transition-colors"
          >
            <FolderOpen className="w-4 h-4 text-accent-secondary" />
            Choose Folder
          </button>
        </div>
      </div>

      {/* Primary Action Buttons */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
        <button
          type="button"
          disabled={isSubmitting || audioUnsupportedWithoutFfmpeg}
          onClick={onAddToQueue}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-bg-elevated hover:bg-bg-secondary border border-border-subtle text-sm font-medium text-text-primary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <ListPlus className="w-4 h-4" />
          Add to Queue
        </button>

        <button
          type="button"
          disabled={isSubmitting || audioUnsupportedWithoutFfmpeg}
          onClick={onDownloadNow}
          className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-accent-primary hover:bg-accent-secondary text-white text-sm font-semibold shadow-glow transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Download className="w-4 h-4" />
          {isSubmitting ? 'Starting...' : 'Download Now'}
        </button>
      </div>
    </div>
  );
};
