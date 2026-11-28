import { contextBridge, ipcRenderer } from 'electron';
import type { AppSettings, DownloadRequest, LinkFlowApi, QueueItem } from '../src/types/ipc';

const api: LinkFlowApi = {
  getAppInfo: () => ipcRenderer.invoke('app:getInfo'),
  windowMinimize: () => ipcRenderer.invoke('window:minimize'),
  windowMaximizeToggle: () => ipcRenderer.invoke('window:maximizeToggle'),
  windowClose: () => ipcRenderer.invoke('window:close'),
  isWindowMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  setTitleBarTheme: (resolvedTheme) => ipcRenderer.invoke('window:setTitleBarTheme', resolvedTheme),
  openExternalUrl: (url) => ipcRenderer.invoke('app:openExternal', url),

  getDependencies: () => ipcRenderer.invoke('deps:getStatus'),
  updateYtDlp: () => ipcRenderer.invoke('deps:updateYtDlp'),
  checkAppUpdates: () => ipcRenderer.invoke('app:checkUpdates'),

  analyzeUrl: (url) => ipcRenderer.invoke('video:analyze', url),
  enqueueDownload: (req: DownloadRequest, startImmediately = true) =>
    ipcRenderer.invoke('queue:enqueue', req, startImmediately),
  startQueueItem: (id) => ipcRenderer.invoke('queue:startItem', id),
  startAllQueued: () => ipcRenderer.invoke('queue:startAll'),
  pauseDownload: (id) => ipcRenderer.invoke('queue:pause', id),
  resumeDownload: (id) => ipcRenderer.invoke('queue:resume', id),
  cancelDownload: (id) => ipcRenderer.invoke('queue:cancel', id),
  removeQueueItem: (id) => ipcRenderer.invoke('queue:remove', id),
  clearFinishedQueue: () => ipcRenderer.invoke('queue:clearFinished'),
  getQueue: () => ipcRenderer.invoke('queue:list'),

  getHistory: () => ipcRenderer.invoke('history:list'),
  removeHistoryItem: (id) => ipcRenderer.invoke('history:remove', id),
  clearHistory: () => ipcRenderer.invoke('history:clear'),

  selectDownloadFolder: (currentDir) => ipcRenderer.invoke('fs:selectFolder', currentDir),
  openDownloadedFile: (filePath) => ipcRenderer.invoke('fs:openFile', filePath),
  openContainingFolder: (filePath) => ipcRenderer.invoke('fs:openFolder', filePath),
  readClipboardText: () => ipcRenderer.invoke('clipboard:read'),
  writeClipboardText: (text) => ipcRenderer.invoke('clipboard:write', text),

  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (partial: Partial<AppSettings>) => ipcRenderer.invoke('settings:update', partial),

  onQueueUpdated: (cb) => {
    const listener = (_event: Electron.IpcRendererEvent, queue: QueueItem[]) => cb(queue);
    ipcRenderer.on('queue:updated', listener);
    return () => ipcRenderer.removeListener('queue:updated', listener);
  },

  onDownloadCompleted: (cb) => {
    const listener = (_event: Electron.IpcRendererEvent, item: QueueItem) => cb(item);
    ipcRenderer.on('download:completed', listener);
    return () => ipcRenderer.removeListener('download:completed', listener);
  },

  onClipboardUrlDetected: (cb) => {
    const listener = (_event: Electron.IpcRendererEvent, url: string) => cb(url);
    ipcRenderer.on('clipboard:urlDetected', listener);
    return () => ipcRenderer.removeListener('clipboard:urlDetected', listener);
  },
};

contextBridge.exposeInMainWorld('linkflow', api);
