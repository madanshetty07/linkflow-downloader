import crypto from 'node:crypto';
import { Notification, type BrowserWindow } from 'electron';
import type { DownloadRequest, HistoryItem, QueueItem } from '../../src/types/ipc';
import { logger } from '../utils/logger';
import {
  clearFinishedQueueItems,
  deleteQueueItem,
  insertHistoryItem,
  listQueueItems,
  loadSettings,
  upsertQueueItem,
} from './database';
import {
  type ActiveDownloadHandle,
  cancelActiveHandle,
  pauseActiveHandle,
  startDownloadProcess,
} from './downloader';

class QueueManager {
  private mainWindow: BrowserWindow | null = null;
  private activeHandles = new Map<string, ActiveDownloadHandle>();
  private items = new Map<string, QueueItem>();
  private pumpScheduled = false;

  public init(win: BrowserWindow): void {
    this.mainWindow = win;
    const saved = listQueueItems();
    this.items.clear();
    for (const item of saved) {
      this.items.set(item.id, item);
    }
    this.schedulePump();
  }

  public setWindow(win: BrowserWindow): void {
    this.mainWindow = win;
  }

  public getQueue(): QueueItem[] {
    return Array.from(this.items.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }

  public async enqueue(req: DownloadRequest, startImmediately = true): Promise<QueueItem> {
    const now = new Date().toISOString();
    const item: QueueItem = {
      id: crypto.randomUUID(),
      url: req.url,
      title: req.title,
      thumbnail: req.thumbnail,
      platform: req.platform,
      duration: req.duration,
      mediaType: req.mediaType,
      quality: req.quality,
      outputFormat: req.outputFormat,
      outputDir: req.outputDir,
      status: startImmediately ? 'queued' : 'paused',
      progress: 0,
      speedBytesPerSec: null,
      downloadedBytes: 0,
      totalBytes: null,
      etaSeconds: null,
      filePath: null,
      errorMessage: null,
      errorSuggestion: null,
      canPause: false,
      canResume: !startImmediately,
      resumable: req.resumable,
      createdAt: now,
      updatedAt: now,
    };

    this.items.set(item.id, item);
    upsertQueueItem(item);
    this.emitQueue();

    if (startImmediately) {
      this.schedulePump();
    }

    return item;
  }

  public startItem(id: string): QueueItem | null {
    const item = this.items.get(id);
    if (!item) return null;
    if (item.status === 'downloading' || item.status === 'merging') return item;

    const updated: QueueItem = {
      ...item,
      status: 'queued',
      errorMessage: null,
      errorSuggestion: null,
      canPause: false,
      canResume: false,
      updatedAt: new Date().toISOString(),
    };
    this.items.set(id, updated);
    upsertQueueItem(updated);
    this.emitQueue();
    this.schedulePump();
    return updated;
  }

  public startAllQueued(): void {
    const now = new Date().toISOString();
    for (const [id, item] of this.items.entries()) {
      if (item.status === 'paused' && (item.progress === 0 || item.canResume)) {
        const updated: QueueItem = {
          ...item,
          status: 'queued',
          canResume: false,
          updatedAt: now,
        };
        this.items.set(id, updated);
        upsertQueueItem(updated);
      }
    }
    this.emitQueue();
    this.schedulePump();
  }

  public pauseItem(id: string): QueueItem | null {
    const item = this.items.get(id);
    if (!item) return null;
    const handle = this.activeHandles.get(id);

    if (handle && item.canPause) {
      pauseActiveHandle(handle);
      return item;
    }

    if (item.status === 'queued') {
      const updated: QueueItem = {
        ...item,
        status: 'paused',
        canPause: false,
        canResume: true,
        updatedAt: new Date().toISOString(),
      };
      this.items.set(id, updated);
      upsertQueueItem(updated);
      this.emitQueue();
      return updated;
    }

    return item;
  }

  public resumeItem(id: string): QueueItem | null {
    const item = this.items.get(id);
    if (!item) return null;
    if (item.status !== 'paused' || !item.canResume) {
      return item;
    }

    const updated: QueueItem = {
      ...item,
      status: 'queued',
      canResume: false,
      errorMessage: null,
      errorSuggestion: null,
      updatedAt: new Date().toISOString(),
    };
    this.items.set(id, updated);
    upsertQueueItem(updated);
    this.emitQueue();
    this.schedulePump();
    return updated;
  }

  public cancelItem(id: string): QueueItem | null {
    const item = this.items.get(id);
    if (!item) return null;

    const handle = this.activeHandles.get(id);
    if (handle) {
      cancelActiveHandle(handle);
      return item;
    }

    const updated: QueueItem = {
      ...item,
      status: 'cancelled',
      speedBytesPerSec: null,
      etaSeconds: null,
      canPause: false,
      canResume: false,
      updatedAt: new Date().toISOString(),
    };
    this.items.set(id, updated);
    upsertQueueItem(updated);
    this.recordHistory(updated, 'cancelled');
    this.emitQueue();
    return updated;
  }

  public removeItem(id: string): boolean {
    const handle = this.activeHandles.get(id);
    if (handle) {
      cancelActiveHandle(handle);
      this.activeHandles.delete(id);
    }
    this.items.delete(id);
    const deleted = deleteQueueItem(id);
    this.emitQueue();
    this.schedulePump();
    return deleted;
  }

  public clearFinished(): void {
    for (const [id, item] of this.items.entries()) {
      if (item.status === 'completed' || item.status === 'failed' || item.status === 'cancelled') {
        this.items.delete(id);
      }
    }
    clearFinishedQueueItems();
    this.emitQueue();
  }

  public shutdown(): void {
    for (const handle of this.activeHandles.values()) {
      pauseActiveHandle(handle);
    }
    this.activeHandles.clear();
  }

  private schedulePump(): void {
    if (this.pumpScheduled) return;
    this.pumpScheduled = true;
    setImmediate(() => {
      this.pumpScheduled = false;
      void this.pumpQueue();
    });
  }

  private async pumpQueue(): Promise<void> {
    const settings = loadSettings();
    const maxConcurrent = settings.maxSimultaneousDownloads;

    if (this.activeHandles.size >= maxConcurrent) return;

    const queuedItems = Array.from(this.items.values())
      .filter((item) => item.status === 'queued')
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    for (const next of queuedItems) {
      if (this.activeHandles.size >= maxConcurrent) break;
      if (this.activeHandles.has(next.id)) continue;

      const isResuming = next.progress > 0 && Boolean(next.filePath);
      const starting: QueueItem = {
        ...next,
        status: 'downloading',
        canPause: next.resumable,
        canResume: false,
        updatedAt: new Date().toISOString(),
      };
      this.items.set(next.id, starting);
      upsertQueueItem(starting);
      this.emitQueue();

      const handle = await startDownloadProcess(starting, isResuming, {
        onProgress: (patch) => {
          const cur = this.items.get(next.id);
          if (!cur) return;
          const updated: QueueItem = {
            ...cur,
            ...patch,
            updatedAt: new Date().toISOString(),
          };
          this.items.set(next.id, updated);
          // Avoid disk rewrite on every byte chunk; persist status changes
          if (patch.status && patch.status !== cur.status) {
            upsertQueueItem(updated);
          }
          this.emitQueue();
        },
        onCompleted: (filePath, fileSize) => {
          this.activeHandles.delete(next.id);
          const cur = this.items.get(next.id);
          if (!cur) return;
          const completed: QueueItem = {
            ...cur,
            status: 'completed',
            progress: 100,
            speedBytesPerSec: null,
            etaSeconds: 0,
            filePath,
            totalBytes: fileSize ?? cur.totalBytes,
            downloadedBytes: fileSize ?? cur.downloadedBytes,
            canPause: false,
            canResume: false,
            updatedAt: new Date().toISOString(),
          };
          this.items.set(next.id, completed);
          upsertQueueItem(completed);
          this.recordHistory(completed, 'completed', fileSize);
          this.emitQueue();
          this.emitCompleted(completed);
          this.showSystemNotification(completed);
          this.schedulePump();
        },
        onPaused: (actuallyResumable) => {
          this.activeHandles.delete(next.id);
          const cur = this.items.get(next.id);
          if (!cur) return;
          const paused: QueueItem = {
            ...cur,
            status: actuallyResumable ? 'paused' : 'failed',
            speedBytesPerSec: null,
            etaSeconds: null,
            canPause: false,
            canResume: actuallyResumable,
            resumable: actuallyResumable,
            errorMessage: actuallyResumable
              ? null
              : 'This stream does not support resuming partial downloads.',
            errorSuggestion: actuallyResumable ? null : 'Click Retry to restart from the beginning.',
            updatedAt: new Date().toISOString(),
          };
          this.items.set(next.id, paused);
          upsertQueueItem(paused);
          this.emitQueue();
          this.schedulePump();
        },
        onCancelled: () => {
          this.activeHandles.delete(next.id);
          const cur = this.items.get(next.id);
          if (!cur) return;
          const cancelled: QueueItem = {
            ...cur,
            status: 'cancelled',
            speedBytesPerSec: null,
            etaSeconds: null,
            canPause: false,
            canResume: false,
            updatedAt: new Date().toISOString(),
          };
          this.items.set(next.id, cancelled);
          upsertQueueItem(cancelled);
          this.recordHistory(cancelled, 'cancelled');
          this.emitQueue();
          this.schedulePump();
        },
        onFailed: (message, suggestion) => {
          this.activeHandles.delete(next.id);
          const cur = this.items.get(next.id);
          if (!cur) return;
          const failed: QueueItem = {
            ...cur,
            status: 'failed',
            speedBytesPerSec: null,
            etaSeconds: null,
            canPause: false,
            canResume: false,
            errorMessage: message,
            errorSuggestion: suggestion,
            updatedAt: new Date().toISOString(),
          };
          this.items.set(next.id, failed);
          upsertQueueItem(failed);
          this.recordHistory(failed, 'failed');
          this.emitQueue();
          this.schedulePump();
        },
      });

      if (handle) {
        this.activeHandles.set(next.id, handle);
      }
    }
  }

  private recordHistory(
    item: QueueItem,
    status: HistoryItem['status'],
    fileSize: number | null = item.totalBytes,
  ): void {
    const record: HistoryItem = {
      id: crypto.randomUUID(),
      url: item.url,
      title: item.title,
      thumbnail: item.thumbnail,
      platform: item.platform,
      mediaType: item.mediaType,
      quality: item.mediaType === 'audio' ? 'Audio' : item.quality === 'best' ? 'Best' : `${item.quality}p`,
      outputFormat: item.outputFormat.toUpperCase(),
      filePath: item.filePath,
      fileSize,
      status,
      errorMessage: item.errorMessage,
      createdAt: new Date().toISOString(),
    };
    insertHistoryItem(record);
  }

  private showSystemNotification(item: QueueItem): void {
    const settings = loadSettings();
    if (!settings.notificationsEnabled || !Notification.isSupported()) return;
    try {
      const notif = new Notification({
        title: 'Download Completed',
        body: item.title,
      });
      notif.show();
    } catch (err) {
      logger.warn('queueManager', 'Notification failed', err);
    }
  }

  private emitQueue(): void {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('queue:updated', this.getQueue());
    }
  }

  private emitCompleted(item: QueueItem): void {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('download:completed', item);
    }
  }
}

export const queueManager = new QueueManager();
