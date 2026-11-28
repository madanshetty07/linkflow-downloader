import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow, clipboard } from 'electron';
import { registerIpcHandlers } from './ipc/handlers';
import { getDependencyStatus } from './services/binaries';
import { initDatabase, loadSettings } from './services/database';
import { queueManager } from './services/queueManager';
import { validateVideoUrl } from './services/security';
import { logger } from './utils/logger';

let mainWindow: BrowserWindow | null = null;
let clipboardTimer: NodeJS.Timeout | null = null;
let lastSeenClipboardText = '';

function resolveWindowIcon(): string | undefined {
  const candidates = [
    path.join(app.getAppPath(), 'build', 'icon.png'),
    path.join(process.resourcesPath || '', 'build', 'icon.png'),
  ];
  return candidates.find((p) => p && fs.existsSync(p));
}

function createMainWindow(): BrowserWindow {
  const settings = loadSettings();
  const isDark = settings.theme === 'dark' || settings.theme === 'system';

  const win = new BrowserWindow({
    width: 1220,
    height: 780,
    minWidth: 960,
    minHeight: 640,
    show: false,
    backgroundColor: isDark ? '#101114' : '#F4F5F8',
    title: 'LinkFlow Downloader',
    icon: resolveWindowIcon(),
    titleBarStyle: 'hidden',
    titleBarOverlay: isDark
      ? { color: '#101114', symbolColor: '#F5F5F7', height: 40 }
      : { color: '#F4F5F8', symbolColor: '#111827', height: 40 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
    },
  });

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, targetUrl) => {
    const devUrl = process.env.VITE_DEV_SERVER_URL;
    if (devUrl && targetUrl.startsWith(devUrl)) {
      return;
    }
    if (targetUrl.startsWith('file://')) {
      return;
    }
    event.preventDefault();
  });

  win.once('ready-to-show', () => {
    win.show();
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    void win.loadURL(devUrl);
  } else {
    void win.loadFile(path.join(app.getAppPath(), 'dist', 'renderer', 'index.html'));
  }

  return win;
}

function startClipboardMonitor(): void {
  if (clipboardTimer) clearInterval(clipboardTimer);
  lastSeenClipboardText = clipboard.readText().trim();

  clipboardTimer = setInterval(() => {
    try {
      const settings = loadSettings();
      if (!settings.clipboardAutoDetect) return;
      if (!mainWindow || mainWindow.isDestroyed()) return;

      const text = clipboard.readText().trim();
      if (!text || text === lastSeenClipboardText || text.length > 2048) return;
      lastSeenClipboardText = text;

      const check = validateVideoUrl(text);
      if (check.valid && check.normalizedUrl) {
        mainWindow.webContents.send('clipboard:urlDetected', check.normalizedUrl);
      }
    } catch {
      // Ignore clipboard read issues when locked by another app
    }
  }, 1500);
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.setAppUserModelId('com.linkflow.downloader');

  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    await initDatabase();
    registerIpcHandlers(() => mainWindow);

    mainWindow = createMainWindow();
    queueManager.init(mainWindow);
    startClipboardMonitor();

    // Check dependencies on startup and log status
    void getDependencyStatus().then((deps) => {
      logger.info('startup', 'Dependency check complete', {
        ytDlp: deps.ytDlp.installed ? deps.ytDlp.version : 'missing',
        ffmpeg: deps.ffmpeg.installed ? deps.ffmpeg.version : 'missing',
        ffprobe: deps.ffprobe.installed ? deps.ffprobe.version : 'missing',
      });
    });

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = createMainWindow();
        queueManager.setWindow(mainWindow);
      }
    });
  });

  app.on('before-quit', () => {
    if (clipboardTimer) {
      clearInterval(clipboardTimer);
      clipboardTimer = null;
    }
    queueManager.shutdown();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
