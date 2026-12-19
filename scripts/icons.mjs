import { readFileSync } from "node:fs";
import { crc32, deflateSync, inflateSync } from "node:zlib";

const SKY = [3, 3, 16];
const DIE_CENTRE = { x: 51, y: 37 };
const FRAME_WIDTH = 104;

function decode(png) {
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  if (png[24] !== 8 || png[25] !== 6) throw Error("Expected an 8-bit RGBA PNG");
  const parts = [];
  for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12) {
    if (png.toString("latin1", at + 4, at + 8) === "IDAT") parts.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
  }
  const rows = inflateSync(Buffer.concat(parts));
  const stride = width * 4 + 1;
  for (let y = 0; y < height; y++) {
    if (rows[y * stride]) throw Error("Expected unfiltered rows, as design/vintage/paint.mjs writes them");
  }
  return { width, height, rgba: (x, y) => rows.subarray(y * stride + 1 + x * 4, y * stride + 5 + x * 4) };
}

function cropAroundDie(sprite, side) {
  const left = DIE_CENTRE.x - side / 2;
  const top = DIE_CENTRE.y - side / 2;
  const rgb = new Float64Array(side * side * 3);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const sx = left + x;
      const sy = top + y;
      const [r, g, b, a] = sx >= 0 && sy >= 0 && sx < FRAME_WIDTH && sy < sprite.height ? sprite.rgba(sx, sy) : [0, 0, 0, 0];
      [r, g, b].forEach((v, c) => (rgb[(y * side + x) * 3 + c] = (v * a + SKY[c] * (255 - a)) / 255));
    }
  }
  return rgb;
}

function spans(from, to) {
  const scale = from / to;
  return Array.from({ length: to }, (_, i) => {
    const start = i * scale;
    const end = start + scale;
    const taps = [];
    for (let s = Math.floor(start); s < end; s++) taps.push([s, (Math.min(end, s + 1) - Math.max(start, s)) / scale]);
    return taps;
  });
}

function areaResize(rgb, from, to) {
  const out = Buffer.alloc(to * to * 3);
  const taps = spans(from, to);
  for (let y = 0; y < to; y++) {
    for (let x = 0; x < to; x++) {
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (const [sy, wy] of taps[y]) for (const [sx, wx] of taps[x]) sum += rgb[(sy * from + sx) * 3 + c] * wy * wx;
        out[(y * to + x) * 3 + c] = Math.round(sum);
      }
    }
  }
  return out;
}

function num(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([num(data.length), body, num(crc32(body))]);
}

function png(rgb, side) {
  const header = Buffer.concat([num(side), num(side), Buffer.from([8, 2, 0, 0, 0])]);
  const rows = Buffer.alloc((side * 3 + 1) * side);
  for (let y = 0; y < side; y++) rgb.copy(rows, y * (side * 3 + 1) + 1, y * side * 3, (y + 1) * side * 3);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ side, bytes }, i) => {
    const entry = 6 + 16 * i;
    header.set([side, side], entry);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(24, entry + 6);
    header.writeUInt32LE(bytes.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += bytes.length;
  });
  return Buffer.concat([header, ...images.map(image => image.bytes)]);
}

export function icons() {
  const sprite = decode(readFileSync(new URL("../src/assets/atlas/master.png", import.meta.url)));
  const icon = (crop, side) => png(areaResize(cropAroundDie(sprite, crop), crop, side), side);
  return {
    "favicon.ico": ico([16, 32, 48].map(side => ({ side, bytes: icon(64, side) }))),
    "apple-touch-icon.png": icon(90, 180),
  };
}
