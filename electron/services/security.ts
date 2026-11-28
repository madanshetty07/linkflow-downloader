import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';

export interface ValidatedUrlResult {
  valid: boolean;
  normalizedUrl?: string;
  platform?: string;
  errorCode?: string;
  errorMessage?: string;
  suggestion?: string;
}

const RESERVED_WINDOWS_NAMES = new Set([
  'CON',
  'PRN',
  'AUX',
  'NUL',
  'COM1',
  'COM2',
  'COM3',
  'COM4',
  'COM5',
  'COM6',
  'COM7',
  'COM8',
  'COM9',
  'LPT1',
  'LPT2',
  'LPT3',
  'LPT4',
  'LPT5',
  'LPT6',
  'LPT7',
  'LPT8',
  'LPT9',
]);

const PLATFORM_MAP: Array<{ pattern: RegExp; name: string }> = [
  { pattern: /(^|\.)youtube\.com$|(^|\.)youtu\.be$|(^|\.)youtube-nocookie\.com$/i, name: 'YouTube' },
  { pattern: /(^|\.)instagram\.com$/i, name: 'Instagram' },
  { pattern: /(^|\.)vimeo\.com$|(^|\.)player\.vimeo\.com$/i, name: 'Vimeo' },
  { pattern: /(^|\.)tiktok\.com$/i, name: 'TikTok' },
  { pattern: /(^|\.)twitch\.tv$|(^|\.)clips\.twitch\.tv$/i, name: 'Twitch' },
  { pattern: /(^|\.)reddit\.com$|(^|\.)v\.redd\.it$/i, name: 'Reddit' },
  { pattern: /(^|\.)x\.com$|(^|\.)twitter\.com$/i, name: 'X (Twitter)' },
  { pattern: /(^|\.)facebook\.com$|(^|\.)fb\.watch$/i, name: 'Facebook' },
  { pattern: /(^|\.)dailymotion\.com$|(^|\.)dai\.ly$/i, name: 'Dailymotion' },
  { pattern: /(^|\.)soundcloud\.com$/i, name: 'SoundCloud' },
  { pattern: /(^|\.)bilibili\.com$/i, name: 'Bilibili' },
  { pattern: /(^|\.)bandcamp\.com$/i, name: 'Bandcamp' },
];

export function detectPlatformFromHost(hostname: string): string {
  const host = hostname.toLowerCase();
  for (const entry of PLATFORM_MAP) {
    if (entry.pattern.test(host)) {
      return entry.name;
    }
  }
  const parts = host.replace(/^www\./, '').split('.');
  if (parts.length >= 2) {
    const core = parts[parts.length - 2];
    return core.charAt(0).toUpperCase() + core.slice(1);
  }
  return host;
}

function isPrivateOrBlockedIpv4(ip: string): boolean {
  const octets = ip.split('.').map((n) => Number(n));
  if (octets.length !== 4 || octets.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = octets;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    !host.includes('.')
  ) {
    return true;
  }

  const ipVersion = net.isIP(host);
  if (ipVersion === 4) {
    return isPrivateOrBlockedIpv4(host);
  }
  if (ipVersion === 6) {
    if (host === '::1' || host === '::' || host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) {
      return true;
    }
    if (host.startsWith('::ffff:')) {
      return isPrivateOrBlockedIpv4(host.slice(7));
    }
  }
  return false;
}

export function validateVideoUrl(rawUrl: string): ValidatedUrlResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      valid: false,
      errorCode: 'EMPTY_URL',
      errorMessage: 'Please enter a video URL.',
      suggestion: 'Paste a valid public HTTP or HTTPS video link from a supported platform.',
    };
  }

  if (trimmed.length > 2048 || /[\r\n\0]/.test(trimmed)) {
    return {
      valid: false,
      errorCode: 'INVALID_URL',
      errorMessage: 'The provided URL contains invalid characters or exceeds the maximum length.',
      suggestion: 'Copy the clean video page URL from your browser address bar and try again.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      errorCode: 'INVALID_URL',
      errorMessage: 'That does not look like a valid URL.',
      suggestion: 'Ensure the URL starts with https:// (for example, https://www.youtube.com/watch?v=...).',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      errorCode: 'UNSUPPORTED_PROTOCOL',
      errorMessage: `Unsupported URL protocol "${parsed.protocol}". Only HTTP and HTTPS links are allowed.`,
      suggestion: 'Use a standard web URL beginning with https://.',
    };
  }

  if (parsed.username || parsed.password) {
    return {
      valid: false,
      errorCode: 'CREDENTIALS_IN_URL',
      errorMessage: 'URLs containing embedded usernames or passwords are not permitted.',
      suggestion: 'Remove credentials from the URL. LinkFlow only downloads publicly accessible content.',
    };
  }

  if (isPrivateOrBlockedHost(parsed.hostname)) {
    return {
      valid: false,
      errorCode: 'BLOCKED_HOST',
      errorMessage: 'Localhost, private network, and internal addresses cannot be analyzed or downloaded.',
      suggestion: 'Enter a public internet video URL.',
    };
  }

  return {
    valid: true,
    normalizedUrl: parsed.toString(),
    platform: detectPlatformFromHost(parsed.hostname),
  };
}

export function sanitizeFilename(name: string, maxLength = 120): string {
  // Remove control characters and Windows forbidden filename chars <>:"/\|?*
  let cleaned = name
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();

  // Strip trailing dots and spaces (forbidden on Windows)
  cleaned = cleaned.replace(/[. ]+$/, '');

  if (!cleaned) {
    cleaned = 'LinkFlow_Download';
  }

  const upper = cleaned.toUpperCase();
  if (RESERVED_WINDOWS_NAMES.has(upper)) {
    cleaned = `_${cleaned}`;
  }

  if (cleaned.length > maxLength) {
    cleaned = cleaned.slice(0, maxLength).replace(/[. ]+$/, '');
  }

  return cleaned || 'LinkFlow_Download';
}

export function resolveUniqueFilePath(dir: string, baseName: string, ext: string): string {
  const safeExt = ext.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'mp4';
  const safeBase = sanitizeFilename(baseName);
  let candidate = path.join(dir, `${safeBase}.${safeExt}`);
  let counter = 1;

  while (fs.existsSync(candidate) || fs.existsSync(`${candidate}.part`)) {
    candidate = path.join(dir, `${safeBase} (${counter}).${safeExt}`);
    counter += 1;
    if (counter > 9999) {
      candidate = path.join(dir, `${safeBase}_${Date.now()}.${safeExt}`);
      break;
    }
  }

  return candidate;
}

export function validateOutputDirectory(dirPath: string): {
  valid: boolean;
  resolvedPath?: string;
  errorMessage?: string;
  suggestion?: string;
} {
  if (!dirPath || typeof dirPath !== 'string') {
    return {
      valid: false,
      errorMessage: 'Download folder is not configured.',
      suggestion: 'Select a valid download folder in Home or Settings.',
    };
  }

  const resolved = path.resolve(dirPath.trim());
  const normalizedLower = resolved.toLowerCase();
  const winDir = (process.env.WINDIR || 'C:\\Windows').toLowerCase();

  if (
    normalizedLower === winDir ||
    normalizedLower.startsWith(`${winDir}\\`) ||
    normalizedLower === 'c:\\'
  ) {
    return {
      valid: false,
      errorMessage: 'Cannot save downloads directly into protected Windows system folders.',
      suggestion: 'Choose a user folder such as Downloads or Videos.',
    };
  }

  try {
    fs.mkdirSync(resolved, { recursive: true });
    fs.accessSync(resolved, fs.constants.W_OK);
    return { valid: true, resolvedPath: resolved };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'EACCES' || code === 'EPERM') {
      return {
        valid: false,
        errorMessage: `Permission denied when accessing folder "${resolved}".`,
        suggestion: 'Choose another folder with write permissions (e.g., your Downloads folder).',
      };
    }
    return {
      valid: false,
      errorMessage: `Unable to use download folder "${resolved}".`,
      suggestion: 'Verify the drive is connected and pick a valid folder.',
    };
  }
}

export function checkDiskSpace(dirPath: string, requiredBytes: number | null): {
  ok: boolean;
  availableBytes: number | null;
  errorMessage?: string;
  suggestion?: string;
} {
  try {
    const stat = fs.statfsSync(dirPath);
    const availableBytes = Number(stat.bavail) * Number(stat.bsize);
    const minBuffer = 50 * 1024 * 1024; // Keep at least 50 MB safety floor
    const threshold = requiredBytes ? Math.max(requiredBytes * 1.05, minBuffer) : minBuffer;

    if (availableBytes < threshold) {
      return {
        ok: false,
        availableBytes,
        errorMessage: 'Insufficient free disk space in the selected download directory.',
        suggestion: 'Free up space on the drive or select a different download location.',
      };
    }
    return { ok: true, availableBytes };
  } catch {
    return { ok: true, availableBytes: null };
  }
}

export function isAllowedExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
