import React, { useState } from 'react';
import { ListVideo, Play, Plus, Trash2 } from 'lucide-react';
import type { QueueItem } from '../types/ipc';
import { ProgressCard } from './ProgressCard';

interface QueueViewProps {
  items: QueueItem[];
  maxSimultaneous: number;
  onStartItem: (id: string) => void;
  onStartAll: () => void;
  onPauseItem: (id: string) => void;
  onResumeItem: (id: string) => void;
  onCancelItem: (id: string) => void;
  onRemoveItem: (id: string) => void;
  onClearFinished: () => void;
  onOpenFile: (filePath: string) => void;
  onOpenFolder: (filePath: string) => void;
  onQuickAddUrls: (urls: string[]) => Promise<void>;
}

export const QueueView: React.FC<QueueViewProps> = ({
  items,
  maxSimultaneous,
  onStartItem,
  onStartAll,
  onPauseItem,
  onResumeItem,
  onCancelItem,
  onRemoveItem,
  onClearFinished,
  onOpenFile,
  onOpenFolder,
  onQuickAddUrls,
}) => {
  const [batchText, setBatchText] = useState('');
  const [isAddingBatch, setIsAddingBatch] = useState(false);

  const hasStartable = items.some((i) => i.status === 'paused');
  const hasFinished = items.some(
    (i) => i.status === 'completed' || i.status === 'failed' || i.status === 'cancelled',
  );

  const handleBatchAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const urls = batchText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (urls.length === 0) return;

    setIsAddingBatch(true);
    try {
      await onQuickAddUrls(urls);
      setBatchText('');
    } finally {
      setIsAddingBatch(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">Download Queue</h1>
          <p className="text-sm text-text-secondary">
            Manage batch downloads (up to {maxSimultaneous} simultaneous{' '}
            {maxSimultaneous === 1 ? 'download' : 'downloads'}).
          </p>
        </div>

        <div className="flex items-center gap-2">
          {hasStartable && (
            <button
              type="button"
              onClick={onStartAll}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-accent-primary hover:bg-accent-secondary text-white text-xs font-semibold transition-colors"
            >
              <Play className="w-3.5 h-3.5" />
              Start Paused
            </button>
          )}
          {hasFinished && (
            <button
              type="button"
              onClick={onClearFinished}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-bg-card hover:bg-bg-elevated border border-border-subtle text-xs font-medium text-text-secondary hover:text-text-primary transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Finished
            </button>
          )}
        </div>
      </div>

      {/* Multi-URL Batch Enqueue */}
      <form
        onSubmit={handleBatchAdd}
        className="rounded-2xl bg-bg-card border border-border-subtle p-4 shadow-sm space-y-3"
      >
        <label className="text-xs font-semibold uppercase tracking-wider text-text-secondary block">
          Queue Multiple Videos (one URL per line)
        </label>
        <textarea
          rows={3}
          value={batchText}
          onChange={(e) => setBatchText(e.target.value)}
          placeholder="https://www.youtube.com/watch?v=...&#10;https://vimeo.com/..."
          className="w-full px-3.5 py-2.5 rounded-xl bg-bg-secondary border border-border-subtle text-sm text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent-primary resize-y"
          disabled={isAddingBatch}
        />
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isAddingBatch || !batchText.trim()}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent-primary hover:bg-accent-secondary text-white text-xs font-semibold transition-colors disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            {isAddingBatch ? 'Analyzing & Queueing...' : 'Add URLs to Queue'}
          </button>
        </div>
      </form>

      {/* Queue List */}
      {items.length === 0 ? (
        <div className="rounded-2xl bg-bg-card border border-border-subtle p-12 text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-bg-elevated text-text-secondary flex items-center justify-center mx-auto">
            <ListVideo className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-text-primary">Your queue is empty</h3>
          <p className="text-sm text-text-secondary">
            Add videos from Home or paste multiple URLs above to queue them up.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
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
      )}
    </div>
  );
};
