import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AboutView } from './components/AboutView';
import { DownloadsView } from './components/DownloadsView';
import { HistoryView } from './components/HistoryView';
import { HomeView } from './components/HomeView';
import { QueueView } from './components/QueueView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { TitleBar } from './components/TitleBar';
import { ToastContainer, type ToastMessage } from './components/ToastContainer';
import type {
  AnalyzedVideo,
  AppInfo,
  AppSettings,
  DependencyStatus,
  HistoryItem,
  MediaType,
  NavPage,
  OutputFormatOption,
  QueueItem,
  UpdateCheckResult,
  VideoQualityOption,
} from './types/ipc';

const FALLBACK_SETTINGS: AppSettings = {
  defaultDownloadDir: '',
  defaultVideoQuality: '1080',
  defaultVideoFormat: 'mp4',
  defaultAudioFormat: 'mp3',
  maxSimultaneousDownloads: 2,
  theme: 'dark',
  clipboardAutoDetect: false,
  notificationsEnabled: true,
  autoCheckUpdates: true,
};

export const App: React.FC = () => {
  const [activePage, setActivePage] = useState<NavPage>('home');
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [settings, setSettings] = useState<AppSettings>(FALLBACK_SETTINGS);
  const [deps, setDeps] = useState<DependencyStatus | null>(null);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Home state
  const [urlInput, setUrlInput] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<{ message: string; suggestion?: string } | null>(null);
  const [analyzedVideo, setAnalyzedVideo] = useState<AnalyzedVideo | null>(null);
  const [clipboardSuggestion, setClipboardSuggestion] = useState<string | null>(null);

  // Download configuration state
  const [mediaType, setMediaType] = useState<MediaType>('video');
  const [quality, setQuality] = useState<VideoQualityOption>('1080');
  const [outputFormat, setOutputFormat] = useState<OutputFormatOption>('mp4');
  const [outputDir, setOutputDir] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const pushToast = useCallback((type: ToastMessage['type'], title: string, description?: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, title, description }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Theme application (Dark / Light / System)
  useEffect(() => {
    const applyTheme = () => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const resolved: 'dark' | 'light' =
        settings.theme === 'system' ? (prefersDark ? 'dark' : 'light') : settings.theme;
      const root = document.documentElement;
      if (resolved === 'dark') {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
      void window.linkflow?.setTitleBarTheme(resolved);
    };

    applyTheme();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      if (settings.theme === 'system') applyTheme();
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [settings.theme]);

  // Initial load & IPC event subscriptions
  useEffect(() => {
    let mounted = true;

    const bootstrap = async () => {
      try {
        const [info, loadedSettings, loadedDeps, loadedQueue, loadedHistory] = await Promise.all([
          window.linkflow.getAppInfo(),
          window.linkflow.getSettings(),
          window.linkflow.getDependencies(),
          window.linkflow.getQueue(),
          window.linkflow.getHistory(),
        ]);

        if (!mounted) return;
        setAppInfo(info);
        setSettings(loadedSettings);
        setOutputDir(loadedSettings.defaultDownloadDir);
        setQuality(loadedSettings.defaultVideoQuality);
        setOutputFormat(loadedSettings.defaultVideoFormat);
        setDeps(loadedDeps);
        setQueue(loadedQueue);
        setHistory(loadedHistory);

        if (loadedSettings.autoCheckUpdates) {
          const upd = await window.linkflow.checkAppUpdates();
          if (mounted) setUpdateResult(upd);
        }
      } catch (err) {
        pushToast('error', 'Initialization error', err instanceof Error ? err.message : 'Failed to load app state.');
      }
    };

    void bootstrap();

    const unsubQueue = window.linkflow.onQueueUpdated((updatedQueue) => {
      setQueue(updatedQueue);
    });

    const unsubCompleted = window.linkflow.onDownloadCompleted((item) => {
      pushToast('success', 'Download completed', item.title);
      void window.linkflow.getHistory().then(setHistory);
    });

    const unsubClipboard = window.linkflow.onClipboardUrlDetected((detectedUrl) => {
      setClipboardSuggestion(detectedUrl);
    });

    return () => {
      mounted = false;
      unsubQueue();
      unsubCompleted();
      unsubClipboard();
    };
  }, [pushToast]);

  // Refresh history whenever switching to History tab
  useEffect(() => {
    if (activePage === 'history') {
      void window.linkflow.getHistory().then(setHistory);
    }
  }, [activePage]);

  const handleAnalyze = useCallback(
    async (overrideUrl?: string) => {
      const target = (overrideUrl ?? urlInput).trim();
      if (!target) {
        setAnalyzeError({
          message: 'Please enter a video URL.',
          suggestion: 'Paste a public HTTP/HTTPS link from a supported platform.',
        });
        return;
      }

      setIsAnalyzing(true);
      setAnalyzeError(null);
      setAnalyzedVideo(null);

      try {
        const result = await window.linkflow.analyzeUrl(target);
        setAnalyzedVideo(result);
        setMediaType('video');

        // Pick best matching default quality that actually exists on this video
        const preferredQ = settings.defaultVideoQuality;
        const chosenQuality = result.availableQualities.includes(preferredQ)
          ? preferredQ
          : result.availableQualities[0] || 'best';
        setQuality(chosenQuality);

        const preferredFmt = settings.defaultVideoFormat;
        const chosenFmt = result.availableVideoFormats.includes(preferredFmt)
          ? preferredFmt
          : result.availableVideoFormats[0] || 'mp4';
        setOutputFormat(chosenFmt);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to analyze URL.';
        setAnalyzeError({
          message: msg.replace(/^Error invoking remote method 'video:analyze':\s*(Error:\s*)?/i, ''),
          suggestion: 'Ensure the URL is valid, public, and supported, or check yt-dlp in Settings.',
        });
      } finally {
        setIsAnalyzing(false);
      }
    },
    [urlInput, settings.defaultVideoQuality, settings.defaultVideoFormat],
  );

  const handleMediaTypeChange = (nextType: MediaType) => {
    setMediaType(nextType);
    if (!analyzedVideo) return;
    if (nextType === 'video') {
      const fmt = analyzedVideo.availableVideoFormats.includes(settings.defaultVideoFormat)
        ? settings.defaultVideoFormat
        : analyzedVideo.availableVideoFormats[0] || 'mp4';
      setOutputFormat(fmt);
    } else {
      const fmt = analyzedVideo.availableAudioFormats.includes(settings.defaultAudioFormat)
        ? settings.defaultAudioFormat
        : analyzedVideo.availableAudioFormats[0] || 'mp3';
      setOutputFormat(fmt);
    }
  };

  const handlePasteFromClipboard = async () => {
    const text = await window.linkflow.readClipboardText();
    if (text.trim()) {
      setUrlInput(text.trim());
      setAnalyzeError(null);
    } else {
      pushToast('info', 'Clipboard is empty', 'Copy a video URL first, then click Paste.');
    }
  };

  const handleClearUrl = () => {
    setUrlInput('');
    setAnalyzeError(null);
    setAnalyzedVideo(null);
  };

  const handleSelectHomeFolder = async () => {
    try {
      const picked = await window.linkflow.selectDownloadFolder(outputDir);
      if (picked) setOutputDir(picked);
    } catch (err) {
      pushToast('error', 'Folder error', err instanceof Error ? err.message : 'Unable to select folder.');
    }
  };

  const submitDownload = async (startImmediately: boolean) => {
    if (!analyzedVideo) return;
    setIsSubmitting(true);
    try {
      await window.linkflow.enqueueDownload(
        {
          url: analyzedVideo.normalizedUrl,
          title: analyzedVideo.title,
          thumbnail: analyzedVideo.thumbnail,
          platform: analyzedVideo.platform,
          duration: analyzedVideo.duration,
          mediaType,
          quality,
          outputFormat,
          outputDir: outputDir || settings.defaultDownloadDir,
          resumable: analyzedVideo.resumableLikely,
        },
        startImmediately,
      );
      if (startImmediately) {
        pushToast('info', 'Download started', analyzedVideo.title);
      } else {
        pushToast('info', 'Added to queue', analyzedVideo.title);
      }
    } catch (err) {
      pushToast('error', 'Could not start download', err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickAddUrls = async (urls: string[]) => {
    let added = 0;
    for (const raw of urls) {
      try {
        const info = await window.linkflow.analyzeUrl(raw);
        const q = info.availableQualities.includes(settings.defaultVideoQuality)
          ? settings.defaultVideoQuality
          : info.availableQualities[0] || 'best';
        const fmt = info.availableVideoFormats.includes(settings.defaultVideoFormat)
          ? settings.defaultVideoFormat
          : info.availableVideoFormats[0] || 'mp4';

        await window.linkflow.enqueueDownload(
          {
            url: info.normalizedUrl,
            title: info.title,
            thumbnail: info.thumbnail,
            platform: info.platform,
            duration: info.duration,
            mediaType: 'video',
            quality: q,
            outputFormat: fmt,
            outputDir: settings.defaultDownloadDir,
            resumable: info.resumableLikely,
          },
          true,
        );
        added += 1;
      } catch (err) {
        pushToast('error', `Failed to queue URL`, err instanceof Error ? err.message : raw);
      }
    }
    if (added > 0) {
      pushToast('success', `Added ${added} ${added === 1 ? 'video' : 'videos'} to queue`);
    }
  };

  const handleOpenFile = async (filePath: string) => {
    const res = await window.linkflow.openDownloadedFile(filePath);
    if (!res.ok) {
      pushToast('error', 'Unable to open file', res.error);
    }
  };

  const handleOpenFolder = async (filePath: string) => {
    const res = await window.linkflow.openContainingFolder(filePath);
    if (!res.ok) {
      pushToast('error', 'Unable to open folder', res.error);
    }
  };

  const handleDownloadAgain = (url: string) => {
    setActivePage('home');
    setUrlInput(url);
    void handleAnalyze(url);
  };

  const handleUpdateSettings = async (partial: Partial<AppSettings>) => {
    try {
      const updated = await window.linkflow.updateSettings(partial);
      setSettings(updated);
      if (partial.defaultDownloadDir) {
        setOutputDir(updated.defaultDownloadDir);
      }
      pushToast('success', 'Settings saved');
    } catch (err) {
      pushToast('error', 'Failed to save settings', err instanceof Error ? err.message : 'Invalid setting');
    }
  };

  const handleSelectDefaultFolder = async () => {
    try {
      const picked = await window.linkflow.selectDownloadFolder(settings.defaultDownloadDir);
      if (picked) {
        await handleUpdateSettings({ defaultDownloadDir: picked });
      }
    } catch (err) {
      pushToast('error', 'Folder error', err instanceof Error ? err.message : 'Unable to select folder.');
    }
  };

  const handleRefreshDeps = async () => {
    const next = await window.linkflow.getDependencies();
    setDeps(next);
    pushToast('info', 'Dependencies checked');
  };

  const handleUpdateYtDlp = async () => {
    const res = await window.linkflow.updateYtDlp();
    const next = await window.linkflow.getDependencies();
    setDeps(next);
    pushToast(res.sha256Verified ? 'success' : 'error', 'yt-dlp Update', res.message);
  };

  const handleCheckAppUpdates = async () => {
    const res = await window.linkflow.checkAppUpdates();
    setUpdateResult(res);
  };

  const activeDownloadsCount = useMemo(
    () =>
      queue.filter((i) => i.status === 'downloading' || i.status === 'merging' || i.status === 'analyzing').length,
    [queue],
  );

  const queuedCount = useMemo(
    () => queue.filter((i) => i.status === 'queued' || i.status === 'paused').length,
    [queue],
  );

  const recentActiveOnHome = useMemo(
    () =>
      queue
        .filter((i) => i.status === 'downloading' || i.status === 'merging' || i.status === 'paused' || i.status === 'queued')
        .slice(0, 3),
    [queue],
  );

  return (
    <div className="h-screen w-screen flex flex-col bg-bg-primary text-text-primary overflow-hidden">
      <TitleBar activeDownloadsCount={activeDownloadsCount} />

      <div className="flex-1 flex min-h-0">
        <Sidebar
          activePage={activePage}
          onNavigate={setActivePage}
          activeDownloadsCount={activeDownloadsCount}
          queuedCount={queuedCount}
          appVersion={appInfo?.version ?? '1.0.0'}
          deps={deps}
        />

        <main className="flex-1 overflow-y-auto px-6 py-6 md:px-8">
          {activePage === 'home' && (
            <HomeView
              urlInput={urlInput}
              onUrlInputChange={setUrlInput}
              isAnalyzing={isAnalyzing}
              analyzeError={analyzeError}
              analyzedVideo={analyzedVideo}
              clipboardSuggestion={clipboardSuggestion}
              onDismissClipboardSuggestion={() => setClipboardSuggestion(null)}
              onAnalyze={handleAnalyze}
              onPasteFromClipboard={handlePasteFromClipboard}
              onClearUrl={handleClearUrl}
              mediaType={mediaType}
              quality={quality}
              outputFormat={outputFormat}
              outputDir={outputDir || settings.defaultDownloadDir}
              settings={settings}
              deps={deps}
              isSubmitting={isSubmitting}
              onMediaTypeChange={handleMediaTypeChange}
              onQualityChange={setQuality}
              onOutputFormatChange={setOutputFormat}
              onSelectFolder={handleSelectHomeFolder}
              onDownloadNow={() => submitDownload(true)}
              onAddToQueue={() => submitDownload(false)}
              recentActiveItems={recentActiveOnHome}
              onStartItem={(id) => void window.linkflow.startQueueItem(id)}
              onPauseItem={(id) => void window.linkflow.pauseDownload(id)}
              onResumeItem={(id) => void window.linkflow.resumeDownload(id)}
              onCancelItem={(id) => void window.linkflow.cancelDownload(id)}
              onRemoveItem={(id) => void window.linkflow.removeQueueItem(id)}
              onOpenFile={handleOpenFile}
              onOpenFolder={handleOpenFolder}
            />
          )}

          {activePage === 'downloads' && (
            <DownloadsView
              items={queue}
              onStartItem={(id) => void window.linkflow.startQueueItem(id)}
              onPauseItem={(id) => void window.linkflow.pauseDownload(id)}
              onResumeItem={(id) => void window.linkflow.resumeDownload(id)}
              onCancelItem={(id) => void window.linkflow.cancelDownload(id)}
              onRemoveItem={(id) => void window.linkflow.removeQueueItem(id)}
              onOpenFile={handleOpenFile}
              onOpenFolder={handleOpenFolder}
              onGoHome={() => setActivePage('home')}
            />
          )}

          {activePage === 'queue' && (
            <QueueView
              items={queue}
              maxSimultaneous={settings.maxSimultaneousDownloads}
              onStartItem={(id) => void window.linkflow.startQueueItem(id)}
              onStartAll={() => void window.linkflow.startAllQueued()}
              onPauseItem={(id) => void window.linkflow.pauseDownload(id)}
              onResumeItem={(id) => void window.linkflow.resumeDownload(id)}
              onCancelItem={(id) => void window.linkflow.cancelDownload(id)}
              onRemoveItem={(id) => void window.linkflow.removeQueueItem(id)}
              onClearFinished={() => void window.linkflow.clearFinishedQueue()}
              onOpenFile={handleOpenFile}
              onOpenFolder={handleOpenFolder}
              onQuickAddUrls={handleQuickAddUrls}
            />
          )}

          {activePage === 'history' && (
            <HistoryView
              items={history}
              onOpenFile={handleOpenFile}
              onOpenFolder={handleOpenFolder}
              onDownloadAgain={handleDownloadAgain}
              onRemoveItem={async (id) => {
                await window.linkflow.removeHistoryItem(id);
                setHistory((prev) => prev.filter((h) => h.id !== id));
              }}
              onClearAll={async () => {
                await window.linkflow.clearHistory();
                setHistory([]);
              }}
            />
          )}

          {activePage === 'settings' && (
            <SettingsView
              settings={settings}
              deps={deps}
              updateResult={updateResult}
              onUpdateSettings={handleUpdateSettings}
              onSelectDefaultFolder={handleSelectDefaultFolder}
              onRefreshDeps={handleRefreshDeps}
              onUpdateYtDlp={handleUpdateYtDlp}
              onCheckAppUpdates={handleCheckAppUpdates}
            />
          )}

          {activePage === 'about' && <AboutView appInfo={appInfo} />}
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};
