import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';
import initSqlJs, { type Database } from 'sql.js';
import type { AppSettings, HistoryItem, QueueItem } from '../../src/types/ipc';
import { logger } from '../utils/logger';

let db: Database | null = null;
let dbFilePath = '';

export function getDefaultSettings(): AppSettings {
  return {
    defaultDownloadDir: app.getPath('downloads'),
    defaultVideoQuality: '1080',
    defaultVideoFormat: 'mp4',
    defaultAudioFormat: 'mp3',
    maxSimultaneousDownloads: 2,
    theme: 'dark',
    clipboardAutoDetect: false,
    notificationsEnabled: true,
    autoCheckUpdates: true,
  };
}

function persistDatabase(): void {
  if (!db || !dbFilePath) return;
  try {
    const data = db.export();
    const tmpPath = `${dbFilePath}.tmp`;
    fs.writeFileSync(tmpPath, Buffer.from(data));
    fs.renameSync(tmpPath, dbFilePath);
  } catch (err) {
    logger.error('database', 'Failed to persist SQLite database', err);
  }
}

export async function initDatabase(): Promise<void> {
  if (db) return;

  const userDataDir = app.getPath('userData');
  fs.mkdirSync(userDataDir, { recursive: true });
  dbFilePath = path.join(userDataDir, 'linkflow.db');

  const wasmPath = path.join(__dirname, 'sql-wasm.wasm');
  const SQL = await initSqlJs({
    locateFile: () => wasmPath,
  });

  if (fs.existsSync(dbFilePath)) {
    const fileBuffer = fs.readFileSync(dbFilePath);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS queue_items (
      id TEXT PRIMARY KEY,
      url TEXT NOT NULL,
      title TEXT NOT NULL,
      thumbnail TEXT,
      platform TEXT NOT NULL,
      duration REAL,
      media_type TEXT NOT NULL,
      quality TEXT NOT NULL,
      output_format TEXT NOT NULL,
      output_dir TEXT NOT NULL,
      status TEXT NOT NULL,
      progress REAL NOT NULL DEFAULT 0,
      speed_bytes_per_sec REAL,
      downloaded_bytes INTEGER NOT NULL DEFAULT 0,
      total_bytes INTEGER,
      eta_seconds REAL,
      file_path TEXT,
      error_message TEXT,
      error_suggestion TEXT,
      can_pause INTEGER NOT NULL DEFAULT 0,
      can_resume INTEGER NOT NULL DEFAULT 0,
      resumable INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS history_items (
      id TEXT PRIMARY KEY,
      url TEXT NOT NULL,
      title TEXT NOT NULL,
      thumbnail TEXT,
      platform TEXT NOT NULL,
      media_type TEXT NOT NULL,
      quality TEXT NOT NULL,
      output_format TEXT NOT NULL,
      file_path TEXT,
      file_size INTEGER,
      status TEXT NOT NULL,
      error_message TEXT,
      created_at TEXT NOT NULL
    );
  `);

  // Reconcile any active statuses left from an unclean shutdown
  db.run(`
    UPDATE queue_items
    SET
      status = CASE WHEN resumable = 1 THEN 'paused' ELSE 'failed' END,
      can_pause = 0,
      can_resume = CASE WHEN resumable = 1 THEN 1 ELSE 0 END,
      speed_bytes_per_sec = NULL,
      eta_seconds = NULL,
      error_message = CASE WHEN resumable = 1 THEN NULL ELSE 'Download was interrupted when the application closed.' END,
      error_suggestion = CASE WHEN resumable = 1 THEN NULL ELSE 'Click Retry or re-download from Home.' END,
      updated_at = '${new Date().toISOString()}'
    WHERE status IN ('downloading', 'analyzing', 'merging');
  `);

  persistDatabase();
  logger.info('database', 'SQLite database initialized', { dbFilePath });
}

function getDb(): Database {
  if (!db) {
    throw new Error('Database not initialized.');
  }
  return db;
}

export function loadSettings(): AppSettings {
  const defaults = getDefaultSettings();
  const database = getDb();
  const stmt = database.prepare('SELECT key, value FROM settings');
  const merged: Record<string, unknown> = { ...defaults };

  while (stmt.step()) {
    const row = stmt.getAsObject() as { key: string; value: string };
    try {
      merged[row.key] = JSON.parse(row.value);
    } catch {
      // ignore malformed value
    }
  }
  stmt.free();

  return {
    defaultDownloadDir:
      typeof merged.defaultDownloadDir === 'string' && merged.defaultDownloadDir.trim()
        ? merged.defaultDownloadDir
        : defaults.defaultDownloadDir,
    defaultVideoQuality: (merged.defaultVideoQuality as AppSettings['defaultVideoQuality']) || defaults.defaultVideoQuality,
    defaultVideoFormat: (merged.defaultVideoFormat as AppSettings['defaultVideoFormat']) || defaults.defaultVideoFormat,
    defaultAudioFormat: (merged.defaultAudioFormat as AppSettings['defaultAudioFormat']) || defaults.defaultAudioFormat,
    maxSimultaneousDownloads:
      typeof merged.maxSimultaneousDownloads === 'number'
        ? Math.min(5, Math.max(1, Math.round(merged.maxSimultaneousDownloads)))
        : defaults.maxSimultaneousDownloads,
    theme: (merged.theme as AppSettings['theme']) || defaults.theme,
    clipboardAutoDetect: Boolean(merged.clipboardAutoDetect),
    notificationsEnabled:
      typeof merged.notificationsEnabled === 'boolean' ? merged.notificationsEnabled : defaults.notificationsEnabled,
    autoCheckUpdates:
      typeof merged.autoCheckUpdates === 'boolean' ? merged.autoCheckUpdates : defaults.autoCheckUpdates,
  };
}

export function saveSettings(partial: Partial<AppSettings>): AppSettings {
  const current = loadSettings();
  const next: AppSettings = {
    ...current,
    ...partial,
  };
  if (typeof next.maxSimultaneousDownloads === 'number') {
    next.maxSimultaneousDownloads = Math.min(5, Math.max(1, Math.round(next.maxSimultaneousDownloads)));
  }

  const database = getDb();
  const stmt = database.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(next)) {
    stmt.run([k, JSON.stringify(v)]);
  }
  stmt.free();
  persistDatabase();
  return next;
}

function rowToQueueItem(row: Record<string, unknown>): QueueItem {
  return {
    id: String(row.id),
    url: String(row.url),
    title: String(row.title),
    thumbnail: row.thumbnail ? String(row.thumbnail) : null,
    platform: String(row.platform),
    duration: typeof row.duration === 'number' ? row.duration : null,
    mediaType: row.media_type as QueueItem['mediaType'],
    quality: row.quality as QueueItem['quality'],
    outputFormat: row.output_format as QueueItem['outputFormat'],
    outputDir: String(row.output_dir),
    status: row.status as QueueItem['status'],
    progress: Number(row.progress ?? 0),
    speedBytesPerSec: typeof row.speed_bytes_per_sec === 'number' ? row.speed_bytes_per_sec : null,
    downloadedBytes: Number(row.downloaded_bytes ?? 0),
    totalBytes: typeof row.total_bytes === 'number' ? row.total_bytes : null,
    etaSeconds: typeof row.eta_seconds === 'number' ? row.eta_seconds : null,
    filePath: row.file_path ? String(row.file_path) : null,
    errorMessage: row.error_message ? String(row.error_message) : null,
    errorSuggestion: row.error_suggestion ? String(row.error_suggestion) : null,
    canPause: Boolean(row.can_pause),
    canResume: Boolean(row.can_resume),
    resumable: Boolean(row.resumable),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function listQueueItems(): QueueItem[] {
  const database = getDb();
  const stmt = database.prepare('SELECT * FROM queue_items ORDER BY created_at DESC');
  const items: QueueItem[] = [];
  while (stmt.step()) {
    items.push(rowToQueueItem(stmt.getAsObject()));
  }
  stmt.free();
  return items;
}

export function upsertQueueItem(item: QueueItem): void {
  const database = getDb();
  const stmt = database.prepare(`
    INSERT OR REPLACE INTO queue_items (
      id, url, title, thumbnail, platform, duration, media_type, quality, output_format,
      output_dir, status, progress, speed_bytes_per_sec, downloaded_bytes, total_bytes,
      eta_seconds, file_path, error_message, error_suggestion, can_pause, can_resume,
      resumable, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run([
    item.id,
    item.url,
    item.title,
    item.thumbnail,
    item.platform,
    item.duration,
    item.mediaType,
    item.quality,
    item.outputFormat,
    item.outputDir,
    item.status,
    item.progress,
    item.speedBytesPerSec,
    item.downloadedBytes,
    item.totalBytes,
    item.etaSeconds,
    item.filePath,
    item.errorMessage,
    item.errorSuggestion,
    item.canPause ? 1 : 0,
    item.canResume ? 1 : 0,
    item.resumable ? 1 : 0,
    item.createdAt,
    item.updatedAt,
  ]);
  stmt.free();
  persistDatabase();
}

export function deleteQueueItem(id: string): boolean {
  const database = getDb();
  database.run('DELETE FROM queue_items WHERE id = ?', [id]);
  const changed = database.getRowsModified() > 0;
  if (changed) persistDatabase();
  return changed;
}

export function clearFinishedQueueItems(): void {
  const database = getDb();
  database.run("DELETE FROM queue_items WHERE status IN ('completed', 'failed', 'cancelled')");
  persistDatabase();
}

export function insertHistoryItem(item: HistoryItem): void {
  const database = getDb();
  const stmt = database.prepare(`
    INSERT OR REPLACE INTO history_items (
      id, url, title, thumbnail, platform, media_type, quality, output_format,
      file_path, file_size, status, error_message, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run([
    item.id,
    item.url,
    item.title,
    item.thumbnail,
    item.platform,
    item.mediaType,
    item.quality,
    item.outputFormat,
    item.filePath,
    item.fileSize,
    item.status,
    item.errorMessage,
    item.createdAt,
  ]);
  stmt.free();
  persistDatabase();
}

export function listHistoryItems(): HistoryItem[] {
  const database = getDb();
  const stmt = database.prepare('SELECT * FROM history_items ORDER BY created_at DESC');
  const items: HistoryItem[] = [];
  while (stmt.step()) {
    const row = stmt.getAsObject() as Record<string, unknown>;
    items.push({
      id: String(row.id),
      url: String(row.url),
      title: String(row.title),
      thumbnail: row.thumbnail ? String(row.thumbnail) : null,
      platform: String(row.platform),
      mediaType: row.media_type as HistoryItem['mediaType'],
      quality: String(row.quality),
      outputFormat: String(row.output_format),
      filePath: row.file_path ? String(row.file_path) : null,
      fileSize: typeof row.file_size === 'number' ? row.file_size : null,
      status: row.status as HistoryItem['status'],
      errorMessage: row.error_message ? String(row.error_message) : null,
      createdAt: String(row.created_at),
    });
  }
  stmt.free();
  return items;
}

export function deleteHistoryItem(id: string): boolean {
  const database = getDb();
  database.run('DELETE FROM history_items WHERE id = ?', [id]);
  const changed = database.getRowsModified() > 0;
  if (changed) persistDatabase();
  return changed;
}

export function clearAllHistory(): void {
  const database = getDb();
  database.run('DELETE FROM history_items');
  persistDatabase();
}

export function isKnownOutputPath(targetPath: string): boolean {
  const normalized = path.resolve(targetPath).toLowerCase();
  const database = getDb();
  const stmt1 = database.prepare('SELECT file_path FROM queue_items WHERE file_path IS NOT NULL');
  while (stmt1.step()) {
    const p = stmt1.getAsObject().file_path;
    if (typeof p === 'string' && path.resolve(p).toLowerCase() === normalized) {
      stmt1.free();
      return true;
    }
  }
  stmt1.free();

  const stmt2 = database.prepare('SELECT file_path FROM history_items WHERE file_path IS NOT NULL');
  while (stmt2.step()) {
    const p = stmt2.getAsObject().file_path;
    if (typeof p === 'string' && path.resolve(p).toLowerCase() === normalized) {
      stmt2.free();
      return true;
    }
  }
  stmt2.free();
  return false;
}
