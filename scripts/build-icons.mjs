// Builds the desktop icons from the project favicon:
//   build/icon-source.png — 1024x1024 master (AppImage, dev window icon)
//   build/icon.ico        — multi-size PNG-embedded ICO (Windows build)

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const FAVICON = 'public/favicon.svg';
const SIZES = [256, 128, 64, 48, 32, 16];

const svg = readFileSync(FAVICON);
mkdirSync('build', { recursive: true });

// The favicon is a 64x64 viewBox; density 1152 dpi renders it at 1024x1024.
const master = await sharp(svg, { density: 1152 })
    .resize(1024, 1024)
    .png()
    .toBuffer();
writeFileSync('build/icon-source.png', master);

const pngs = [];
for (const size of SIZES) {
    pngs.push(await sharp(master).resize(size, size).png().toBuffer());
}

// ICO container: 6-byte header, one 16-byte directory entry per image,
// then the PNG payloads.
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(SIZES.length, 4);

let offset = 6 + SIZES.length * 16;
const entries = [];
for (let i = 0; i < SIZES.length; i++) {
    const size = SIZES[i];
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0); // width, 0 means 256
    entry.writeUInt8(size >= 256 ? 0 : size, 1); // height
    entry.writeUInt8(0, 2); // palette colors
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // color planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(pngs[i].length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += pngs[i].length;
    entries.push(entry);
}

writeFileSync('build/icon.ico', Buffer.concat([header, ...entries, ...pngs]));
console.log(`[icons] build/icon-source.png (1024) + build/icon.ico (${SIZES.length} sizes) written`);
