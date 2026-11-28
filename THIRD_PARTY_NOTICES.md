# Third-Party Notices and Licenses

LinkFlow Downloader relies on the following third-party binaries and packages. Each component remains subject to its own respective license terms.

---

## 1. Media Engine Binaries (Obtained Separately at Build/Package Time)

Compiled Windows binaries (`yt-dlp.exe`, `ffmpeg.exe`, `ffprobe.exe`) are excluded from source control via `.gitignore` and fetched during build setup (see [README.md](README.md#obtaining-required-build-binaries)).

### yt-dlp (`yt-dlp.exe`)
- **Project:** https://github.com/yt-dlp/yt-dlp
- **License:** The Unlicense (Public Domain Dedication)
- **Notes:** Standalone Windows executables of `yt-dlp` also bundle a Python runtime and Python packages (such as `certifi`, `mutagen`, `pycryptodomex`, `requests`, `urllib3`, `websockets`, `brotli`, and `yt-dlp-ejs`) under their respective permissive licenses.

### FFmpeg & FFprobe (`ffmpeg.exe`, `ffprobe.exe`)
- **Project:** https://ffmpeg.org/
- **Windows Static Builds (used in packaging):** https://www.gyan.dev/ffmpeg/builds/ (`essentials_build`)
- **License:** **GNU General Public License v3.0 or later (GPLv3+)** — built with `--enable-gpl --enable-version3`
- **Redistribution Notice:** When redistributing GPLv3-licensed FFmpeg binaries inside packaged Windows installers or portable executables, you must include the GPLv3 license text and comply with GPLv3 Section 6 source-availability obligations (providing or offering the exact corresponding source code for the FFmpeg build used). Alternatively, maintainers may substitute an LGPL build of FFmpeg without `--enable-gpl --enable-version3` if GPLv3 terms are not desired.

---

## 2. Runtime Dependencies (`dependencies`)

| Package | Version | License |
| --- | --- | --- |
| `@fontsource/inter` | 5.3.0 | OFL-1.1 (SIL Open Font License 1.1) |
| `lucide-react` | 0.487.0 | ISC |
| `sql.js` | 1.17.0 | MIT |

---

## 3. Build & Development Dependencies (`devDependencies`)

| Package | Version | License |
| --- | --- | --- |
| `electron` | 35.7.5 | MIT (bundles Chromium & Node.js under their respective licenses) |
| `react` | 19.3.1 | MIT |
| `react-dom` | 19.3.1 | MIT |
| `vite` | 6.4.6 | MIT |
| `@vitejs/plugin-react` | 4.7.0 | MIT |
| `typescript` | 5.9.3 | Apache-2.0 |
| `tailwindcss` | 3.4.19 | MIT |
| `postcss` | 8.5.34 | MIT |
| `autoprefixer` | 10.7.1 | MIT |
| `esbuild` | 0.25.12 | MIT |
| `electron-builder` | 26.18.0 | MIT |
| `png-to-ico` | 3.0.2 | MIT |
| `@resvg/resvg-js` | 2.6.2 | MPL-2.0 |
| `@types/node` | 22.20.7 | MIT |
| `@types/react` | 19.3.3 | MIT |
| `@types/react-dom` | 19.3.0 | MIT |
| `@types/sql.js` | 1.16.1 | MIT |
