import { app } from 'electron';
import type { UpdateCheckResult } from '../../src/types/ipc';
import { logger } from '../utils/logger';

function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

export async function checkAppUpdates(): Promise<UpdateCheckResult> {
  const currentVersion = app.getVersion();
  const checkedAt = new Date().toISOString();

  // Check configurable update feed URL if provided, otherwise report current local version cleanly
  const feedUrl = process.env.LINKFLOW_UPDATE_FEED_URL;
  if (!feedUrl) {
    return {
      currentVersion,
      latestVersion: currentVersion,
      updateAvailable: false,
      releaseUrl: null,
      checkedAt,
      notes: 'You are running the latest installed build of LinkFlow Downloader.',
    };
  }

  try {
    const res = await fetch(feedUrl, {
      headers: { 'User-Agent': `LinkFlow-Downloader/${currentVersion}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as { version?: string; releaseUrl?: string; notes?: string };
    const latestVersion = data.version?.trim() || currentVersion;
    return {
      currentVersion,
      latestVersion,
      updateAvailable: compareSemver(latestVersion, currentVersion) > 0,
      releaseUrl: data.releaseUrl || null,
      checkedAt,
      notes: data.notes,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to reach update server';
    logger.warn('updater', 'App update check failed', { error: msg });
    return {
      currentVersion,
      latestVersion: null,
      updateAvailable: false,
      releaseUrl: null,
      checkedAt,
      error: msg,
    };
  }
}
