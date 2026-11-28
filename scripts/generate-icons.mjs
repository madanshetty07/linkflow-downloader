import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import pngToIco from 'png-to-ico';

const buildDir = path.resolve('build');
fs.mkdirSync(buildDir, { recursive: true });

const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1E202B"/>
      <stop offset="100%" stop-color="#101114"/>
    </linearGradient>
    <linearGradient id="accentGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#8B80FF"/>
      <stop offset="100%" stop-color="#6C63FF"/>
    </linearGradient>
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="8" stdDeviation="16" flood-color="#6C63FF" flood-opacity="0.35"/>
    </filter>
  </defs>
  <rect x="24" y="24" width="464" height="464" rx="112" fill="url(#bgGrad)" stroke="#2E3242" stroke-width="8"/>
  <circle cx="256" cy="256" r="156" fill="#6C63FF" fill-opacity="0.10"/>
  <path d="M256 124 C269.255 124 280 134.745 280 148 L280 264 L322 222 C331.373 212.627 346.627 212.627 356 222 C365.373 231.373 365.373 246.627 356 256 L273 339 C263.627 348.373 248.373 348.373 239 339 L156 256 C146.627 246.627 146.627 231.373 156 222 C165.373 212.627 180.627 212.627 190 222 L232 264 L232 148 C232 134.745 242.745 124 256 124 Z" fill="url(#accentGrad)" filter="url(#glow)"/>
  <rect x="148" y="366" width="216" height="24" rx="12" fill="#F5F5F7" fill-opacity="0.92"/>
</svg>`;

fs.writeFileSync(path.join(buildDir, 'icon.svg'), svgMarkup, 'utf8');

const sizes = [16, 24, 32, 48, 64, 128, 256];
const pngBuffers = sizes.map((size) => {
  const resvg = new Resvg(svgMarkup, {
    fitTo: { mode: 'width', value: size },
  });
  return resvg.render().asPng();
});

// Save 256x256 PNG for electron-builder & runtime window icon
fs.writeFileSync(path.join(buildDir, 'icon.png'), pngBuffers[pngBuffers.length - 1]);

// Generate multi-resolution Windows .ico
const icoBuffer = await pngToIco(pngBuffers);
fs.writeFileSync(path.join(buildDir, 'icon.ico'), icoBuffer);

console.log('Generated build/icon.svg, build/icon.png, and build/icon.ico');
