import React from 'react';
import { Download } from 'lucide-react';
import type { QueueItem } from '../types/ipc';
import { ProgressCard } from './ProgressCard';

interface DownloadsViewProps {
  items: QueueItem[];
  onStartItem: (id: string) => void;
  onPauseItem: (id: string) => void;
  onResumeItem: (id: string) => void;
  onCancelItem: (id: string) => void;
  onRemoveItem: (id: string) => void;
  onOpenFile: (filePath: string) => void;
  onOpenFolder: (filePath: string) => void;
  onGoHome: () => void;
}

export const DownloadsView: React.FC<DownloadsViewProps> = ({
  items,
  onStartItem,
  onPauseItem,
  onResumeItem,
  onCancelItem,
  onRemoveItem,
  onOpenFile,
  onOpenFolder,
  onGoHome,
}) => {
  const active = items.filter((i) => i.status === 'downloading' || i.status === 'merging' || i.status === 'analyzing');
  const paused = items.filter((i) => i.status === 'paused');
  const recentFinished = items.filter((i) => i.status === 'completed' || i.status === 'failed');

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-text-primary">Downloads</h1>
        <p className="text-sm text-text-secondary">Monitor active transfers and open completed files.</p>
      </div>

      {active.length === 0 && paused.length === 0 && recentFinished.length === 0 ? (
        <div className="rounded-2xl bg-bg-card border border-border-subtle p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-accent-primary/15 text-accent-secondary flex items-center justify-center mx-auto">
            <Download className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-text-primary">No active downloads</h3>
          <p className="text-sm text-text-secondary max-w-sm mx-auto">
            Analyze a video link on the Home screen to start downloading with real-time progress.
          </p>
          <button
            type="button"
            onClick={onGoHome}
            className="px-4 py-2 rounded-xl bg-accent-primary hover:bg-accent-secondary text-white text-sm font-semibold transition-colors"
          >
            Go to Home
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {active.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                In Progress ({active.length})
              </h2>
              <div className="space-y-3">
                {active.map((item) => (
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
            </section>
          )}

          {paused.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                Paused ({paused.length})
              </h2>
              <div className="space-y-3">
                {paused.map((item) => (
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
            </section>
          )}

          {recentFinished.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                Recently Finished ({recentFinished.length})
              </h2>
              <div className="space-y-3">
                {recentFinished.map((item) => (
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
            </section>
          )}
        </div>
      )}
    </div>
  );
};
