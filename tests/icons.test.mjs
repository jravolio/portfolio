import { test } from "node:test";
import assert from "node:assert/strict";
import { inflateSync } from "node:zlib";
import { icons } from "../scripts/icons.mjs";
import { render } from "../scripts/render.mjs";

const { "favicon.ico": ico, "apple-touch-icon.png": apple } = icons();

function pixels(png) {
  assert.ok(png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])));
  const side = png.readUInt32BE(16);
  assert.equal(png.readUInt32BE(20), side);
  assert.deepEqual([...png.subarray(24, 26)], [8, 2], "8-bit RGB, so iOS never fills transparency with black");
  const parts = [];
  for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12) {
    if (png.toString("latin1", at + 4, at + 8) === "IDAT") parts.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
  }
  const rows = inflateSync(Buffer.concat(parts));
  assert.equal(rows.length, (side * 3 + 1) * side);
  return { side, at: (x, y) => [...rows.subarray(y * (side * 3 + 1) + 1 + x * 3, y * (side * 3 + 1) + 4 + x * 3)] };
}

const entries = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => {
  const entry = 6 + 16 * i;
  const offset = ico.readUInt32LE(entry + 12);
  const length = ico.readUInt32LE(entry + 8);
  return {
    width: ico[entry], height: ico[entry + 1], bits: ico.readUInt16LE(entry + 6),
    offset, length, image: pixels(ico.subarray(offset, offset + length)),
  };
});

const isWarm = ([r, g, b]) => r > 150 && r - g > 60 && r - b > 60;

test("favicon.ico holds 16, 32 and 48 px entries that fill the file exactly", () => {
  assert.equal(ico.readUInt16LE(2), 1, "icon type");
  let next = 6 + 16 * entries.length;
  for (const { width, height, bits, offset, length, image } of entries) {
    assert.equal(offset, next, `${width} px entry starts where the previous one ends`);
    assert.equal(bits, 24, `${width} px entry declares the 24-bit RGB its PNG holds`);
    assert.equal(image.side, width);
    assert.equal(image.side, height);
    next += length;
  }
  assert.deepEqual(entries.map(e => e.image.side), [16, 32, 48]);
  assert.equal(next, ico.length);
});

test("each icon shows the red d20 in the middle of the night sky", () => {
  const images = [pixels(apple), ...entries.map(e => e.image)];
  assert.equal(images[0].side, 180);
  for (const { side, at } of images) {
    const quarter = Math.floor(side / 4);
    let centralWarm = 0;
    let first = side;
    let last = -1;
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        if (!isWarm(at(x, y))) continue;
        first = Math.min(first, x);
        last = Math.max(last, x);
        if (x >= quarter && x < side - quarter && y >= quarter && y < side - quarter) centralWarm++;
      }
    }
    assert.ok(centralWarm / (side - 2 * quarter) ** 2 > .5, `${side} px icon is mostly die in its central half`);
    assert.deepEqual(at(side - 1, 0), [3, 3, 16], `${side} px icon is night sky in its top right corner`);
    const right = side - 1 - last;
    assert.ok(Math.abs(first - right) <= Math.max(1, side / 16), `${side} px icon is centred: ${first} px left, ${right} px right`);
  }
});

test("the page head links both icons", () => {
  const head = render().split("</head>")[0];
  assert.match(head, /<link rel="icon" href="favicon\.ico">/);
  assert.match(head, /<link rel="apple-touch-icon" href="apple-touch-icon\.png">/);
});
