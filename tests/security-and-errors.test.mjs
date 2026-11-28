import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  checkDiskSpace,
  detectPlatformFromHost,
  isAllowedExternalUrl,
  resolveUniqueFilePath,
  sanitizeFilename,
  validateOutputDirectory,
  validateVideoUrl,
} from '../electron/services/security.ts';
import { classifyDownloadError } from '../electron/services/errors.ts';
import { buildAnalyzeArgs, buildDownloadArgs } from '../electron/services/ytdlpArgs.ts';

test('validateVideoUrl accepts public http/https URLs and detects platform', () => {
  const yt = validateVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(yt.valid, true);
  assert.equal(yt.platform, 'YouTube');

  const ig = validateVideoUrl('https://www.instagram.com/reel/abc123/');
  assert.equal(ig.valid, true);
  assert.equal(ig.platform, 'Instagram');

  assert.equal(detectPlatformFromHost('vimeo.com'), 'Vimeo');
});

test('validateVideoUrl blocks unsafe schemes, credentials, and private/localhost targets', () => {
  assert.equal(validateVideoUrl('').valid, false);
  assert.equal(validateVideoUrl('file:///C:/Windows/System32/cmd.exe').valid, false);
  assert.equal(validateVideoUrl('javascript:alert(1)').valid, false);
  assert.equal(validateVideoUrl('https://user:pass@youtube.com/watch?v=1').valid, false);
  assert.equal(validateVideoUrl('http://127.0.0.1:8080/video.mp4').valid, false);
  assert.equal(validateVideoUrl('http://localhost/video.mp4').valid, false);
  assert.equal(validateVideoUrl('http://169.254.169.254/latest/meta-data/').valid, false);
  assert.equal(validateVideoUrl('http://192.168.1.50/stream').valid, false);
  assert.equal(validateVideoUrl('https://example.com/bad\nline').valid, false);
});

test('sanitizeFilename strips Windows forbidden chars and reserved names', () => {
  assert.equal(sanitizeFilename('My: Video <HD> / 2026?*. '), 'My_ Video _HD_ _ 2026__');
  assert.equal(sanitizeFilename('CON'), '_CON');
  assert.equal(sanitizeFilename('nul'), '_nul');
  assert.equal(sanitizeFilename('   ...   '), 'LinkFlow_Download');
});

test('resolveUniqueFilePath handles duplicate filenames safely', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'linkflow-test-'));
  try {
    const first = resolveUniqueFilePath(tmpDir, 'Sample Video', 'mp4');
    assert.equal(path.basename(first), 'Sample Video.mp4');
    fs.writeFileSync(first, 'dummy');

    const second = resolveUniqueFilePath(tmpDir, 'Sample Video', 'mp4');
    assert.equal(path.basename(second), 'Sample Video (1).mp4');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('validateOutputDirectory blocks protected Windows folders and allows user temp dir', () => {
  assert.equal(validateOutputDirectory('C:\\Windows\\System32').valid, false);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'linkflow-dir-'));
  try {
    const res = validateOutputDirectory(tmpDir);
    assert.equal(res.valid, true);
    const space = checkDiskSpace(tmpDir, 1024);
    assert.equal(space.ok, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('isAllowedExternalUrl only permits https', () => {
  assert.equal(isAllowedExternalUrl('https://github.com/yt-dlp/yt-dlp'), true);
  assert.equal(isAllowedExternalUrl('http://example.com'), false);
  assert.equal(isAllowedExternalUrl('file:///C:/test.txt'), false);
});

test('classifyDownloadError maps key failure modes accurately', () => {
  assert.equal(classifyDownloadError('ERROR: Video unavailable').code, 'VIDEO_UNAVAILABLE');
  assert.equal(classifyDownloadError('ERROR: Unsupported URL: https://foo.bar').code, 'UNSUPPORTED_PLATFORM');
  assert.equal(classifyDownloadError('ERROR: HTTP Error 429: Too Many Requests').code, 'RATE_LIMITED');
  assert.equal(classifyDownloadError('ERROR: Sign in to confirm your age').code, 'AUTH_OR_RESTRICTED');
  assert.equal(classifyDownloadError('ERROR: This video is DRM protected').code, 'DRM_PROTECTED');
  assert.equal(classifyDownloadError('ERROR: Requested format is not available').code, 'UNSUPPORTED_FORMAT');
  assert.equal(classifyDownloadError('ENOSPC: no space left on device').code, 'INSUFFICIENT_DISK_SPACE');
  assert.equal(classifyDownloadError('EACCES: permission denied').code, 'PERMISSION_ERROR');
  assert.equal(classifyDownloadError('ffmpeg not found').code, 'FFMPEG_MISSING');
  assert.equal(classifyDownloadError('Unable to download webpage: timed out').code, 'NETWORK_ERROR');
  assert.equal(classifyDownloadError('yt-dlp.exe: error: no such option: --proto').code, 'YTDLP_UNSUPPORTED_OPTION');
});

test('buildAnalyzeArgs produces valid yt-dlp args without --proto', () => {
  const url = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
  const args = buildAnalyzeArgs(url);
  assert.equal(args.includes('--proto'), false);
  assert.equal(args.includes('-all,http,https'), false);
  assert.ok(args.includes('--dump-single-json'));
  assert.ok(args.includes('--no-playlist'));
  assert.ok(args.includes('--no-warnings'));
  assert.ok(args.includes('--no-config'));
  assert.equal(args[args.length - 1], url);
});

test('buildDownloadArgs produces valid yt-dlp args without --proto for video and audio', () => {
  const url = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
  const videoArgs = buildDownloadArgs({
    normalizedUrl: url,
    outputTemplate: 'C:\\Downloads\\Video.%(ext)s',
    item: { mediaType: 'video', quality: '1080', outputFormat: 'mp4' },
    ffmpegDir: 'C:\\bin',
  });
  assert.equal(videoArgs.includes('--proto'), false);
  assert.equal(videoArgs.includes('-all,http,https'), false);
  assert.ok(videoArgs.includes('--merge-output-format'));
  assert.ok(videoArgs.includes('mp4'));
  assert.ok(videoArgs.includes('--ffmpeg-location'));
  assert.equal(videoArgs[videoArgs.length - 1], url);

  const audioArgs = buildDownloadArgs({
    normalizedUrl: url,
    outputTemplate: 'C:\\Downloads\\Audio.%(ext)s',
    item: { mediaType: 'audio', quality: 'best', outputFormat: 'mp3' },
    ffmpegDir: 'C:\\bin',
  });
  assert.equal(audioArgs.includes('--proto'), false);
  assert.ok(audioArgs.includes('-x'));
  assert.ok(audioArgs.includes('--audio-format'));
  assert.ok(audioArgs.includes('mp3'));
});
