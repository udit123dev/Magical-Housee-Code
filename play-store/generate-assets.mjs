import sharp from 'sharp';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const output = new URL('./assets/', import.meta.url);
await mkdir(output, {recursive: true});
const logo = new URL('../public/app-icon-square.png', import.meta.url);
await sharp(fileURLToPath(logo)).resize(512, 512).png().toFile(fileURLToPath(new URL('app-icon-512.png', output)));

const background = Buffer.from(`<svg width="1024" height="500" xmlns="http://www.w3.org/2000/svg">
<defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#3d020b"/><stop offset=".55" stop-color="#760016"/><stop offset="1" stop-color="#2b0209"/></linearGradient><radialGradient id="glow"><stop stop-color="#eeb74a" stop-opacity=".4"/><stop offset="1" stop-color="#eeb74a" stop-opacity="0"/></radialGradient></defs>
<rect width="1024" height="500" fill="url(#bg)"/><ellipse cx="790" cy="200" rx="360" ry="300" fill="url(#glow)"/>
<path d="M0 455 Q512 380 1024 455" fill="none" stroke="#dca63a" stroke-width="4" opacity=".7"/>
<text x="54" y="140" fill="#fff5d9" font-size="64" font-family="Georgia,serif" font-weight="bold">Magical Housee</text>
<text x="58" y="211" fill="#f8d88d" font-size="34" font-family="Arial,sans-serif">Live rounds with friends</text>
<text x="58" y="292" fill="#fff5d9" font-size="26" font-family="Arial,sans-serif">Online rounds · Rooms · Events</text>
<text x="58" y="355" fill="#f8d88d" font-size="20" font-family="Arial,sans-serif">Virtual coins for in-game play</text>
</svg>`);
const emblem = await sharp(fileURLToPath(logo)).resize(390, 390).png().toBuffer();
await sharp(background).composite([{input: emblem, left: 619, top: 50}]).png().toFile(fileURLToPath(new URL('feature-graphic-1024x500.png', output)));
