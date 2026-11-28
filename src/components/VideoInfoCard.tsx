import React from 'react';
import { Clock, Film, Radio, User } from 'lucide-react';
import type { AnalyzedVideo } from '../types/ipc';
import { formatDuration } from '../utils/format';

interface VideoInfoCardProps {
  video: AnalyzedVideo;
}

export const VideoInfoCard: React.FC<VideoInfoCardProps> = ({ video }) => {
  const qualityLabels = video.availableQualities
    .filter((q) => q !== 'best')
    .map((q) => `${q}p`);

  return (
    <div className="rounded-2xl bg-bg-card border border-border-subtle p-4 shadow-fluent flex flex-col sm:flex-row gap-4">
      {/* Thumbnail */}
      <div className="relative w-full sm:w-56 aspect-video rounded-xl overflow-hidden bg-bg-elevated shrink-0 border border-border-subtle">
        {video.thumbnail ? (
          <img
            src={video.thumbnail}
            alt={video.title}
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-text-secondary">
            <Film className="w-8 h-8 opacity-50" />
          </div>
        )}

        {video.isLive ? (
          <span className="absolute bottom-2 right-2 flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600/90 text-white text-[11px] font-semibold">
            <Radio className="w-3 h-3" />
            LIVE
          </span>
        ) : (
          video.duration !== null && (
            <span className="absolute bottom-2 right-2 flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-sm text-white text-[11px] font-medium font-mono">
              <Clock className="w-3 h-3 text-accent-secondary" />
              {formatDuration(video.duration)}
            </span>
          )
        )}
      </div>

      {/* Metadata */}
      <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-accent-primary/15 border border-accent-primary/30 text-accent-secondary text-[11px] font-semibold">
              {video.platform}
            </span>
            {video.channel && (
              <span className="flex items-center gap-1.5 text-xs text-text-secondary truncate">
                <User className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{video.channel}</span>
              </span>
            )}
          </div>
          <h3 className="text-base font-semibold text-text-primary leading-snug line-clamp-2">
            {video.title}
          </h3>
        </div>

        {/* Available formats summary */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-text-secondary mr-1">Available formats:</span>
          {qualityLabels.length > 0 ? (
            qualityLabels.map((label) => (
              <span
                key={label}
                className="px-2 py-0.5 rounded-md bg-bg-elevated text-[11px] font-medium text-text-primary border border-border-subtle"
              >
                {label}
              </span>
            ))
          ) : (
            <span className="px-2 py-0.5 rounded-md bg-bg-elevated text-[11px] font-medium text-text-primary border border-border-subtle">
              Source Stream
            </span>
          )}
          {video.availableAudioFormats.map((af) => (
            <span
              key={af}
              className="px-2 py-0.5 rounded-md bg-bg-elevated text-[11px] font-medium text-text-secondary border border-border-subtle uppercase"
            >
              {af}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
