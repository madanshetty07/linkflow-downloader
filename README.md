# LinkFlow Downloader

**Version:** `1.0.1`  
**Target Platform:** Windows 11 (64-bit)

LinkFlow Downloader is a Windows 11 desktop media downloader built with Electron, React, TypeScript, Node.js, `yt-dlp`, and `FFmpeg`. It provides real-time stream analysis, genuine download progress tracking, persistent queueing, SQLite-backed download history, and native Windows folder selection inside a Fluent-inspired interface.

---

## Features

- **Native-Feeling Windows 11 UI:** Custom hidden title bar with native `titleBarOverlay` window controls, Inter typography (`@fontsource/inter`), and Dark (`#101114`), Light, and System theme modes.
- **URL Analysis & Format Discovery:** Inspects publicly accessible media links via `yt-dlp --dump-single-json` and displays only the resolutions (`Best available`, `360p`–`2160p`) and formats (`MP4`, `MKV`, `MP3`, `M4A`, `WAV`) actually supported for that item.
- **Managed Download Engine:** Uses `yt-dlp` and `FFmpeg` (with `shell: false`) for stream merging and audio conversion, with Windows filename sanitization, duplicate-safe file naming, disk space checks, and actionable error classification.
- **Real-Time Progress & Queueing:** Live percentage, transfer speed, downloaded/total bytes, ETA, concurrent download limits (1–5), batch URL queueing, and honest `.part`-based pause/resume when supported by the stream.
- **Local SQLite Persistence:** Stores settings, active/paused queue state, and download history locally in `linkflow.db` via `sql.js`.
- **Opt-In Clipboard Auto-Detection & Native Dialogs:** Detects copied video URLs only when enabled in Settings and uses the native Windows folder picker.
- **Hardened Electron Security:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, strict `contextBridge` preload API, URL/SSRF validation, and SHA-256 verified `yt-dlp.exe` updates.

---

## Screenshots

> Add screenshots of the built application under `docs/screenshots/` and link them below before publishing releases:
>
> - Home Dashboard (`docs/screenshots/home.png`)
> - Active Downloads & Progress (`docs/screenshots/downloads.png`)
> - Queue & History (`docs/screenshots/history.png`)
> - Settings & Dependencies (`docs/screenshots/settings.png`)

---

## Technology Stack

- **Desktop Runtime:** Electron `35.x` (Node.js backend, `contextIsolation`, `sandbox`)
- **Frontend:** React `19`, TypeScript `5`, Vite `6`, Tailwind CSS `3`, Lucide Icons
- **Media Engine:** `yt-dlp` + `FFmpeg` / `FFprobe`
- **Local Storage:** SQLite (`sql.js` WebAssembly)
- **Packaging:** `electron-builder` (NSIS Setup `.exe` and Portable `.exe` for Windows x64)

---

## Requirements

### End Users
- Windows 11 (64-bit)
- No separate Python, Node.js, or FFmpeg installation required (packaged builds bundle `yt-dlp.exe`, `ffmpeg.exe`, and `ffprobe.exe`)

### Developers
- Windows 11 (64-bit)
- Node.js `20+` (tested on Node.js `24.14.0` and npm `11.9.0`)
- Git

---

## Installation (End Users)

1. Download `LinkFlow-Downloader-1.0.1-x64-Setup.exe` (or `LinkFlow-Downloader-1.0.1-x64-Portable.exe`) from the **Releases** page.
2. Run the installer to install LinkFlow Downloader with Start Menu and Desktop shortcuts and an uninstaller, or run the portable executable directly.

---

## Development Setup

1. Clone the repository and install npm dependencies:

   ```powershell
   git clone <your-repository-url>
   cd videodownloader
   npm install
   ```

2. Obtain the required Windows x64 binaries (`yt-dlp.exe`, `ffmpeg.exe`, `ffprobe.exe`) and place them in `resources/bin/` (see [Obtaining Required Build Binaries](#obtaining-required-build-binaries) below).

3. Run the application in development mode:

   ```powershell
   npm run dev
   ```

4. Run typechecks and unit tests:

   ```powershell
   npm run typecheck
   npm test
   ```

---

## Obtaining Required Build Binaries

Compiled binaries are excluded from this repository via `.gitignore`. To reproduce the build securely, download official binaries into `resources/bin/` and verify their SHA-256 checksums before running or packaging.

### 1. Download and Verify `yt-dlp.exe`

```powershell
New-Item -ItemType Directory -Force -Path ".\resources\bin" | Out-Null
curl.exe -fSL "https://github.com/yt-dlp/yt-dlp/releases/latest/download/SHA2-256SUMS" -o ".\resources\bin\SHA2-256SUMS"
curl.exe -fSL "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe" -o ".\resources\bin\yt-dlp.exe"

$expected = (Get-Content ".\resources\bin\SHA2-256SUMS" | Select-String "\syt-dlp\.exe$" | ForEach-Object { ($_ -split "\s+")[0].ToUpper() })
$actual = (Get-FileHash ".\resources\bin\yt-dlp.exe" -Algorithm SHA256).Hash.ToUpper()
if (-not $expected -or $expected -ne $actual) { throw "SHA-256 mismatch for yt-dlp.exe!" }

Remove-Item ".\resources\bin\SHA2-256SUMS" -Force
.\resources\bin\yt-dlp.exe --version
```

### 2. Download and Verify `ffmpeg.exe` and `ffprobe.exe`

Download the Windows x64 `ffmpeg-release-essentials.zip` archive and its `.sha256` checksum from [gyan.dev FFmpeg Builds](https://www.gyan.dev/ffmpeg/builds/):

```powershell
curl.exe -fSL "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip.sha256" -o ".\ffmpeg.zip.sha256"
curl.exe -fSL "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip" -o ".\ffmpeg-release-essentials.zip"

$expected = (Get-Content ".\ffmpeg.zip.sha256").Trim().Split()[0].ToUpper()
$actual = (Get-FileHash ".\ffmpeg-release-essentials.zip" -Algorithm SHA256).Hash.ToUpper()
if ($expected -ne $actual) { throw "SHA-256 mismatch for ffmpeg-release-essentials.zip!" }

Expand-Archive -Path ".\ffmpeg-release-essentials.zip" -DestinationPath ".\ffmpeg-tmp" -Force
$binDir = Get-ChildItem ".\ffmpeg-tmp" -Directory | Select-Object -First 1
Copy-Item (Join-Path $binDir.FullName "bin\ffmpeg.exe") ".\resources\bin\ffmpeg.exe" -Force
Copy-Item (Join-Path $binDir.FullName "bin\ffprobe.exe") ".\resources\bin\ffprobe.exe" -Force
Remove-Item ".\ffmpeg.zip.sha256", ".\ffmpeg-release-essentials.zip", ".\ffmpeg-tmp" -Recurse -Force
```

> **Redistribution Note:** Static `gyan.dev` FFmpeg builds are licensed under GPLv3+. Review [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) before distributing compiled installers containing FFmpeg.

---

## Build Instructions

1. Generate application icons (`.svg`, `.png`, multi-size `.ico`), compile TypeScript + Vite, and package the Windows x64 installer and portable executable:

   ```powershell
   npm run typecheck
   npm test
   npm run build
   npm run dist:win
   ```

2. Output artifacts are written to `release/`:
   - `release/LinkFlow-Downloader-1.0.1-x64-Setup.exe`
   - `release/LinkFlow-Downloader-1.0.1-x64-Portable.exe`

---

## Supported Platforms

- **Operating System:** Windows 11 (64-bit / x64)
- **Media Sources:** Publicly accessible videos and audio supported by `yt-dlp` extractors (for example YouTube, Vimeo, Instagram, TikTok, Twitch, Reddit, Dailymotion, SoundCloud, and others). Compatibility depends on platform availability and upstream `yt-dlp` extractor support.

---

## Legal and Copyright Disclaimer

LinkFlow Downloader is intended strictly for downloading **publicly accessible media** or content that you own or have explicit permission from the rights holder to download, in accordance with each platform's terms of service and applicable copyright law.

- LinkFlow Downloader **never bypasses DRM, paywalls, login walls, or private access controls**.
- LinkFlow Downloader **does not collect or store passwords, cookies, or authentication tokens**.
- Users are solely responsible for ensuring they have the legal right to download and store any media processed with this software.

---

## Version Information

- **Current Version:** `1.0.1`
- **Third-Party Attributions:** See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)
