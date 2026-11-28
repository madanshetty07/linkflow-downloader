import { type ChildProcess, execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { QueueItem } from '../../src/types/ipc';
import { logger } from '../utils/logger';
import { resolveBinary } from './binaries';
import { classifyDownloadError } from './errors';
import { checkDiskSpace, resolveUniqueFilePath, validateOutputDirectory, validateVideoUrl } from './security';
import { buildDownloadArgs } from './ytdlpArgs';

export interface ActiveDownloadHandle {
  itemId: string;
  process: ChildProcess;
  action: 'running' | 'pausing' | 'cancelling';
  targetTemplateBase: string;
  expectedFinalExt: string;
}

export interface DownloadCallbacks {
  onProgress: (patch: Partial<QueueItem>) => void;
  onCompleted: (filePath: string, fileSize: number | null) => void;
  onPaused: (resumable: boolean) => void;
  onCancelled: () => void;
  onFailed: (message: string, suggestion: string) => void;
}

function killProcessTreeWindows(pid: number | undefined): void {
  if (!pid) return;
  execFile('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true }, () => {
    // Best-effort process tree termination
  });
}

function parseProgressLine(line: string): Partial<QueueItem> | null {
  // Format: __LF_PROG__:percent|downloaded|total|total_est|speed|eta|status
  if (!line.startsWith('__LF_PROG__:')) return null;
  const payload = line.slice('__LF_PROG__:'.length).trim();
  const parts = payload.split('|');
  if (parts.length < 7) return null;

  const [pctRaw, dlRaw, totalRaw, estRaw, speedRaw, etaRaw, statusRaw] = parts;
  const pctNum = parseFloat(pctRaw.replace('%', '').trim());
  const downloaded = parseNumberOrNull(dlRaw);
  const total = parseNumberOrNull(totalRaw) ?? parseNumberOrNull(estRaw);
  const speed = parseNumberOrNull(speedRaw);
  const eta = parseNumberOrNull(etaRaw);

  let progress = Number.isFinite(pctNum) ? Math.min(100, Math.max(0, pctNum)) : undefined;
  if (progress === undefined && downloaded !== null && total && total > 0) {
    progress = Math.min(100, Math.max(0, (downloaded / total) * 100));
  }

  const patch: Partial<QueueItem> = {};
  if (progress !== undefined) patch.progress = Number(progress.toFixed(1));
  if (downloaded !== null) patch.downloadedBytes = Math.round(downloaded);
  if (total !== null) patch.totalBytes = Math.round(total);
  if (speed !== null) patch.speedBytesPerSec = speed;
  if (eta !== null) patch.etaSeconds = Math.round(eta);
  if (statusRaw === 'finished') {
    patch.progress = 100;
    patch.speedBytesPerSec = null;
    patch.etaSeconds = 0;
  }

  return patch;
}

function parseNumberOrNull(val: string): number | null {
  const cleaned = val.trim();
  if (!cleaned || cleaned === 'NA' || cleaned === 'None' || cleaned === 'unknown') {
    return null;
  }
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function findPartFiles(baseNoExt: string): string[] {
  const dir = path.dirname(baseNoExt);
  const prefix = path.basename(baseNoExt);
  try {
    const entries = fs.readdirSync(dir);
    return entries
      .filter((name) => name.startsWith(prefix) && (name.endsWith('.part') || name.endsWith('.ytdl')))
      .map((name) => path.join(dir, name));
  } catch {
    return [];
  }
}

function cleanupPartFiles(baseNoExt: string): void {
  for (const file of findPartFiles(baseNoExt)) {
    try {
      fs.unlinkSync(file);
    } catch {
      // ignore cleanup failures
    }
  }
}

export async function startDownloadProcess(
  item: QueueItem,
  isResuming: boolean,
  callbacks: DownloadCallbacks,
): Promise<ActiveDownloadHandle | null> {
  const urlValidation = validateVideoUrl(item.url);
  if (!urlValidation.valid || !urlValidation.normalizedUrl) {
    callbacks.onFailed(
      urlValidation.errorMessage || 'Invalid video URL.',
      urlValidation.suggestion || 'Verify the URL and try again.',
    );
    return null;
  }

  const dirValidation = validateOutputDirectory(item.outputDir);
  if (!dirValidation.valid || !dirValidation.resolvedPath) {
    callbacks.onFailed(
      dirValidation.errorMessage || 'Invalid download directory.',
      dirValidation.suggestion || 'Choose a valid folder in Settings.',
    );
    return null;
  }

  const spaceCheck = checkDiskSpace(dirValidation.resolvedPath, item.totalBytes);
  if (!spaceCheck.ok) {
    callbacks.onFailed(
      spaceCheck.errorMessage || 'Insufficient disk space.',
      spaceCheck.suggestion || 'Free up space or pick another drive.',
    );
    return null;
  }

  const ytDlp = await resolveBinary('yt-dlp.exe');
  if (!ytDlp.path) {
    callbacks.onFailed(
      'yt-dlp executable is missing.',
      'Open Settings -> Dependencies to inspect or restore yt-dlp.',
    );
    return null;
  }

  const ffmpeg = await resolveBinary('ffmpeg.exe');
  const hasFfmpeg = Boolean(ffmpeg.path);

  if ((item.mediaType === 'audio' && item.outputFormat !== 'm4a' && !hasFfmpeg) || (!hasFfmpeg && item.outputFormat === 'mkv')) {
    callbacks.onFailed(
      'FFmpeg is required for this format conversion or container.',
      'Ensure FFmpeg is installed in Dependencies or select a native MP4 stream.',
    );
    return null;
  }

  // Determine target output template (preserve existing base name when resuming so .part matches!)
  let targetFilePath = item.filePath;
  if (!isResuming || !targetFilePath) {
    targetFilePath = resolveUniqueFilePath(dirValidation.resolvedPath, item.title, item.outputFormat);
  }
  const parsedTarget = path.parse(targetFilePath);
  const baseNoExt = path.join(parsedTarget.dir, parsedTarget.name);
  const outputTemplate = `${baseNoExt}.%(ext)s`;

  const args = buildDownloadArgs({
    normalizedUrl: urlValidation.normalizedUrl,
    outputTemplate,
    item,
    ffmpegDir: ffmpeg.path ? path.dirname(ffmpeg.path) : null,
  });

  logger.info('downloader', 'Spawning yt-dlp', { id: item.id, isResuming, targetFilePath });

  const child = spawn(ytDlp.path, args, {
    windowsHide: true,
    shell: false,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const handle: ActiveDownloadHandle = {
    itemId: item.id,
    process: child,
    action: 'running',
    targetTemplateBase: baseNoExt,
    expectedFinalExt: item.outputFormat,
  };

  callbacks.onProgress({
    status: 'downloading',
    filePath: targetFilePath,
    canPause: item.resumable,
    canResume: false,
    errorMessage: null,
    errorSuggestion: null,
  });

  let printedFinalPath: string | null = null;
  let stdoutRemainder = '';
  const stderrChunks: string[] = [];

  child.stdout?.on('data', (chunk: Buffer) => {
    stdoutRemainder += chunk.toString('utf8');
    const lines = stdoutRemainder.split(/\r?\n/);
    stdoutRemainder = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      if (line.startsWith('__LF_FINAL__:')) {
        printedFinalPath = line.slice('__LF_FINAL__:'.length).trim();
        continue;
      }

      const progressPatch = parseProgressLine(line);
      if (progressPatch) {
        callbacks.onProgress(progressPatch);
        continue;
      }

      if (line.includes('[Merger]') || line.includes('[ExtractAudio]') || line.includes('[Fixup')) {
        callbacks.onProgress({
          status: 'merging',
          canPause: false,
          canResume: false,
          speedBytesPerSec: null,
          etaSeconds: null,
        });
      }
    }
  });

  child.stderr?.on('data', (chunk: Buffer) => {
    const text = chunk.toString('utf8');
    stderrChunks.push(text);
    if (stderrChunks.length > 50) {
      stderrChunks.shift();
    }
  });

  child.on('error', (err) => {
    logger.error('downloader', 'Child process error', { id: item.id, error: err.message });
    const classified = classifyDownloadError(err.message);
    callbacks.onFailed(classified.message, classified.suggestion);
  });

  child.on('close', (code) => {
    if (handle.action === 'pausing') {
      const parts = findPartFiles(baseNoExt);
      const actuallyResumable = item.resumable && parts.length > 0;
      logger.info('downloader', 'Download paused', { id: item.id, actuallyResumable });
      callbacks.onPaused(actuallyResumable);
      return;
    }

    if (handle.action === 'cancelling') {
      cleanupPartFiles(baseNoExt);
      logger.info('downloader', 'Download cancelled', { id: item.id });
      callbacks.onCancelled();
      return;
    }

    if (code === 0) {
      let finalPath = printedFinalPath;
      if (!finalPath || !fs.existsSync(finalPath)) {
        const expected = `${baseNoExt}.${item.outputFormat}`;
        if (fs.existsSync(expected)) {
          finalPath = expected;
        } else {
          // Search directory for matching baseNoExt file
          const dir = path.dirname(baseNoExt);
          const prefix = path.basename(baseNoExt);
          try {
            const match = fs
              .readdirSync(dir)
              .find((n) => n.startsWith(prefix) && !n.endsWith('.part') && !n.endsWith('.ytdl'));
            if (match) finalPath = path.join(dir, match);
          } catch {
            // ignore
          }
        }
      }

      let finalSize: number | null = null;
      if (finalPath && fs.existsSync(finalPath)) {
        try {
          finalSize = fs.statSync(finalPath).size;
        } catch {
          finalSize = null;
        }
      }

      logger.info('downloader', 'Download completed', { id: item.id, finalPath, finalSize });
      callbacks.onCompleted(finalPath || targetFilePath, finalSize);
      return;
    }

    const stderrText = stderrChunks.join('\n');
    const classified = classifyDownloadError(stderrText, `yt-dlp exited with code ${code ?? 'unknown'}`);
    logger.warn('downloader', 'Download failed', { id: item.id, code: classified.code, stderr: stderrText.slice(-400) });
    callbacks.onFailed(classified.message, classified.suggestion);
  });

  return handle;
}

export function pauseActiveHandle(handle: ActiveDownloadHandle): void {
  handle.action = 'pausing';
  killProcessTreeWindows(handle.process.pid);
}

export function cancelActiveHandle(handle: ActiveDownloadHandle): void {
  handle.action = 'cancelling';
  killProcessTreeWindows(handle.process.pid);
}
