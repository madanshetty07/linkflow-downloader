import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type {
  AnalyzedVideo,
  AudioFormatOption,
  VideoFormatInfo,
  VideoFormatOption,
  VideoQualityOption,
} from '../../src/types/ipc';
import { logger } from '../utils/logger';
import { resolveBinary } from './binaries';
import { classifyDownloadError } from './errors';
import { detectPlatformFromHost, validateVideoUrl } from './security';
import { buildAnalyzeArgs } from './ytdlpArgs';

const execFileAsync = promisify(execFile);

interface RawYtDlpFormat {
  format_id?: string;
  ext?: string;
  resolution?: string;
  height?: number | null;
  width?: number | null;
  fps?: number | null;
  vcodec?: string;
  acodec?: string;
  filesize?: number | null;
  filesize_approx?: number | null;
  tbr?: number | null;
  format_note?: string;
  protocol?: string;
}

interface RawYtDlpInfo {
  id?: string;
  title?: string;
  uploader?: string;
  channel?: string;
  duration?: number;
  thumbnail?: string;
  thumbnails?: Array<{ url?: string; preference?: number }>;
  extractor?: string;
  extractor_key?: string;
  webpage_url?: string;
  is_live?: boolean;
  formats?: RawYtDlpFormat[];
  filesize?: number;
  filesize_approx?: number;
}

const STANDARD_HEIGHTS: Array<{ height: number; key: VideoQualityOption }> = [
  { height: 2160, key: '2160' },
  { height: 1440, key: '1440' },
  { height: 1080, key: '1080' },
  { height: 720, key: '720' },
  { height: 480, key: '480' },
  { height: 360, key: '360' },
];

export async function analyzeVideoUrl(rawUrl: string): Promise<AnalyzedVideo> {
  const validation = validateVideoUrl(rawUrl);
  if (!validation.valid || !validation.normalizedUrl) {
    const err = new Error(validation.errorMessage || 'Invalid URL.');
    (err as Error & { suggestion?: string }).suggestion = validation.suggestion;
    throw err;
  }

  const ytDlp = await resolveBinary('yt-dlp.exe');
  if (!ytDlp.path) {
    const err = new Error('yt-dlp executable is missing.');
    (err as Error & { suggestion?: string }).suggestion =
      'Open Settings -> Dependencies to check or update yt-dlp.';
    throw err;
  }

  const ffmpeg = await resolveBinary('ffmpeg.exe');
  const hasFfmpeg = Boolean(ffmpeg.path);

  const args = buildAnalyzeArgs(validation.normalizedUrl);

  logger.info('analyzer', 'Analyzing URL', { url: validation.normalizedUrl });

  let stdout = '';
  try {
    const result = await execFileAsync(ytDlp.path, args, {
      timeout: 60000,
      maxBuffer: 25 * 1024 * 1024,
      windowsHide: true,
    });
    stdout = result.stdout;
  } catch (err) {
    const execErr = err as { stderr?: string; message?: string; killed?: boolean; signal?: string };
    const rawDetail =
      execErr.killed || execErr.signal === 'SIGTERM'
        ? 'Request timed out while analyzing video metadata.'
        : execErr.stderr || execErr.message || '';
    const classified = classifyDownloadError(rawDetail);
    const outErr = new Error(classified.message);
    (outErr as Error & { suggestion?: string }).suggestion = classified.suggestion;
    logger.warn('analyzer', 'Analysis failed', { url: validation.normalizedUrl, code: classified.code });
    throw outErr;
  }

  let raw: RawYtDlpInfo;
  try {
    raw = JSON.parse(stdout) as RawYtDlpInfo;
  } catch {
    const err = new Error('Received malformed metadata from yt-dlp.');
    (err as Error & { suggestion?: string }).suggestion = 'Update yt-dlp in Settings and try analyzing again.';
    throw err;
  }

  const rawFormats = Array.isArray(raw.formats) ? raw.formats : [];
  const formats: VideoFormatInfo[] = rawFormats
    .filter((f) => f && f.format_id)
    .map((f) => {
      const hasVideo = Boolean(f.vcodec && f.vcodec !== 'none');
      const hasAudio = Boolean(f.acodec && f.acodec !== 'none');
      return {
        formatId: String(f.format_id),
        ext: String(f.ext || 'mp4'),
        resolution: f.resolution || (f.height ? `${f.width || '?'}x${f.height}` : null),
        height: typeof f.height === 'number' ? f.height : null,
        width: typeof f.width === 'number' ? f.width : null,
        fps: typeof f.fps === 'number' ? f.fps : null,
        vcodec: f.vcodec && f.vcodec !== 'none' ? f.vcodec : null,
        acodec: f.acodec && f.acodec !== 'none' ? f.acodec : null,
        filesize: f.filesize ?? f.filesize_approx ?? null,
        tbr: typeof f.tbr === 'number' ? f.tbr : null,
        formatNote: f.format_note ?? null,
        hasVideo,
        hasAudio,
      };
    });

  // Determine which standard resolutions are genuinely present in the video's formats
  const videoFormats = formats.filter((f) => f.hasVideo);
  const audioFormats = formats.filter((f) => f.hasAudio && !f.hasVideo);
  const fallbackAudio = formats.filter((f) => f.hasAudio);

  const availableHeights = new Set<number>();
  for (const vf of videoFormats) {
    if (vf.height) {
      availableHeights.add(vf.height);
    }
  }

  const availableQualities: VideoQualityOption[] = [];
  if (videoFormats.length > 0 || formats.length > 0) {
    availableQualities.push('best');
  }
  for (const std of STANDARD_HEIGHTS) {
    // Include if exact height or within standard tolerance (e.g., 1080 matches 1080/1088, 2160 matches 2160)
    const matched = Array.from(availableHeights).some(
      (h) => h === std.height || Math.abs(h - std.height) <= 24,
    );
    if (matched) {
      availableQualities.push(std.key);
    }
  }

  // Output video container support
  const availableVideoFormats: VideoFormatOption[] = [];
  if (hasFfmpeg) {
    availableVideoFormats.push('mp4', 'mkv');
  } else {
    const hasNativeMp4 = formats.some((f) => f.hasVideo && f.hasAudio && f.ext === 'mp4');
    const hasNativeMkv = formats.some((f) => f.hasVideo && f.hasAudio && f.ext === 'mkv');
    if (hasNativeMp4) availableVideoFormats.push('mp4');
    if (hasNativeMkv) availableVideoFormats.push('mkv');
    if (availableVideoFormats.length === 0 && videoFormats.length > 0) {
      availableVideoFormats.push('mp4');
    }
  }

  // Output audio format support
  const availableAudioFormats: AudioFormatOption[] = [];
  if (hasFfmpeg) {
    availableAudioFormats.push('mp3', 'm4a', 'wav');
  } else {
    if (fallbackAudio.some((f) => f.ext === 'm4a')) {
      availableAudioFormats.push('m4a');
    }
  }

  // Estimate sizes per quality and audio
  const bestAudioSize =
    audioFormats.reduce<number | null>((max, f) => {
      if (!f.filesize) return max;
      return max === null || f.filesize > max ? f.filesize : max;
    }, null) ?? 0;

  const estimatedSizes: AnalyzedVideo['estimatedSizes'] = {};
  for (const q of availableQualities) {
    if (q === 'best') {
      const topVideo = videoFormats.reduce<VideoFormatInfo | null>((best, f) => {
        if (!best) return f;
        return (f.height ?? 0) >= (best.height ?? 0) ? f : best;
      }, null);
      if (topVideo?.filesize) {
        estimatedSizes.best = topVideo.hasAudio ? topVideo.filesize : topVideo.filesize + bestAudioSize;
      } else {
        estimatedSizes.best = raw.filesize ?? raw.filesize_approx ?? null;
      }
    } else {
      const targetH = Number(q);
      const matching = videoFormats.filter(
        (f) => f.height && Math.abs(f.height - targetH) <= 24,
      );
      const picked = matching.reduce<VideoFormatInfo | null>((best, f) => {
        if (!best) return f;
        return (f.filesize ?? 0) > (best.filesize ?? 0) ? f : best;
      }, null);
      if (picked?.filesize) {
        estimatedSizes[q] = picked.hasAudio ? picked.filesize : picked.filesize + bestAudioSize;
      } else {
        estimatedSizes[q] = null;
      }
    }
  }

  for (const af of availableAudioFormats) {
    estimatedSizes[af] = bestAudioSize > 0 ? bestAudioSize : null;
  }

  const parsedUrl = new URL(validation.normalizedUrl);
  const platform =
    raw.extractor_key && raw.extractor_key !== 'Generic'
      ? raw.extractor_key.replace(/Tab$/i, '')
      : detectPlatformFromHost(parsedUrl.hostname);

  const thumbnail =
    raw.thumbnail ||
    (Array.isArray(raw.thumbnails) && raw.thumbnails.length > 0
      ? raw.thumbnails[raw.thumbnails.length - 1]?.url || null
      : null);

  const isLive = Boolean(raw.is_live);
  const hasHttpProtocol = rawFormats.some((f) => f.protocol === 'https' || f.protocol === 'http');

  return {
    url: rawUrl.trim(),
    normalizedUrl: validation.normalizedUrl,
    id: raw.id || String(Date.now()),
    title: raw.title?.trim() || 'Untitled Media',
    uploader: raw.uploader?.trim() || null,
    channel: raw.channel?.trim() || raw.uploader?.trim() || null,
    duration: typeof raw.duration === 'number' ? raw.duration : null,
    thumbnail,
    platform,
    isLive,
    availableQualities,
    availableVideoFormats,
    availableAudioFormats,
    formats,
    estimatedSizes,
    resumableLikely: !isLive && (hasHttpProtocol || rawFormats.length > 0),
  };
}
