import type { QueueItem } from '../../src/types/ipc';

export function buildAnalyzeArgs(normalizedUrl: string): string[] {
  return [
    '--dump-single-json',
    '--no-playlist',
    '--no-warnings',
    '--no-config',
    '--no-exec',
    '--socket-timeout',
    '15',
    '--',
    normalizedUrl,
  ];
}

export function buildFormatSelector(
  item: Pick<QueueItem, 'mediaType' | 'quality' | 'outputFormat'>,
  hasFfmpeg: boolean,
): string[] {
  if (item.mediaType === 'audio') {
    if (!hasFfmpeg) {
      return ['-f', 'bestaudio[ext=m4a]/bestaudio/best'];
    }
    return [
      '-f',
      'bestaudio/best',
      '-x',
      '--audio-format',
      item.outputFormat,
      '--audio-quality',
      '0',
    ];
  }

  const heightFilter = item.quality === 'best' ? '' : `[height<=${item.quality}]`;

  if (!hasFfmpeg) {
    return ['-f', `best${heightFilter}[ext=${item.outputFormat}]/best${heightFilter}/best`];
  }

  if (item.outputFormat === 'mp4') {
    return [
      '-f',
      `bestvideo${heightFilter}[ext=mp4]+bestaudio[ext=m4a]/bestvideo${heightFilter}+bestaudio/best${heightFilter}/best`,
      '--merge-output-format',
      'mp4',
    ];
  }

  return [
    '-f',
    `bestvideo${heightFilter}+bestaudio/best${heightFilter}/best`,
    '--merge-output-format',
    'mkv',
  ];
}

export function buildDownloadArgs(options: {
  normalizedUrl: string;
  outputTemplate: string;
  item: Pick<QueueItem, 'mediaType' | 'quality' | 'outputFormat'>;
  ffmpegDir?: string | null;
}): string[] {
  const { normalizedUrl, outputTemplate, item, ffmpegDir } = options;
  const hasFfmpeg = Boolean(ffmpegDir);

  const args: string[] = [
    '--newline',
    '--progress',
    '--progress-template',
    'download:__LF_PROG__:%(progress._percent_str)s|%(progress.downloaded_bytes)s|%(progress.total_bytes)s|%(progress.total_bytes_estimate)s|%(progress.speed)s|%(progress.eta)s|%(progress.status)s',
    '--no-playlist',
    '--no-config',
    '--no-exec',
    '--continue',
    '--part',
    '--no-mtime',
    '--print',
    'after_move:__LF_FINAL__:%(filepath)s',
  ];

  if (ffmpegDir) {
    args.push('--ffmpeg-location', ffmpegDir);
  }

  args.push(...buildFormatSelector(item, hasFfmpeg));
  args.push('-o', outputTemplate, '--', normalizedUrl);
  return args;
}
