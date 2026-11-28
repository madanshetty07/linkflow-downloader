export interface ClassifiedError {
  code: string;
  message: string;
  suggestion: string;
}

export function classifyDownloadError(rawText: string, fallbackMessage?: string): ClassifiedError {
  const text = (rawText || fallbackMessage || '').trim();
  const lower = text.toLowerCase();

  if (lower.includes('ffmpeg') && (lower.includes('not found') || lower.includes('not installed') || lower.includes('missing'))) {
    return {
      code: 'FFMPEG_MISSING',
      message: 'FFmpeg is missing or could not be executed.',
      suggestion: 'Check Dependencies in Settings to verify FFmpeg is bundled or available on PATH.',
    };
  }

  if (lower.includes('yt-dlp') && (lower.includes('not found') || lower.includes('enoent') || lower.includes('missing'))) {
    return {
      code: 'YTDLP_MISSING',
      message: 'yt-dlp engine executable is missing or could not be started.',
      suggestion: 'Open Settings -> Dependencies and update or restore yt-dlp.',
    };
  }

  if (lower.includes('drm') || lower.includes('widevine') || lower.includes('protected')) {
    return {
      code: 'DRM_PROTECTED',
      message: 'This media is DRM-protected and cannot be downloaded.',
      suggestion: 'LinkFlow only downloads publicly accessible, unprotected content.',
    };
  }

  if (
    lower.includes('private video') ||
    lower.includes('sign in') ||
    lower.includes('login required') ||
    lower.includes('members-only') ||
    lower.includes('authentication') ||
    lower.includes('cookies') ||
    lower.includes('401') ||
    lower.includes('403')
  ) {
    if (
      lower.includes("confirm you're not a bot") ||
      lower.includes('confirm you are not a bot') ||
      lower.includes('429') ||
      lower.includes('rate limit')
    ) {
      return {
        code: 'RATE_LIMITED',
        message: 'The platform temporarily rate-limited requests from this network.',
        suggestion: 'Wait a few minutes before retrying, or reduce simultaneous downloads in Settings.',
      };
    }
    return {
      code: 'AUTH_OR_RESTRICTED',
      message: 'This content is private, restricted, or requires sign-in.',
      suggestion: 'LinkFlow only downloads publicly accessible content and does not bypass login or paywalls.',
    };
  }

  if (lower.includes('http error 429') || lower.includes('too many requests') || lower.includes('rate limit')) {
    return {
      code: 'RATE_LIMITED',
      message: 'Too many requests were sent to the media server (HTTP 429).',
      suggestion: 'Wait a short time and retry, or lower Simultaneous Downloads in Settings.',
    };
  }

  if (
    lower.includes('video unavailable') ||
    lower.includes('this video is unavailable') ||
    lower.includes('has been removed') ||
    lower.includes('not available in your country') ||
    lower.includes('geo') ||
    lower.includes('404') ||
    lower.includes('does not exist')
  ) {
    return {
      code: 'VIDEO_UNAVAILABLE',
      message: 'This video is unavailable, removed, or restricted in your region.',
      suggestion: 'Verify the video plays publicly in your browser.',
    };
  }

  if (lower.includes('unsupported url') || lower.includes('no suitable extractor')) {
    return {
      code: 'UNSUPPORTED_PLATFORM',
      message: 'This URL or website is not supported by the media extractor.',
      suggestion: 'Try a direct video link from a supported platform such as YouTube, Vimeo, or Instagram.',
    };
  }

  if (lower.includes('requested format is not available') || lower.includes('format is not available')) {
    return {
      code: 'UNSUPPORTED_FORMAT',
      message: 'The selected quality or format is not available for this video.',
      suggestion: 'Choose "Best available" or another available resolution/format.',
    };
  }

  if (lower.includes('enospc') || lower.includes('no space left') || lower.includes('disk full')) {
    return {
      code: 'INSUFFICIENT_DISK_SPACE',
      message: 'Not enough free disk space to complete this download.',
      suggestion: 'Free up space on your drive or choose another download folder.',
    };
  }

  if (lower.includes('eacces') || lower.includes('eperm') || lower.includes('permission denied') || lower.includes('access is denied')) {
    return {
      code: 'PERMISSION_ERROR',
      message: 'File permission error while writing to the download folder.',
      suggestion: 'Choose a writable folder like your Downloads directory or check file locks.',
    };
  }

  if (
    lower.includes('timed out') ||
    lower.includes('getaddrinfo') ||
    lower.includes('network') ||
    lower.includes('connection') ||
    lower.includes('unable to download webpage') ||
    lower.includes('ssl') ||
    lower.includes('reset by peer')
  ) {
    return {
      code: 'NETWORK_ERROR',
      message: 'A network connection error interrupted communication with the media server.',
      suggestion: 'Check your internet connection and click Retry. Updating yt-dlp in Settings can also help.',
    };
  }

  if (lower.includes('no such option')) {
    return {
      code: 'YTDLP_UNSUPPORTED_OPTION',
      message: text.split(/\r?\n/).filter(Boolean).slice(-1)[0] || 'Unsupported yt-dlp command option.',
      suggestion: 'Check Dependencies in Settings and ensure yt-dlp is up to date.',
    };
  }

  if (lower.includes('extractor') && lower.includes('error')) {
    return {
      code: 'EXTRACTOR_OUTDATED',
      message: 'Failed to extract media streams — the site may have changed recently.',
      suggestion: 'Try updating yt-dlp in Settings -> Dependencies, then analyze the URL again.',
    };
  }

  const concise = text.split(/\r?\n/).filter(Boolean).slice(-1)[0] || 'An unexpected error occurred during download.';
  return {
    code: 'DOWNLOAD_FAILED',
    message: concise.replace(/^ERROR:\s*/i, '').slice(0, 260),
    suggestion: 'Verify the URL is publicly accessible, or check Dependencies in Settings.',
  };
}
