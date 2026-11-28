# Contributing to LinkFlow Downloader

Thank you for your interest in contributing to LinkFlow Downloader.

## Getting Started

1. Ensure you are on Windows 11 (64-bit) with Node.js `20+` and Git installed.
2. Follow the **Development Setup** and **Obtaining Required Build Binaries** steps in [README.md](README.md) to install dependencies and populate `resources/bin/` (`yt-dlp.exe`, `ffmpeg.exe`, `ffprobe.exe`).
3. Create a dedicated branch for your change:

   ```powershell
   git checkout -b fix/short-description
   ```

## Architecture & Security Guidelines

All contributions must preserve the application's security and reliability guarantees:

- **Electron Security:** Keep `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`. Expose only narrowly scoped, typed IPC methods through `electron/preload.ts`.
- **Process Execution:** Always pass arguments as string arrays to `spawn()` or `execFile()` with `shell: false`. Never interpolate user-supplied URLs or file paths into shell commands.
- **Validation:** Validate URLs (`http:` / `https:` only, blocking private/localhost/credentialed URLs) and sanitize file paths/filenames in the main process (`electron/services/security.ts`).
- **Scope & Compliance:** Do not add features that bypass DRM, paywalls, CAPTCHAs, authentication gates, or store user credentials/cookies.
- **Honest UI State:** Do not simulate progress or report unsupported operations (such as non-resumable streams) as resumable.

## Verification Before Submitting

Before opening a pull request, confirm all checks pass cleanly:

```powershell
npm run typecheck
npm test
npm run build
```

If your change modifies Electron packaging, icons, or binary resolution, also test `npm run dist:win` and verify the packaged application boots cleanly.

## Reporting Bugs

When opening an issue, please include:
- LinkFlow Downloader version (visible in the bottom-left sidebar and **About** page)
- Windows version/build
- Bundled `yt-dlp` and `FFmpeg` versions (visible in **Settings -> Engine Dependencies**)
- Clear reproduction steps and any error message displayed by the app
