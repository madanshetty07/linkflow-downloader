import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Film,
  FolderOpen,
  History,
  RotateCcw,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { HistoryItem } from '../types/ipc';
import { formatBytes, formatDate } from '../utils/format';

interface HistoryViewProps {
  items: HistoryItem[];
  onOpenFile: (filePath: string) => void;
  onOpenFolder: (filePath: string) => void;
  onDownloadAgain: (url: string) => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  items,
  onOpenFile,
  onOpenFolder,
  onDownloadAgain,
  onRemoveItem,
  onClearAll,
}) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.platform.toLowerCase().includes(q) ||
        item.outputFormat.toLowerCase().includes(q),
    );
  }, [items, query]);

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">History</h1>
          <p className="text-sm text-text-secondary">
            Locally stored record of your completed and attempted downloads.
          </p>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-bg-card hover:bg-rose-500/15 border border-border-subtle text-xs font-medium text-text-secondary hover:text-rose-400 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear History
          </button>
        )}
      </div>

      {items.length > 0 && (
        <div className="relative">
          <Search className="w-4 h-4 text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter history by title, platform, or format..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-bg-card border border-border-subtle text-sm text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent-primary"
          />
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-bg-card border border-border-subtle p-12 text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-bg-elevated text-text-secondary flex items-center justify-center mx-auto">
            <History className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-text-primary">
            {items.length === 0 ? 'No download history yet' : 'No matching records'}
          </h3>
          <p className="text-sm text-text-secondary">
            {items.length === 0
              ? 'Completed and failed downloads are automatically saved here.'
              : 'Try a different search term.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-bg-card border border-border-subtle p-4 flex flex-col sm:flex-row gap-4 items-start sm:items-center"
            >
              <div className="w-full sm:w-32 aspect-video rounded-xl overflow-hidden bg-bg-elevated shrink-0 border border-border-subtle">
                {item.thumbnail ? (
                  <img
                    src={item.thumbnail}
                    alt={item.title}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-text-secondary">
                    <Film className="w-5 h-5 opacity-50" />
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-1">
                <h4 className="text-sm font-semibold text-text-primary truncate">{item.title}</h4>
                <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
                  <span>{formatDate(item.createdAt)}</span>
                  <span>•</span>
                  <span className="font-medium text-text-primary">
                    {item.quality} {item.outputFormat}
                  </span>
                  {item.fileSize ? (
                    <>
                      <span>•</span>
                      <span>{formatBytes(item.fileSize)}</span>
                    </>
                  ) : null}
                  <span>•</span>
                  {item.status === 'completed' ? (
                    <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Completed
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-rose-400 font-medium">
                      <XCircle className="w-3.5 h-3.5" />
                      {item.status === 'cancelled' ? 'Cancelled' : 'Failed'}
                    </span>
                  )}
                </div>

                {item.filePath && (
                  <p className="text-[11px] font-mono text-text-secondary truncate" title={item.filePath}>
                    {item.filePath}
                  </p>
                )}
                {item.status === 'failed' && item.errorMessage && (
                  <p className="text-xs text-rose-400 truncate">{item.errorMessage}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {item.status === 'completed' && item.filePath && (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenFile(item.filePath!)}
                      title="Open file"
                      className="p-2 rounded-lg bg-accent-primary/15 hover:bg-accent-primary/25 text-accent-secondary transition-colors"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenFolder(item.filePath!)}
                      title="Open containing folder"
                      className="p-2 rounded-lg bg-bg-elevated hover:bg-bg-secondary text-text-primary transition-colors"
                    >
                      <FolderOpen className="w-4 h-4" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => onDownloadAgain(item.url)}
                  title="Download again"
                  className="p-2 rounded-lg bg-bg-elevated hover:bg-accent-primary/20 text-text-primary hover:text-accent-secondary transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onRemoveItem(item.id)}
                  title="Remove record"
                  className="p-2 rounded-lg hover:bg-rose-500/15 text-text-secondary hover:text-rose-400 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
