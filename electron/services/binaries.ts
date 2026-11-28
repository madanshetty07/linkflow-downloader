import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { app } from 'electron';
import type { BinaryInfo, DependencyStatus, YtDlpUpdateResult } from '../../src/types/ipc';
import { logger } from '../utils/logger';

const execFileAsync = promisify(execFile);

interface ResolvedBinary {
  path: string | null;
  source: 'userData' | 'bundled' | 'system' | 'missing';
}

function getUserBinDir(): string {
  return path.join(app.getPath('userData'), 'bin');
}

function getBundledBinDir(): string {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'bin');
  }
  return path.join(app.getAppPath(), 'resources', 'bin');
}

async function findOnSystemPath(exeName: string): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync('where.exe', [exeName], {
      timeout: 3000,
      windowsHide: true,
    });
    const first = stdout
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find(Boolean);
    if (first && fs.existsSync(first)) {
      return first;
    }
  } catch {
    // Not on PATH
  }
  return null;
}

export async function resolveBinary(exeName: 'yt-dlp.exe' | 'ffmpeg.exe' | 'ffprobe.exe'): Promise<ResolvedBinary> {
  if (exeName === 'yt-dlp.exe') {
    const userPath = path.join(getUserBinDir(), exeName);
    if (fs.existsSync(userPath)) {
      return { path: userPath, source: 'userData' };
    }
  }

  const bundledPath = path.join(getBundledBinDir(), exeName);
  if (fs.existsSync(bundledPath)) {
    return { path: bundledPath, source: 'bundled' };
  }

  const systemPath = await findOnSystemPath(exeName);
  if (systemPath) {
    return { path: systemPath, source: 'system' };
  }

  return { path: null, source: 'missing' };
}

async function inspectYtDlp(): Promise<BinaryInfo> {
  const resolved = await resolveBinary('yt-dlp.exe');
  if (!resolved.path) {
    return {
      installed: false,
      version: null,
      path: null,
      source: 'missing',
      error: 'yt-dlp executable was not found in bundled resources or system PATH.',
    };
  }
  try {
    const { stdout } = await execFileAsync(resolved.path, ['--version'], {
      timeout: 20000,
      windowsHide: true,
    });
    return {
      installed: true,
      version: stdout.trim().split(/\r?\n/)[0] || null,
      path: resolved.path,
      source: resolved.source,
    };
  } catch (err) {
    return {
      installed: false,
      version: null,
      path: resolved.path,
      source: resolved.source,
      error: err instanceof Error ? err.message : 'Failed to execute yt-dlp.exe',
    };
  }
}

async function inspectFfmpegTool(exeName: 'ffmpeg.exe' | 'ffprobe.exe'): Promise<BinaryInfo> {
  const resolved = await resolveBinary(exeName);
  if (!resolved.path) {
    return {
      installed: false,
      version: null,
      path: null,
      source: 'missing',
      error: `${exeName} was not found in bundled resources or system PATH.`,
    };
  }
  try {
    const { stdout } = await execFileAsync(resolved.path, ['-version'], {
      timeout: 15000,
      windowsHide: true,
    });
    const firstLine = stdout.trim().split(/\r?\n/)[0] || '';
    const match = firstLine.match(/version\s+([^\s]+)/i);
    return {
      installed: true,
      version: match ? match[1] : firstLine.slice(0, 48) || 'installed',
      path: resolved.path,
      source: resolved.source === 'userData' ? 'bundled' : resolved.source,
    };
  } catch (err) {
    return {
      installed: false,
      version: null,
      path: resolved.path,
      source: resolved.source === 'userData' ? 'bundled' : resolved.source,
      error: err instanceof Error ? err.message : `Failed to execute ${exeName}`,
    };
  }
}

export async function getDependencyStatus(): Promise<DependencyStatus> {
  const [ytDlp, ffmpeg, ffprobe] = await Promise.all([
    inspectYtDlp(),
    inspectFfmpegTool('ffmpeg.exe'),
    inspectFfmpegTool('ffprobe.exe'),
  ]);
  return {
    ytDlp,
    ffmpeg,
    ffprobe,
    lastCheckedAt: new Date().toISOString(),
  };
}

export async function updateYtDlp(): Promise<YtDlpUpdateResult> {
  const current = await inspectYtDlp();
  const previousVersion = current.version;

  try {
    logger.info('binaries', 'Checking latest yt-dlp release from GitHub');
    const releaseRes = await fetch('https://api.github.com/repos/yt-dlp/yt-dlp/releases/latest', {
      headers: {
        'User-Agent': 'LinkFlow-Downloader/1.0',
        Accept: 'application/vnd.github+json',
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!releaseRes.ok) {
      throw new Error(`GitHub API responded with HTTP ${releaseRes.status}`);
    }

    const release = (await releaseRes.json()) as {
      tag_name?: string;
      assets?: Array<{ name: string; browser_download_url: string }>;
    };

    const latestVersion = release.tag_name?.trim() || null;
    if (latestVersion && previousVersion && latestVersion === previousVersion) {
      return {
        updated: false,
        previousVersion,
        newVersion: previousVersion,
        sha256Verified: true,
        message: `yt-dlp is already up to date (${previousVersion}).`,
      };
    }

    const exeAsset = release.assets?.find((a) => a.name === 'yt-dlp.exe');
    const sumsAsset = release.assets?.find((a) => a.name === 'SHA2-256SUMS');

    if (!exeAsset || !sumsAsset) {
      throw new Error('Latest release is missing yt-dlp.exe or SHA2-256SUMS asset.');
    }

    const sumsRes = await fetch(sumsAsset.browser_download_url, {
      headers: { 'User-Agent': 'LinkFlow-Downloader/1.0' },
      signal: AbortSignal.timeout(15000),
    });
    if (!sumsRes.ok) {
      throw new Error(`Failed to fetch SHA2-256SUMS (HTTP ${sumsRes.status}).`);
    }
    const sumsText = await sumsRes.text();
    const sumLine = sumsText
      .split(/\r?\n/)
      .find((line) => /\syt-dlp\.exe$/i.test(line.trim()));
    if (!sumLine) {
      throw new Error('Could not find yt-dlp.exe checksum in SHA2-256SUMS.');
    }
    const expectedHash = sumLine.trim().split(/\s+/)[0].toLowerCase();

    const binRes = await fetch(exeAsset.browser_download_url, {
      headers: { 'User-Agent': 'LinkFlow-Downloader/1.0' },
      signal: AbortSignal.timeout(120000),
    });
    if (!binRes.ok) {
      throw new Error(`Failed to download yt-dlp.exe (HTTP ${binRes.status}).`);
    }
    const arrayBuffer = await binRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const actualHash = crypto.createHash('sha256').update(buffer).digest('hex').toLowerCase();
    if (actualHash !== expectedHash) {
      throw new Error('SHA-256 integrity verification failed for downloaded yt-dlp.exe.');
    }

    const userBinDir = getUserBinDir();
    fs.mkdirSync(userBinDir, { recursive: true });
    const tmpPath = path.join(userBinDir, 'yt-dlp.exe.tmp');
    const finalPath = path.join(userBinDir, 'yt-dlp.exe');

    fs.writeFileSync(tmpPath, buffer);
    const { stdout } = await execFileAsync(tmpPath, ['--version'], {
      timeout: 20000,
      windowsHide: true,
    });
    const verifiedVersion = stdout.trim().split(/\r?\n/)[0] || latestVersion;
    fs.renameSync(tmpPath, finalPath);

    logger.info('binaries', 'Updated yt-dlp successfully', {
      previousVersion,
      newVersion: verifiedVersion,
    });

    return {
      updated: true,
      previousVersion,
      newVersion: verifiedVersion,
      sha256Verified: true,
      message: `yt-dlp updated to ${verifiedVersion} (SHA-256 verified).`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown update failure';
    logger.error('binaries', 'yt-dlp update failed', { error: msg });
    return {
      updated: false,
      previousVersion,
      newVersion: null,
      sha256Verified: false,
      message: `Update failed: ${msg}`,
    };
  }
}
