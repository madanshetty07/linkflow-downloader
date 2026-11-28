export type ThemeMode = 'dark' | 'light' | 'system';
export type MediaType = 'video' | 'audio';
export type VideoFormatOption = 'mp4' | 'mkv';
export type AudioFormatOption = 'mp3' | 'm4a' | 'wav';
export type OutputFormatOption = VideoFormatOption | AudioFormatOption;
export type VideoQualityOption = 'best' | '2160' | '1440' | '1080' | '720' | '480' | '360';
export type NavPage = 'home' | 'downloads' | 'queue' | 'history' | 'settings' | 'about';

export type DownloadStatus =
  | 'queued'
  | 'analyzing'
  | 'downloading'
  | 'merging'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface VideoFormatInfo {
  formatId: string;
  ext: string;
  resolution: string | null;
  height: number | null;
  width: number | null;
  fps: number | null;
  vcodec: string | null;
  acodec: string | null;
  filesize: number | null;
  tbr: number | null;
  formatNote: string | null;
  hasVideo: boolean;
  hasAudio: boolean;
}

export interface AnalyzedVideo {
  url: string;
  normalizedUrl: string;
  id: string;
  title: string;
  uploader: string | null;
  channel: string | null;
  duration: number | null;
  thumbnail: string | null;
  platform: string;
  isLive: boolean;
  availableQualities: VideoQualityOption[];
  availableVideoFormats: VideoFormatOption[];
  availableAudioFormats: AudioFormatOption[];
  formats: VideoFormatInfo[];
  estimatedSizes: Partial<Record<VideoQualityOption | AudioFormatOption, number | null>>;
  resumableLikely: boolean;
}

export interface DownloadRequest {
  url: string;
  title: string;
  thumbnail: string | null;
  platform: string;
  duration: number | null;
  mediaType: MediaType;
  quality: VideoQualityOption;
  outputFormat: OutputFormatOption;
  outputDir: string;
  resumable: boolean;
}

export interface QueueItem {
  id: string;
  url: string;
  title: string;
  thumbnail: string | null;
  platform: string;
  duration: number | null;
  mediaType: MediaType;
  quality: VideoQualityOption;
  outputFormat: OutputFormatOption;
  outputDir: string;
  status: DownloadStatus;
  progress: number;
  speedBytesPerSec: number | null;
  downloadedBytes: number;
  totalBytes: number | null;
  etaSeconds: number | null;
  filePath: string | null;
  errorMessage: string | null;
  errorSuggestion: string | null;
  canPause: boolean;
  canResume: boolean;
  resumable: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HistoryItem {
  id: string;
  url: string;
  title: string;
  thumbnail: string | null;
  platform: string;
  mediaType: MediaType;
  quality: string;
  outputFormat: string;
  filePath: string | null;
  fileSize: number | null;
  status: 'completed' | 'failed' | 'cancelled';
  errorMessage: string | null;
  createdAt: string;
}

export interface AppSettings {
  defaultDownloadDir: string;
  defaultVideoQuality: VideoQualityOption;
  defaultVideoFormat: VideoFormatOption;
  defaultAudioFormat: AudioFormatOption;
  maxSimultaneousDownloads: number;
  theme: ThemeMode;
  clipboardAutoDetect: boolean;
  notificationsEnabled: boolean;
  autoCheckUpdates: boolean;
}

export interface BinaryInfo {
  installed: boolean;
  version: string | null;
  path: string | null;
  source: 'userData' | 'bundled' | 'system' | 'missing';
  error?: string;
}

export interface DependencyStatus {
  ytDlp: BinaryInfo;
  ffmpeg: BinaryInfo;
  ffprobe: BinaryInfo;
  lastCheckedAt: string;
}

export interface UpdateCheckResult {
  currentVersion: string;
  latestVersion: string | null;
  updateAvailable: boolean;
  releaseUrl: string | null;
  checkedAt: string;
  notes?: string;
  error?: string;
}

export interface YtDlpUpdateResult {
  updated: boolean;
  previousVersion: string | null;
  newVersion: string | null;
  sha256Verified: boolean;
  message: string;
}

export interface AppInfo {
  name: string;
  version: string;
  electronVersion: string;
  chromeVersion: string;
  nodeVersion: string;
  platform: string;
  arch: string;
  userDataPath: string;
}

export interface LinkFlowApi {
  // App & Window
  getAppInfo: () => Promise<AppInfo>;
  windowMinimize: () => Promise<void>;
  windowMaximizeToggle: () => Promise<boolean>;
  windowClose: () => Promise<void>;
  isWindowMaximized: () => Promise<boolean>;
  setTitleBarTheme: (resolvedTheme: 'dark' | 'light') => Promise<void>;
  openExternalUrl: (url: string) => Promise<void>;

  // Dependencies & Updates
  getDependencies: () => Promise<DependencyStatus>;
  updateYtDlp: () => Promise<YtDlpUpdateResult>;
  checkAppUpdates: () => Promise<UpdateCheckResult>;

  // Analysis & Downloads
  analyzeUrl: (url: string) => Promise<AnalyzedVideo>;
  enqueueDownload: (req: DownloadRequest, startImmediately?: boolean) => Promise<QueueItem>;
  startQueueItem: (id: string) => Promise<QueueItem | null>;
  startAllQueued: () => Promise<void>;
  pauseDownload: (id: string) => Promise<QueueItem | null>;
  resumeDownload: (id: string) => Promise<QueueItem | null>;
  cancelDownload: (id: string) => Promise<QueueItem | null>;
  removeQueueItem: (id: string) => Promise<boolean>;
  clearFinishedQueue: () => Promise<void>;
  getQueue: () => Promise<QueueItem[]>;

  // History
  getHistory: () => Promise<HistoryItem[]>;
  removeHistoryItem: (id: string) => Promise<boolean>;
  clearHistory: () => Promise<void>;

  // File System & Clipboard
  selectDownloadFolder: (currentDir?: string) => Promise<string | null>;
  openDownloadedFile: (filePath: string) => Promise<{ ok: boolean; error?: string }>;
  openContainingFolder: (filePath: string) => Promise<{ ok: boolean; error?: string }>;
  readClipboardText: () => Promise<string>;
  writeClipboardText: (text: string) => Promise<void>;

  // Settings
  getSettings: () => Promise<AppSettings>;
  updateSettings: (partial: Partial<AppSettings>) => Promise<AppSettings>;

  // Event listeners (returns unsubscribe callback)
  onQueueUpdated: (cb: (queue: QueueItem[]) => void) => () => void;
  onDownloadCompleted: (cb: (item: QueueItem) => void) => () => void;
  onClipboardUrlDetected: (cb: (url: string) => void) => () => void;
}

declare global {
  interface Window {
    linkflow: LinkFlowApi;
  }
}
