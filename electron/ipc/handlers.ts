import fs from 'node:fs';
import path from 'node:path';
import { app, type BrowserWindow, clipboard, dialog, ipcMain, shell } from 'electron';
import type { AppSettings, DownloadRequest } from '../../src/types/ipc';
import { logger } from '../utils/logger';
import { analyzeVideoUrl } from '../services/analyzer';
import { getDependencyStatus, updateYtDlp } from '../services/binaries';
import {
  clearAllHistory,
  deleteHistoryItem,
  isKnownOutputPath,
  listHistoryItems,
  loadSettings,
  saveSettings,
} from '../services/database';
import { queueManager } from '../services/queueManager';
import { isAllowedExternalUrl, validateOutputDirectory, validateVideoUrl } from '../services/security';
import { checkAppUpdates } from '../services/updater';

export function registerIpcHandlers(getMainWindow: () => BrowserWindow | null): void {
  ipcMain.handle('app:getInfo', () => ({
    name: 'LinkFlow Downloader',
    version: app.getVersion(),
    electronVersion: process.versions.electron,
    chromeVersion: process.versions.chrome,
    nodeVersion: process.versions.node,
    platform: process.platform,
    arch: process.arch,
    userDataPath: app.getPath('userData'),
  }));

  ipcMain.handle('window:minimize', () => {
    getMainWindow()?.minimize();
  });

  ipcMain.handle('window:maximizeToggle', () => {
    const win = getMainWindow();
    if (!win) return false;
    if (win.isMaximized()) {
      win.unmaximize();
      return false;
    }
    win.maximize();
    return true;
  });

  ipcMain.handle('window:close', () => {
    getMainWindow()?.close();
  });

  ipcMain.handle('window:isMaximized', () => {
    return getMainWindow()?.isMaximized() ?? false;
  });

  ipcMain.handle('window:setTitleBarTheme', (_event, resolvedTheme: 'dark' | 'light') => {
    const win = getMainWindow();
    if (!win || win.isDestroyed()) return;
    if (typeof win.setTitleBarOverlay === 'function') {
      try {
        win.setTitleBarOverlay(
          resolvedTheme === 'dark'
            ? { color: '#101114', symbolColor: '#F5F5F7', height: 40 }
            : { color: '#F4F5F8', symbolColor: '#111827', height: 40 },
        );
      } catch {
        // Ignore on platforms that don't support overlay
      }
    }
  });

  ipcMain.handle('app:openExternal', async (_event, url: string) => {
    if (typeof url === 'string' && isAllowedExternalUrl(url)) {
      await shell.openExternal(url);
    }
  });

  ipcMain.handle('deps:getStatus', async () => {
    return getDependencyStatus();
  });

  ipcMain.handle('deps:updateYtDlp', async () => {
    return updateYtDlp();
  });

  ipcMain.handle('app:checkUpdates', async () => {
    return checkAppUpdates();
  });

  ipcMain.handle('video:analyze', async (_event, rawUrl: string) => {
    if (typeof rawUrl !== 'string') {
      throw new Error('URL must be a string.');
    }
    return analyzeVideoUrl(rawUrl);
  });

  ipcMain.handle('queue:enqueue', async (_event, req: DownloadRequest, startImmediately = true) => {
    const urlCheck = validateVideoUrl(req.url);
    if (!urlCheck.valid || !urlCheck.normalizedUrl) {
      throw new Error(urlCheck.errorMessage || 'Invalid URL.');
    }
    const dirCheck = validateOutputDirectory(req.outputDir);
    if (!dirCheck.valid || !dirCheck.resolvedPath) {
      throw new Error(dirCheck.errorMessage || 'Invalid download directory.');
    }

    return queueManager.enqueue(
      {
        ...req,
        url: urlCheck.normalizedUrl,
        outputDir: dirCheck.resolvedPath,
      },
      Boolean(startImmediately),
    );
  });

  ipcMain.handle('queue:startItem', (_event, id: string) => {
    return typeof id === 'string' ? queueManager.startItem(id) : null;
  });

  ipcMain.handle('queue:startAll', () => {
    queueManager.startAllQueued();
  });

  ipcMain.handle('queue:pause', (_event, id: string) => {
    return typeof id === 'string' ? queueManager.pauseItem(id) : null;
  });

  ipcMain.handle('queue:resume', (_event, id: string) => {
    return typeof id === 'string' ? queueManager.resumeItem(id) : null;
  });

  ipcMain.handle('queue:cancel', (_event, id: string) => {
    return typeof id === 'string' ? queueManager.cancelItem(id) : null;
  });

  ipcMain.handle('queue:remove', (_event, id: string) => {
    return typeof id === 'string' ? queueManager.removeItem(id) : false;
  });

  ipcMain.handle('queue:clearFinished', () => {
    queueManager.clearFinished();
  });

  ipcMain.handle('queue:list', () => {
    return queueManager.getQueue();
  });

  ipcMain.handle('history:list', () => {
    return listHistoryItems();
  });

  ipcMain.handle('history:remove', (_event, id: string) => {
    return typeof id === 'string' ? deleteHistoryItem(id) : false;
  });

  ipcMain.handle('history:clear', () => {
    clearAllHistory();
  });

  ipcMain.handle('fs:selectFolder', async (_event, currentDir?: string) => {
    const win = getMainWindow();
    const defaultPath =
      typeof currentDir === 'string' && fs.existsSync(currentDir)
        ? currentDir
        : loadSettings().defaultDownloadDir;

    const options = {
      title: 'Select Download Folder',
      defaultPath,
      properties: ['openDirectory', 'createDirectory'] as Array<'openDirectory' | 'createDirectory'>,
    };
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options);

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    const picked = result.filePaths[0];
    const check = validateOutputDirectory(picked);
    if (!check.valid || !check.resolvedPath) {
      throw new Error(check.errorMessage || 'Selected folder cannot be used.');
    }
    return check.resolvedPath;
  });

  ipcMain.handle('fs:openFile', async (_event, filePath: string) => {
    if (typeof filePath !== 'string' || !filePath.trim()) {
      return { ok: false, error: 'No file path provided.' };
    }
    const resolved = path.resolve(filePath);
    if (!isKnownOutputPath(resolved)) {
      logger.warn('ipc', 'Blocked attempt to open untracked file path', { resolved });
      return { ok: false, error: 'For security, only files downloaded by LinkFlow can be opened directly.' };
    }
    if (!fs.existsSync(resolved)) {
      return { ok: false, error: 'The downloaded file no longer exists at this location.' };
    }
    const errStr = await shell.openPath(resolved);
    if (errStr) {
      return { ok: false, error: errStr };
    }
    return { ok: true };
  });

  ipcMain.handle('fs:openFolder', async (_event, filePath: string) => {
    if (typeof filePath !== 'string' || !filePath.trim()) {
      return { ok: false, error: 'No path provided.' };
    }
    const resolved = path.resolve(filePath);
    const settings = loadSettings();
    const insideDefaultDir = resolved
      .toLowerCase()
      .startsWith(path.resolve(settings.defaultDownloadDir).toLowerCase());

    if (!isKnownOutputPath(resolved) && !insideDefaultDir) {
      return { ok: false, error: 'Cannot open an unrecognized folder path.' };
    }

    if (fs.existsSync(resolved)) {
      shell.showItemInFolder(resolved);
      return { ok: true };
    }

    const parentDir = path.dirname(resolved);
    if (fs.existsSync(parentDir)) {
      const errStr = await shell.openPath(parentDir);
      return errStr ? { ok: false, error: errStr } : { ok: true };
    }

    return { ok: false, error: 'The folder no longer exists.' };
  });

  ipcMain.handle('clipboard:read', () => {
    return clipboard.readText();
  });

  ipcMain.handle('clipboard:write', (_event, text: string) => {
    if (typeof text === 'string') {
      clipboard.writeText(text);
    }
  });

  ipcMain.handle('settings:get', () => {
    return loadSettings();
  });

  ipcMain.handle('settings:update', (_event, partial: Partial<AppSettings>) => {
    if (partial.defaultDownloadDir !== undefined) {
      const check = validateOutputDirectory(partial.defaultDownloadDir);
      if (!check.valid || !check.resolvedPath) {
        throw new Error(check.errorMessage || 'Invalid download directory.');
      }
      partial.defaultDownloadDir = check.resolvedPath;
    }
    return saveSettings(partial);
  });
}
