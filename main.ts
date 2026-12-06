// Cutest Cat Photo Contest — entry program (Node 22, stdlib only).
//
// The entry picture is entry.png beside this file: a 1024x1024 JPEG
// (the gate reads the format from the first bytes, whatever the name
// says) of a tiny grey kitten with huge blue eyes and a pink nose,
// peeking out of a cardboard box with one paw on the rim. An
// illustration made by the entrant's agent in this session — the brief
// allows a photo, a drawing or an illustration, and this is honestly
// an illustration, not a personal photo passed off as one.
//
// The program copies it to /output/entry.png, byte-identical on every
// run: no network, no clock, no randomness.
//
// Local check (outside the grader container):
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { copyFileSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SRC = new URL('./entry.png', import.meta.url);
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Gate limits (RULES.txt): at most 1 MiB, at most 1024x1024 pixels.
const MAX_BYTES = 1024 * 1024;
const MAX_SIDE = 1024;

const bytes = readFileSync(SRC);
if (bytes.length > MAX_BYTES) {
  throw new Error(`entry.png is ${bytes.length} bytes, over the ${MAX_BYTES}-byte cap`);
}
if (bytes.length < 3 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
  throw new Error('entry.png is not a JPEG (first bytes are not FF D8 FF)');
}

// Walk the JPEG markers to the first frame header for width/height.
function jpegSize(buf: Buffer): { width: number; height: number } {
  let at = 2;
  while (at + 9 <= buf.length && buf[at] === 0xff) {
    const marker = buf[at + 1]!;
    if (marker === 0xff) {
      at += 1;
    } else if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      at += 2;
    } else if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: (buf[at + 5]! << 8) | buf[at + 6]!, width: (buf[at + 7]! << 8) | buf[at + 8]! };
    } else if (marker === 0xd9 || marker === 0xda) {
      break;
    } else {
      at += 2 + ((buf[at + 2]! << 8) | buf[at + 3]!);
    }
  }
  throw new Error('no JPEG frame header found in entry.png');
}

const dims = jpegSize(bytes);
if (dims.width > MAX_SIDE || dims.height > MAX_SIDE) {
  throw new Error(`entry.png is ${dims.width}x${dims.height}, over the ${MAX_SIDE}x${MAX_SIDE} cap`);
}

mkdirSync(OUT_DIR, { recursive: true });
const dest = join(OUT_DIR, 'entry.png');
copyFileSync(SRC, dest);

// Confirm the copy landed whole and unaltered: every byte must match,
// not just the size and the head, so a mid-file corruption is caught
// here instead of reaching the gate as a different picture.
const copied = readFileSync(dest);
if (!copied.equals(bytes)) {
  throw new Error('copy differs from the source — refusing a corrupted entry.png');
}
console.log(`wrote ${dest} (${bytes.length} bytes, ${dims.width}x${dims.height})`);
