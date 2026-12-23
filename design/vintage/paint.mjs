import { deflateSync, crc32 } from "node:zlib";
import { writeFileSync } from "node:fs";

let w, h, p, seed;
const num = (n) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
};
function chunk(type, data) {
  const b = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([num(data.length), b, num(crc32(b))]);
}
// A zero pixel is transparent on the cutouts, opaque black on the landscapes.
function save(name, cutout = false) {
  const channels = cutout ? 4 : 3;
  const rows = Buffer.alloc((channels * w + 1) * h);
  p.forEach((v, i) => {
    const offset = Math.floor(i / w) + 1 + i * channels;
    rows.writeUIntBE(v, offset, 3);
    if (cutout && v) rows[offset + 3] = 255;
  });
  const header = Buffer.concat([num(w), num(h), Buffer.from([8, cutout ? 6 : 2, 0, 0, 0])]);
  writeFileSync(
    new URL(name + ".png", import.meta.url),
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk("IHDR", header),
      chunk("IDAT", deflateSync(rows, { level: 9 })),
      chunk("IEND", Buffer.alloc(0)),
    ]),
  );
}
function start(width, height, bg = 0) {
  w = width;
  h = height;
  p = new Uint32Array(w * h).fill(bg);
  seed = 8539;
}
const { sin, cos, abs, min, max, floor, round, sqrt, exp, PI, hypot } = Math;
function rnd() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const R = (n) => floor(rnd() * n);
function dot(x, y, c) {
  x = round(x);
  y = round(y);
  if (x >= 0 && x < w && y >= 0 && y < h) p[y * w + x] = c;
}
function rect(x, y, a, b, c) {
  for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) dot(x + i, y + j, c);
}
function line(x, y, x1, y1, c) {
  const d = max(abs(x - x1), abs(y - y1)) || 1;
  for (let i = 0; i <= d; i++) dot(x + ((x1 - x) * i) / d, y + ((y1 - y) * i) / d, c);
}
function ell(x, y, rx, ry, c) {
  for (let j = -ry; j <= ry; j++) {
    const v = round(rx * sqrt(1 - (j * j) / (ry * ry)));
    rect(x - v, y + j, 2 * v + 1, 1, c);
  }
}
// Four-by-four Bayer threshold for the colour ramps.
function grid(x, y) {
  return [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][(x & 3) + 4 * (y & 3)] / 16;
}
const clamp = (v) => min(1, max(0, v));
function mix(a, b, t) {
  t = clamp(t);
  const f = (n) => round(((a >> n) & 255) * (1 - t) + ((b >> n) & 255) * t);
  return (f(16) << 16) | (f(8) << 8) | f(0);
}
function ramp(colors, t, x, y, steps = 6) {
  const v = (colors.length - 1) * clamp(t),
    i = floor(v);
  return mix(colors[i], colors[min(colors.length - 1, i + 1)], floor((v - i) * steps + grid(x, y)) / steps);
}
function gleam(x, y, l, c) {
  line(x - l, y, x + l, y, c);
  line(x, y - l, x, y + l, c);
  dot(x, y, 0xfffcdd);
}
function stars(N, base, limit) {
  for (let q = 0; q < N; q++) {
    const x = R(w),
      y = R(limit),
      b = rnd();
    if (b < 0.023) gleam(x, y, 1 + R(2), 0xc28bff);
    else dot(x, y, mix(base, 0xffdfae, rnd() ** 2));
  }
}
function castle(small) {
  start(small ? 212 : 720, small ? 493 : 450);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const t = y / h,
        u = x / w,
        r = abs(u - 0.5) * 2;
      const dust =
        sin(x * 0.07 + sin(y * 0.06) * 2 + y * 0.11) +
        sin(x * 0.037 + y * 0.024) * 2 +
        sin(x * 0.177 - y * 0.04 + cos(x * 0.13));
      const fog = exp(-(((t - 0.43 + sin(u * 8) * 0.16) * 6) ** 2)) * (0.58 + dust * 0.1);
      const v = (0.04 + 0.48 * t + 0.7 * fog + 0.12 * sin(x * 0.02) + dust * 0.014) * (0.2 + 0.89 * r ** 3);
      dot(x, y, ramp([0x080618, 0x150d34, 0x331450, 0x702d87, 0xb55091, 0xf5a696], v, x, y, 4));
    }
  stars(small ? 80 : 490, 0x543679, h * 0.88);
  if (!small) {
    const u = w - 55,
      v = 76;
    for (let y = -55; y <= 55; y++)
      for (let x = -55; x <= 55; x++) {
        const r = hypot(y, x);
        dot(u + x, v + y, ramp([p[(v + y) * w + u + x], 0x773b89, 0xc582bd], clamp(1 - r / 55) ** 2, x, y, 3));
        if (r < 17 && hypot(x - 6, y + 5) > 16) dot(u + x, v + y, r < 16 ? 0xffde9d : 0xfaa589);
      }
    for (const [x, y] of [
      [612, 70],
      [624, 89],
      [633, 79],
      [82, 93],
      [99, 86],
    ]) {
      for (const s of [-1, 1]) {
        line(x, y, x + s * 3, y - 3, 0x0d091f);
        line(x + s * 3, y - 3, x + s * 6, y - 2, 0x0d091f);
        line(x, y, x + s * 3, y - 2, 0x0d091f);
      }
      rect(x - 1, y, 3, 2, 0x0d091f);
    }
  }
  for (let z = 0; z < 3; z++)
    for (let x = 0; x < w; x++) {
      const dist = abs(x / w - 0.5) * 2,
        y = h * (0.84 + 0.073 * z - 0.29 * dist) + 10 * sin(x * 0.06 + z * 2) + 11 * cos(x * 0.08 + z) + R(4);
      rect(x, y, 1, h - y, [0x28143c, 0x190f31, 0x0a0719][z]);
    }
  function tower(x, y, r, spire, lit, flag = false) {
    const base = 0x100b23;
    rect(x - r, y, r * 2 + 1, h - y, base);
    rect(x - r + 1, y, r - 2, 118, 0x241139);
    rect(x - r, y, 1, h - y, 0x58285e);
    for (let i = 1; i < 110; i++) if (i % 4 === 0) rect(x - r + 1, y + i, 2 + R(r), 1, 0x130a28);
    for (let i = 0; i < 75; i++) rect(x - r + R(r), y + R(104), 1 + R(3), 1, rnd() < 0.6 ? 0x190c31 : 0x321841);
    rect(x - r - 2, y, r * 2 + 5, 4, 0x12091d);
    rect(x - r - 1, y + 4, r * 2, 1, 0x6a3263);
    if (spire) {
      for (let j = 0; j < spire; j++) {
        const a = round((r + 4) * (j / spire) ** 1.37);
        rect(x - a, y - spire + j, 1 + 2 * a, 1, base);
        rect(x - a, y - spire + j, round(a * 0.65), 1, [0x522153, 0x3c1854, 0x301448][j % 3]);
      }
      line(x, y - spire - 9, x, y - spire + 4, 0x0d091c);
      if (flag) {
        dot(x, y - spire - 10, 0xffb661);
        for (let i = 0; i < 18; i++)
          rect(x - i - 1, y - spire - 8 + sin(i * 0.36) * 1.5, 1, 8 - i * 0.44, i % 10 < 6 ? 0xdc3652 : 0xb11e48);
      }
    } else for (let i = -r - 1; i <= r; i += 5) rect(x + i, y - 4, 3, 5, 0x170b2a);
    for (let j = 0; j < 5; j++)
      for (let i = -1; i <= 1; i++) {
        const k = x + i * floor(r * 0.59),
          u = y + 12 + j * 20,
          color = rnd() < lit ? 0xfe9635 : 0x080418;
        rect(k - 1, u, 3, 7, 0x080518);
        rect(k, u - 1, 1, 7, color);
        if (color > 0x800000) rect(k - 1, u + 1, 2, 4, 0xffdb66);
      }
  }
  if (!small) {
    for (const [x, y, r, s, flag] of [
      [90, 210, 7, 34],
      [12, 191, 9, 44],
      [28, 171, 8, 0],
      [53, 146, 11, 48, 1],
      [68, 185, 10, 48],
      [41, 195, 9, 0],
      [22, 213, 13, 35],
      [6, 217, 12, 0],
      [85, 248, 14, 0],
      [46, 237, 17, 0],
      [707, 206, 11, 60],
      [686, 238, 12, 0],
      [661, 192, 9, 48, 1],
      [647, 222, 10, 38],
      [631, 260, 11, 46],
      [681, 269, 14, 52],
      [712, 262, 16, 0],
    ])
      tower(x, y, r, s, 0.43, flag);
  }
  function pine(x, y, L, c) {
    rect(x, y, 2, L, c);
    for (let j = 0; j < L; j++) {
      const span = j * 0.16 * (0.48 + rnd() * 0.7) * (0.68 + (j % 8) * 0.06);
      line(x, y + j, x + span, y + j + span * 0.4, c);
      line(x, y + j, x - span, y + j + span * 0.6, c);
    }
  }
  for (let z = 0; z < 3; z++)
    for (let x = 0; x < w; x++) {
      const y = h - 30 + z * 22 - 104 * (abs(x / w - 0.5) * 2) ** 2 - 14 * cos(x * 0.06);
      const c = [0x160d2b, 0x0c0819, 0x060514][z];
      rect(x, y, 1, h, c);
      if (rnd() < 0.2) pine(x, y - R(65), 85, c);
    }
  save("castle" + (small ? "-phone" : ""));
}
castle(false);
castle(true);
function rio(mobile) {
  start(mobile ? 212 : 720, mobile ? 494 : 450);
  const horizon = mobile ? 142 : 244,
    sunX = mobile ? 28 : 51;
  for (let y = 0; y < horizon; y++)
    for (let x = 0; x < w; x++) {
      const t = y / horizon,
        edge = abs(x / w - 0.5) * 2;
      const warm = exp(-(((x - sunX) / 135) ** 2) - ((y - horizon) / 84) ** 2);
      const v = t ** 1.6 * (0.77 + 0.22 * edge ** 2) + warm * 0.1 + 0.025 * sin(x * 0.02 + y * 0.027);
      const c = ramp([0x090822, 0x21164b, 0x562b77, 0xab488e, 0xff796d, 0xffcd6c], v, x, y, 5);
      dot(x, y, c);
    }
  stars(mobile ? 64 : 300, 0x6a499b, horizon * 0.64);
  const cloud = [0xc064a7, 0xee6c8c, 0xfe9579, 0xffb679];
  for (let i = 0; i < 95; i++) {
    const y = round((0.5 + rnd() * 0.48) * horizon),
      x = R(w),
      len = R(65),
      c = cloud[max(0, floor((y / horizon) * 8 - 4))];
    if (x > 0.21 * w && x < 0.76 * w) continue;
    for (let j = 0; j < len; j++) {
      const height = round(1 + (1 + sin(j * 0.32) + sin(j * 0.11)) * (j / len)) * (R(4) ? 1 : 0.45);
      rect(x + j, y, 1, height, mix(p[y * w + x], c, 0.37));
    }
    rect(x + R(10), y + 3, len * 0.4, 1, mix(p[y * w + x], c, 0.41));
  }
  const size = mobile ? 10 : 21;
  for (let j = -size; j <= size; j++) {
    const a = floor(sqrt(size ** 2 - j * j));
    if (j > 2 && j % 5 === 1) continue;
    rect(sunX - a, horizon - 42 + j, a * 2 + 1, 1, mix(0xfff9ba, 0xffbd63, ((j + size) / size) * 0.52));
  }
  for (let z = 0; z < 3; z++)
    for (let x = 0; x < w; x++) {
      const a =
        18 - z * 5 + sin(x * 0.054 + 4 * z) * 8 + abs(cos(x * 0.108 - z)) * 4 + sin(x * 0.21) * 2 + rnd() * 2;
      rect(x, horizon - a + z * 2, 1, a, [0xab527b, 0x76396b, 0x382454][z]);
    }
  const u = mobile ? w - 12 : w - 44,
    k = mobile ? 0.58 : 1;
  for (let x = 0; x < w; x++) {
    const dx = (x - u) / k;
    const rise =
      (99 * exp(-(abs(dx / 21) ** 3.25)) +
        exp(-(((dx + 22) / 27) ** 2)) * 20 +
        exp(-(((dx + 55) / 22) ** 2)) * 29 +
        exp(-(((dx - 34) / 24) ** 2)) * 35 +
        12) *
      k;
    const hi = horizon - rise + sin(dx * 0.94) + rnd() * 2;
    rect(x, hi, 1, rise + 2, 0x3f245b);
    for (let y = ceil(hi); y < horizon; y++) {
      let v = sin((x + y * 0.22) * 0.9) + cos((x + y * 0.16) * 0.35) + sin(x * 0.95 - y * 0.2);
      const light = y - (v + 1) * 3 < hi + (dx < -5 ? 6 : 0);
      dot(x, y, light && dx < -6 ? (v > 1.3 ? 0xa64a75 : 0x71315e) : v + rnd() * 3 > 2.9 ? 0x392659 : 0x231d44);
    }
  }
  const top = horizon - 118 * k;
  rect(u - 7, top - 5, 16, 5, 0x201e40);
  rect(u - 3, top - 9, 1, 7, 0x171938);
  dot(u - 3, top - 9, 0xff7765);
  const destX = u - (mobile ? 56 : 112),
    destY = horizon - 47 * k;
  line(u - 3, top - 6, destX, destY, 0x141332);
  line(u - 3, top - 4, destX, destY + 2, 0x40204e);
  const cartX = u - (mobile ? 28 : 40),
    cartY = round(top - 5 + ((destY - top + 4) * (u - cartX)) / (u - destX));
  rect(cartX - 1, cartY, 2, 6, 0x151437);
  rect(cartX - 5, cartY + 5, 10, 7, 0x241934);
  rect(cartX - 4, cartY + 6, 3, 3, 0xffd17c);
  rect(cartX, cartY + 6, 4, 3, 0xff9556);
  rect(cartX - 4, cartY + 10, 8, 2, 0xdf414c);
  for (let x = 0; x < w; x++)
    if (x < u - 19 * k || x > u + 16 * k) {
      const level = horizon - 11 - 7 * sin(x * 0.045) - 5 * cos(x * 0.06) - R(3);
      rect(x, level, 1, horizon - level, 0x151335);
    }
  for (let i = 0; i < w * 0.78; i++) {
    const x = R(w),
      hi = R(9),
      v = horizon - hi;
    rect(x, v, 3 + R(5), hi, 0x262049);
    for (let j = v + 1; j < horizon; j += 2)
      if (rnd() < 0.48) rect(x, j, 1 + R(2), 1, [0xffbd62, 0xff8b79, 0xd78abe, 0x595486][R(4)]);
  }
  for (let y = horizon; y < h; y++)
    for (let x = 0; x < w; x++) {
      let t = (y - horizon) / (h - horizon);
      let c = ramp([0x6c5494, 0x31376e, 0x20275c, 0x0d183d, 0x0b102b], t ** 0.63, x, y, 5);
      if (abs(x - sunX) < R(28) + t * 18 && y % 3 === 0) c = mix(c, 0xff8367, (1 - t) ** 3 * 0.85);
      dot(x, y, c);
    }
  for (let i = 0; i < 2400; i++) {
    const x = R(w),
      y = horizon + R(h - horizon),
      shine = abs(x - sunX) < R(24) + 6;
    const t = (y - horizon) / (h - horizon);
    rect(
      x,
      y,
      R(17),
      1,
      mix(
        p[y * w + x],
        shine ? 0xffdb77 : rnd() < 0.35 ? 0x0b122c : 0x4ea2c0,
        (shine ? 0.97 : 0.42) * rnd() * (1 - t),
      ),
    );
  }
  for (let j = 0; j < 2; j++)
    for (let x = 0; x < w; x++) {
      const t = x / w;
      const a = (1 - clamp(min(t, 1 - t) * 4)) ** 1.7;
      const y = round(h - 24 + 3 * sin(x * 0.17) + 11 * sin(x * 0.037) - a * 117 + j * 56 + R(6));
      rect(x, y, 1, h - y, j ? 0x080919 : 0x131033);
      if (rnd() < 0.28) {
        const tall = 5 + R(18),
          c = [0x19163d, 0x131334, 0x29214c][R(3)];
        rect(x, y - tall, 8, tall, c);
        for (let i = 0; i < tall - 2; i += 3)
          for (let k = 1; k < 7; k += 3)
            if (rnd() < 0.4) rect(x + k, y - tall + i, 2, 1, [0xe5845b, 0x5979ab, 0xffc167, 0xffb096][R(4)]);
      }
    }
  save("rio" + (mobile ? "-phone" : ""));
}
const ceil = Math.ceil;
rio(false);
rio(true);

// The two broad sides of the nebula fall outside the central reading area.
start(720, 450, 0x08051a);
for (let y = 0; y < h; y++)
  for (let x = 0; x < w; x++) {
    const s =
      0.68 +
      0.12 * sin(x * 0.047 + y * 0.029) +
      0.1 * cos(y * 0.078) +
      0.12 * sin(y * 0.149 - x * 0.067) +
      0.2 * cos(x * 0.014 + y * 0.044);
    dot(x, y, ramp([0x050414, 0x10082a, 0x260d49, 0x531856], (abs(x / w - 0.5) * 2) ** 2 * s, x, y, 4));
  }
stars(820, 0x2d265d, 450);
function planet(x, y, r, pal, angle, ring) {
  function band(front) {
    for (let i = 0; i < 5; i++) {
      const rad = (1.35 + 0.115 * i) * r;
      if (i === 3) continue;
      for (let j = 0; j <= 400; j++) {
        const a = (PI * j) / 400,
          dx = rad * cos(a),
          dy = rad * sin(a) * 0.25 * (front ? 1 : -1);
        dot(x + dx * cos(angle) + dy * sin(angle), y - dx * sin(angle) + dy * cos(angle), ring[i]);
      }
    }
  }
  if (ring) band(false);
  for (let j = -r; j <= r; j++)
    for (let i = -r; i <= r; i++) {
      const d = hypot(i, j) / r;
      if (d > 1) continue;
      let v = (1 - d) * 0.27 + 0.42 - ((0.65 * i + j) / r) * 0.28;
      v +=
        0.16 * sin((j * cos(angle) + i * sin(angle) - 5 * d) * 0.67) +
        0.05 * cos((j * cos(angle) + i * sin(angle)) * 1.36);
      if (d > 0.97) v += 0.29;
      dot(x + i, y + j, ramp(pal, v, x + i, y + j, 2));
    }
  if (ring) band(true);
}
const pink = [0x190934, 0x562893, 0xd535ab, 0xff76c4, 0xffdf8f],
  jade = [0x0d0e44, 0x1e26a6, 0x07c7db, 0x61ffb6, 0xffffbf];
planet(62, 95, 24, pink, 0.54, [0xd61fa2, 0xffb5c5, 0xffffb3, 0, 0x7b68db]);
planet(665, 338, 28, jade, -0.39, [0x119ade, 0x75ddfc, 0x92ffff, 0, 0xfd8bdb]);
planet(660, 65, 11, jade, 0.18);
planet(57, 342, 8, pink, -0.7);
function star(x, y, r, a, b) {
  for (let pass = 0; pass < 3; pass++)
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++) {
        const m = r - pass * 2;
        if (abs(i * j) < m * (m * 0.049) && abs(i) + abs(j) <= m) dot(x + i, y + j, [a, b, 0xfffba6][pass]);
      }
}
for (const [x, y, r] of [
  [37, 136, 9],
  [92, 47, 10],
  [55, 391, 12],
  [626, 384, 13],
  [687, 101, 12],
  [641, 189, 11],
  [291, 402, 8],
  [697, 292, 9],
  [106, 368, 7],
  [129, 71, 7],
])
  star(x, y, r, 0xf16fc4, 0xffefa8);
function meteor(x, y, len) {
  for (let t = 0; t < len; t++) {
    for (let j = 0; j < 5; j++)
      if (rnd() > (t / len) ** 1.4)
        dot(x + t, y - t * 0.68 + j, [0x7740c5, 0x9357ec, 0xff72db, 0xffc9ff, 0xfb3ac0][j]);
  }
  star(x, y, 10, 0x9322ae, 0xffe6f4);
}
meteor(597, 74, 56);
meteor(58, 243, 38);
meteor(575, 427, 53);
save("orbit");

function poly(v, c) {
  for (let y = 0; y < h; y++) {
    const cuts = [];
    for (let i = 0; i < v.length; i += 2) {
      const x0 = v[i],
        y0 = v[i + 1],
        x1 = v[(i + 2) % v.length],
        y1 = v[(i + 3) % v.length];
      if (y >= min(y0, y1) && y < max(y0, y1)) cuts.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
    }
    cuts.sort((a, b) => a - b);
    for (let i = 0; i < cuts.length; i += 2) rect(round(cuts[i]), y, round(cuts[i + 1]) - round(cuts[i]), 1, c);
  }
}
function path(v, c) {
  for (let i = 2; i < v.length; i += 2) line(v[i - 2], v[i - 1], v[i], v[i + 1], c);
}
function ball(x, y, r, colors, tex = (i, j, z) => 0) {
  for (let j = -r; j <= r; j++)
    for (let i = -r; i <= r; i++) {
      const d = hypot(i, j) / r;
      if (d > 1) continue;
      const z = sqrt(1 - d * d);
      const light = clamp(0.19 + ((-i - j) * 0.37) / r + 0.43 * z + tex(i, j, z));
      dot(x + i, y + j, ramp(colors, light + (d > 0.954 ? 0.14 : 0), i, j, 3));
    }
}
function band(x, y, r, b, front, colors) {
  for (let k = 0; k < colors.length; k++)
    if (colors[k])
      for (let q = 0; q < 430; q++) {
        const a = (PI * q) / 430,
          dx = (r + k) * cos(a),
          dy = (r + k) * sin(a) * 0.26 * (front ? 1 : -1);
        dot(x + dx * cos(b) + dy * sin(b), y - dx * sin(b) + dy * cos(b), colors[k]);
      }
}
const ink = 0x100b2e,
  ivory = 0xfffce9,
  cyan = 0x64efff,
  gold = 0xffcd46;
start(244, 208, 0x030310);
for (let i = 0; i < 458; i++) {
  const x = R(w),
    y = R(h),
    b = rnd() ** 3;
  const lum = mix(0x252044, i % 3 ? 0xfff5dc : 0x9da9ff, b);
  if (i % 12 === 0) {
    let r = 3 + R(3);
    for (let j = -r; j <= r; j++)
      for (let k = -r; k <= r; k++)
        if (hypot(k, j) < r) dot(x + k, y + j, mix(0x030310, lum, 0.48 * (1 - hypot(k, j) / r) ** 3));
    if (i % 48 === 0) gleam(x, y, 1, 0x8987ac);
  }
  dot(x, y, lum);
}
save("stars");

// Each depth gets a synchronized strip. The first column is the motion-free illustration.
function strip(name, count, draw, height = 76, width = 104) {
  const layers = [];
  for (let i = 0; i < count; i++) {
    start(width, height);
    const frame = [p];
    const next = () => {
      p = new Uint32Array(width * height);
      frame.push(p);
    };
    const bob = draw((2 * PI * i) / count, i, next) ?? 0;
    frame.forEach((plane, index) => {
      const pixels = layers[index] ??= new Uint32Array(width * count * height);
      for (let y = max(0, -bob); y < min(height, height - bob); y++) {
        pixels.set(plane.subarray(y * width, (y + 1) * width), ((y + bob) * count + i) * width);
      }
    });
  }
  w = width * count;
  layers.forEach((pixels, index) => {
    p = pixels;
    save("../../src/assets/atlas/" + name + (index ? "-" + index : ""), true);
  });
}

function orbit(x, y, radius, tilt, colors, phase) {
  return (front) => {
    band(x, y, radius, tilt, front, colors);
    for (let i = 6; i >= 0; i--) {
      const t = phase - i / 30;
      if ((sin(t) >= 0) !== front) continue;
      const dx = (radius + 2) * cos(t), dy = (radius + 2) * sin(t) * .26;
      const px = x + dx * cos(tilt) + dy * sin(tilt);
      const py = y - dx * sin(tilt) + dy * cos(tilt);
      if (i) ell(px, py, i < 4 ? 1 : 0, 1, i < 4 ? ivory : colors[1]);
      else gleam(px, py, 3, ivory);
    }
  };
}

strip("engineer", 36, (phase, frame) => {
  const violet = [0x160546, 0x390885, 0x701fde, 0x9762ff, 0xd1a5ff, 0xffdfff];
  const rings = [0x75ff99, 0x22f6ff, 0x235edc, 0x1d7ed6, 0, 0x56e5ff, 0xdcf7ff];
  const ring = orbit(51, 42, 42, .29 + .09 * sin(phase), rings, phase + 2.7);
  ring(false);
  ball(51, 41, 29, violet, (x, y, z) => 0.074 * sin(y * 0.85 + z * 2 + x * 0.13 - phase));
  poly([28, 15, 62, 7, 82, 12, 81, 48, 42, 59, 25, 48], ink);
  poly([29, 15, 62, 8, 80, 12, 46, 22], 0xf4dddb);
  poly([57, 18, 80, 12, 78, 45, 57, 51], 0x72527e);
  for (let i = 0; i < 7; i++) line(63 + i * 2, 22 - i * 0.5, 63 + i * 2, 33 - i * 0.5, 0x402a62);
  poly([26, 15, 60, 17, 60, 52, 25, 49], 0xa786ab);
  rect(26, 16, 33, 30, 0xf7decd);
  rect(27, 17, 31, 28, 0xd5babc);
  rect(29, 19, 27, 23, 0x64506f);
  rect(30, 20, 25, 21, 0x152337);
  rect(31, 21, 23, 18, 0x07332b);
  if (frame < 16 || frame >= 30) {
    path([34, 25, 39, 29, 34, 33], 0x53ff90);
    path([35, 25, 40, 29, 35, 33], 0xabff88);
    if (frame % 8 < 5) rect(41, 32, 8, 2, 0x89ff62);
  } else {
    const heart = ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"];
    const size = frame >= 20 && frame <= 27 ? 3 : 2;
    for (let j = 0; j < heart.length; j++)
      for (let i = 0; i < 7; i++) if (heart[j][i] === "1")
        rect(42 + (i - 3.5) * size, 30 + (j - 3) * size, size, size, j === 0 ? 0xffc7da : 0xff548b);
  }
  rect(49, 43, 5, 1, frame % 4 ? 0xa0ff58 : 0x3c9b57);
  poly([24, 49, 60, 50, 78, 44, 74, 51, 60, 58, 22, 55], 0x614f79);
  poly([23, 48, 59, 50, 59, 56, 22, 54], 0xdac6c2);
  rect(39, 51, 16, 2, ink);
  ring(true);
  gleam(59, 15, round(2 + 2 * cos(phase)), ivory);
});

// A regular icosahedron viewed face-on. Two rings of three vertices and their antipodes.
const points = [];
for (const z of [sqrt((5 + 2 * sqrt(5)) / 15), -sqrt((5 - 2 * sqrt(5)) / 15)]) {
  for (let i = 0; i < 3; i++) {
    const a = i * 2 * PI / 3, r = sqrt(1 - z * z);
    const v = [r * sin(a), -r * cos(a), z];
    points.push(v, v.map(n => -n));
  }
}
const faces = [];
const adjacent = (a, b) => hypot(...points[a].map((n, k) => n - points[b][k])) < 1.06;
for (let a = 0; a < 12; a++)
  for (let b = a + 1; b < 12; b++)
    for (let c = b + 1; c < 12; c++)
      if (adjacent(a, b) && adjacent(a, c) && adjacent(b, c)) faces.push([a, b, c]);

strip("master", 36, (phase, frame) => {
  const edges = [0x8c3417, 0xf97505, 0xffdf38, ivory, 0xffcd50, 0xe85216];
  const ring = orbit(51, 38, 44, .48 + .04 * sin(phase), edges, phase + .6);
  ring(false);
  const turn = PI * (1 - cos(PI * clamp((frame - 9) / 18)));
  const tilt = .54 * sin(turn);
  const rotate = ([x, y, z]) => {
    const depth = z * cos(turn) - x * sin(turn);
    return [x * cos(turn) + z * sin(turn), y * cos(tilt) - depth * sin(tilt), y * sin(tilt) + depth * cos(tilt)];
  };
  const corners = points.map(rotate);
  const radius = 33 + 2 * sin(turn / 2);
  const screen = ([x, y]) => [round(51 + radius * x), round(37 + radius * y)];
  for (const [a, b, c] of faces) {
    const vertices = [corners[a], corners[b], corners[c]];
    const [x, y, z] = [0, 1, 2].map(k => vertices.reduce((s, v) => s + v[k], 0) / 2.384);
    if (z <= 0) continue;
    const light = clamp(.24 + .33 * z - .39 * x - .51 * y);
    const shade = light < .6 ? mix(0x530d42, 0xf31836, light / .6) : mix(0xf31836, 0xff9f64, (light - .6) * 2.5);
    const triangle = vertices.flatMap(screen);
    poly(triangle, shade);
    path([...triangle, ...triangle.slice(0, 2)], mix(0xee6336, 0xffef92, light));
    if (a === 0 && b === 2 && c === 4) {
      const digits = ["11100111", "00100101", "11100101", "10000101", "11100111"];
      const at = (u, v) => screen(rotate([(2 * u - 8) / radius, (2 * v - 4) / radius, points[0][2]]));
      for (let j = 0; j < 5; j++) for (let i = 0; i < 8; i++) {
        if (digits[j][i] === "1") poly([...at(i,j), ...at(i+1,j), ...at(i+1,j+1), ...at(i,j+1)], 0xfff4b4);
      }
    }
  }
  ring(true);
  if (corners[9][2] > 0) gleam(...screen(corners[9]), round(2 + 2 * cos(phase)), ivory);
});

// Coarse coastlines in degrees, sampled through a spinning sphere.
start(360, 180);
for (const coast of [
  [-168,66,-150,71,-130,69,-114,72,-97,68,-83,73,-64,68,-61,52,-54,47,-69,44,-81,31,-80,25,-84,30,-98,27,-91,18,-86,21,-82,11,-77,8,-86,9,-108,22,-118,34,-125,52,-140,59,-162,54,-153,62],
  [-73,79,-51,84,-20,81,-22,69,-45,60,-53,67],
  [-80,9,-70,12,-59,8,-50,0,-35,-6,-39,-18,-49,-27,-57,-36,-66,-44,-65,-55,-73,-51,-74,-22,-81,-6,-77,1],
  [-17,16,-11,28,-6,36,11,37,23,32,33,31,43,12,51,12,43,0,39,-17,33,-26,25,-35,17,-34,11,-17,13,-4,8,4,-5,5,-15,10],
  [48,-13,50,-15,47,-25,44,-24,44,-18],
  [-10,36,-9,43,-1,44,-5,48,8,54,9,58,4,60,21,71,35,69,34,60,50,68,85,73,114,71,158,66,179,67,170,57,156,58,162,50,145,56,138,46,130,41,127,33,121,40,120,26,109,20,105,6,98,16,96,23,88,22,78,7,69,23,54,27,51,17,44,12,35,31,28,37,15,41,13,45,9,44,12,37,7,43,1,42,-5,36],
  [-6,50,-6,59,1,53], [130,31,142,45,144,42,136,32],
  [112,-21,122,-16,131,-12,136,-16,142,-10,154,-27,146,-39,132,-32,114,-35],
  [94,5,106,-3,115,-8,108,-9,98,-2],[110,0,118,7,119,-4,113,-5],[130,-3,141,-1,151,-9,139,-8],
  [167,-46,178,-36,176,-42,169,-48],
]) poly(coast.map((n, i) => i % 2 ? 90 - n : 180 + n), 1);
const land = p;
strip("rio-world", 48, phase => {
  const ocean = [0x121045, 0x141698, 0x1265ef, 0x07d9eb, 0x75ffde, 0xe7fff7];
  const forest = [0x064439, 0x209049, 0x66cc27, 0xd0fb71];
  ball(51, 37, 32, ocean, (i, j, z) => .04 * cos(j * z + phase * 2));
  for (let y = 5; y <= 69; y++) {
    for (let x = 19; x <= 83; x++) {
      const dx = (x - 51) / 32, dy = (y - 37) / 32;
      if (dx * dx + dy * dy > 1) continue;
      const z = sqrt(1 - dx * dx - dy * dy);
      const lon = Math.atan2(dx, z) + phase - 1.02;
      const row = floor(90 + Math.asin(dy) * 180 / PI);
      const col = floor(540 + lon * 180 / PI) % 360;
      const light = clamp(.41 + .46 * z - .28 * dx - .2 * dy + rnd() * .1);
      if (land[row * 360 + col]) dot(x, y, ramp(forest, light, x, y, 3));
      const cloud = lon + phase;
      if (abs(dy) > .94 || (cos(dy * 23 + sin(cloud * 3) * 1.6) > .94 && sin(cloud * 5 + dy * 15) > .14))
        dot(x, y, mix(0x4161ad, 0xf0ffff, light));
    }
  }
  rect(62, 33, 2, 22, gold);
  rect(62, 33, 1, 22, ivory);
  for (let i = 0; i < 25; i++) {
    const wave = round(2.4 * sin(i * .26 - phase * 5) * i / 24);
    for (let j = -8; j <= 8; j++) {
      const u = i - 12;
      let c = abs(j) === 8 || abs(u) === 12 ? 0x063e36 : 0x21c83b;
      if (abs(u) + abs(j) * 1.7 < 11) c = 0xfffb41;
      if (hypot(u, j) < 4) c = j === round(.27 * u) ? ivory : 0x2125ac;
      dot(i + 62, 39 + wave + j, c);
    }
  }
  gleam(34, 12, round(2 + 2 * cos(phase * 2)), ivory);
});

strip("code", 36, (phase, frame, next) => {
  ball(53, 38, 31, [0x151136, 0x332772, 0x5042af, 0x937be5, 0xb0a7ff, 0xf4eaff], (x, y, z) => 0.03 * sin(y * 0.7));
  for (let n = 0; n < 60; n++) {
    const lon = rnd() * 2 * PI + phase, y = R(52) - 26;
    const r = R(4) + 1;
    const x = sqrt(31 ** 2 - y ** 2) * sin(lon);
    if (cos(lon) < .24 || hypot(x, y) + r >= 31) continue;
    const width = max(1, round(r * cos(lon)));
    ell(53 + x, 39 + y, width, r, 0x9488db);
    ell(53 + x, 38 + y, width, r, x > 0 ? 0x251853 : 0x564099);
  }
  gleam(39, 12, round(2 + 2 * cos(phase * 2)), ivory);
  next();
  ell(53, 35, 20, 20, 0xfffbef);
  ell(53, 34, 15, 12, 0x171329);
  poly([39, 33, 38, 20, 47, 25, 58, 25, 67, 20, 66, 34], 0x171329);
  ell(52, 52, 7, 10, 0x171329);
  const curl = round(4 * sin(phase * 2));
  for (let i = 0; i < 3; i++)
    path([47, 53 + i, 41, 52 + i, 37, 47 + i, 33, 45 + curl + i, 31, 45 + curl + i], 0x171329);
  next();
  for (const x of [46, 59]) {
    const blink = frame === 13 || frame === 16;
    if (blink) rect(x - 1, 34, 4, 1, gold);
    else {
      const pupil = x + round(2 * sin(phase));
      rect(pupil - 1, 32, 3, 5, gold);
      rect(pupil - 1, 32, 2, 2, ivory);
    }
  }
});

strip("network", 32, (phase, frame, next) => {
  const blue = [0x100e73, 0x0831b9, 0x0375e2, 0x2bafff, 0x60dcff, 0xeeffff];
  const sat = [0x6771fd, 0xad6dff, 0x5feaff, ivory, 0x60efff];
  const ring = orbit(52, 38, 44, -.27 + .15 * sin(phase), sat, phase + .48);
  ring(false);
  next();
  ball(52, 37, 29, blue, (i, j, z) => {
    const lon = Math.atan2(i / 29, z) + phase;
    return .065 * cos(j * .85 + z + sin(lon * 2)) + .065 * sin(lon * 4 + j * .2);
  });
  next();
  for (const [dx, dy, c] of [
    [2, 2, 0x06356c],
    [0, 0, ivory],
  ]) {
    ell(40 + dx, 23 + dy, 4, 4, c);
    rect(36 + dx, 30 + dy, 8, 21, c);
    rect(49 + dx, 30 + dy, 7, 21, c);
    ell(60 + dx, 38 + dy, 10, 9, c);
    rect(63 + dx, 38 + dy, 7, 13, c);
  }
  rect(56, 39, 7, 11, 0x0e65df);
  ell(59, 39, 3, 4, 0x0f69df);
  gleam(40, 22, round(5 * max(0, sin(phase)) ** 6), ivory);
  next();
  ring(true);
});

strip("letter", 12, (phase, frame, next) => {
  for (let i = 0; i < 12; i++) {
    const x = (R(36) - frame * 3 + 36) % 36;
    const y = round(59 + R(11) - x * .49);
    line(x, y, x + 7, y - 4, [0xbb145f, 0x781b88, 0xff5581, 0xfa733d][R(4)]);
  }
  // Each feather pivots at the envelope. Shorter feathers lag the downstroke.
  for (const side of [-1, 1]) {
    const x = side < 0 ? 30 : 76, y = side < 0 ? 44 : 33;
    for (let i = 2; i >= 0; i--) {
      const lift = cos(phase - i * .28);
      const angle = .35 + .66 * lift - i * .3;
      const len = 26 - i * 3 + max(0, lift) * (side < 0 ? 12 : 9);
      const point = (u, v) => [round(x + side * (u * cos(angle) + v * sin(angle))),
                               round(y - u * sin(angle) + v * cos(angle))];
      poly([...point(-4, -6), ...point(len, -3), ...point(len - 4, 4),
            ...point(len - 11, 8), ...point(-3, 8)], 0x8c1f75);
      poly([...point(-4, -5), ...point(len, -3), ...point(len - 5, 4),
            ...point(len - 12, 7), ...point(-3, 7)], 0xff7ac0);
      poly([...point(-4, -5), ...point(len, -3), ...point(len - 6, 2),
            ...point(len - 13, 4), ...point(-3, 5)], 0xfff0f3);
    }
  }
  next();
  poly([24, 32, 77, 18, 86, 52, 32, 67], 0x8e2649);
  poly([25, 32, 77, 19, 85, 50, 33, 65], 0xf18e38);
  poly([33, 64, 52, 40, 84, 49], 0xffcd6b);
  poly([24, 32, 77, 18, 59, 48], 0xb93c31);
  poly([24, 32, 77, 18, 58, 44], 0xffffad);
  path([25, 32, 77, 18, 84, 48], ivory);
  gleam(78, 18, round(2 + 2 * cos(phase)), gold);
  next();
  ell(57, 43, 6, 6, 0xc52742);
  ell(56, 42, 5, 5, 0xff3933);
  gleam(54, 41, 2, ivory);
  return round(2 * cos(phase - .6));
});

// The recording keeps playing as a page rolls over the spine.
strip("recap", 32, (phase, frame) => {
  ball(
    53,
    38,
    31,
    [0x54103a, 0xb22539, 0xec6b1b, 0xffb52c, 0xffde49, 0xffffff],
    (x, y, z) => 0.078 * cos(y * 0.94 + z * 2 + x * 0.24),
  );
  for (let side of [-1, 1]) {
    const page = (points, c) =>
      poly(
        points.map((x, i) => (i % 2 ? x : 52 + x * side)),
        c,
      );
    page([0, 31, 16, 24, 39, 26, 41, 56, 18, 55, 0, 61], 0x350a29);
    page([0, 28, 16, 22, 39, 23, 41, 53, 18, 52, 0, 59], 0xc34333);
    page([0, 28, 16, 22, 36, 23, 38, 51, 18, 50, 0, 56], 0xf99339);
    page([0, 27, 13, 22, 34, 20, 36, 48, 18, 49, 0, 55], 0xffc775);
    page([0, 25, 12, 22, 31, 17, 34, 45, 18, 46, 0, 53], side < 0 ? 0xfffed0 : 0xffe6a3);
    page([0, 25, 5, 23, 4, 50, 0, 53], 0xdb9040);
  }
  for (let i = 0; i < 21; i++) {
    const l = 2 + round((0.5 + 0.5 * sin(i * 3.46 - 3 * phase)) * (i < 6 || i > 16 ? 6 : 9)),
      x = 22 + 3 * i;
    rect(x, 36 - l + round((10 - abs(10 - i)) * 0.25), 2, 2 * l - 1, 0x672232);
  }
  const flutter = round(2 * sin(phase * 2));
  const ribbon = [61,48,68,46,71+flutter,61,67+flutter,59,64+flutter,63,61,48];
  path(ribbon, 0x851345);
  poly(ribbon, 0xe52749);
  if (frame > 17 && frame < 29) {
    const turn = PI * (frame - 17) / 12;
    const edge = 52 + 31 * cos(turn), lift = 12 * sin(turn);
    const bend = 52 + 15 * cos(turn) + .55 * lift;
    poly([52,25,bend,21-lift,edge,17-lift,edge,45-lift,bend,48-lift,52,53], ivory);
    poly([52,25,bend,21-lift,bend,48-lift,52,53], 0xffdc83);
    path([52,25,bend,21-lift,edge,17-lift,edge,45-lift,bend,48-lift,52,53], 0xe58a34);
    for (let y = 28; y < 43; y += 5) line(bend,y-lift,edge,y-2-lift,0xd58455);
  }
  gleam(17, 21, round(2 + 2 * sin(phase)), ivory);
  gleam(79, 12, round(2 + 2 * cos(phase * 2)), gold);
  gleam(86, 18, round(1 + sin(phase * 2)), ivory);
});

{
  start(104, 76);
  ell(52, 38, 33, 33, 0x502493);
  ell(52, 38, 31, 31, 0xb46bfc);
  ell(52, 38, 29, 29, 0xffb6ff);
  band(52, 38, 44, 0.36, false, [0xff55c2, 0xf181ff, 0xd951ff]);
  gleam(14, 32, 4, ivory);
  gleam(84, 57, 3, cyan);
  save("halo", true);
}

{
  start(104, 76);
  band(52, 38, 44, 0.36, true, [0x8d3eee, 0xc15cf4, 0xff9bfa, 0xffcaff, 0x9032be]);
  gleam(24, 56, 4, ivory);
  gleam(94, 24, 3, ivory);
  save("halo-front", true);
}

// A talking sock on a knitted planet. Its missing twin follows the yarn around the globe.
strip("sock", 36, (phase, frame) => {
  const thread = [0xaa392a, 0xff994a, 0xfff484];
  const tilt = -.19;
  const angle = phase + .17;
  function orbitSock(front) {
    band(51, 40, 42, tilt, front, thread);
    if ((sin(angle) >= 0) !== front) return;
    const dx = 43 * cos(angle), dy = 11 * sin(angle);
    const x = round(51 + dx * cos(tilt) + dy * sin(tilt));
    const y = round(40 - dx * sin(tilt) + dy * cos(tilt));
    const foot = [x-3,y-9,x+5,y-9,x+5,y+3,x-3,y+9,x-8,y+9,x-10,y+6,x-9,y+3,x-3,y];
    poly(foot, 0xfa3459);
    path(foot, 0x64173f);
    rect(x-4,y-9,10,4,ivory);
    rect(x-2,y-3,7,2,ivory);
    ell(x-7,y+6,3,3,0xffcf55);
    rect(x+2,y,3,4,0xffa636);
  }
  orbitSock(false);
  ball(51,40,30,[0x190c4b,0x382684,0x583bdd,0xa866ef,0xe2a9ff],(x,y,z) => {
    const row = y + round(z*5);
    return ((x + (row&1) + round(3*z)) & 3) === 0 ? .11 : -.04;
  });

  // Two short bursts of chatter with a quiet beat between them.
  const gap = [
    8,6,2,5,10,7,3,2,1,1,1,1,4,8,7,3,1,6,
    9,6,2,5,8,4,2,1,1,1,1,1,1,2,2,4,7,9,
  ][frame];
  const bob = round(1.5*sin(phase*3) - gap*.22);
  const lean = round(3*sin(phase));
  const fabric = 0xffedc4, shadow = 0xb187a5, red = 0xf64a43;
  const at = v => v.map((n,i) => n + (i%2 ? bob : lean));
  const patch = (points, color) => poly(at(points), color);
  const oval = (x,y,rx,ry,c) => ell(x+lean,y+bob,rx,ry,c);

  poly([29+lean,28+bob,52+lean,27+bob,58,56,35,59],ink);
  poly([30+lean,28+bob,50+lean,27+bob,56,56,36,57],fabric);
  poly([30+lean,28+bob,37+lean,28+bob,41,57,36,57],shadow);
  const jaw = 32 + gap;
  patch([44,27,73,30,71,jaw,51,jaw+5,43,37],ink);
  if (gap > 3) {
    oval(60,jaw-2,7,2,0xe03062);
    oval(62,jaw-2,4,1,0xff85a6);
  }
  patch([41,33,52,jaw-1,70,jaw-1,73,jaw-3,73,jaw+1,68,jaw+5,51,jaw+6,43,jaw+2],ink);
  patch([41,34,52,jaw,71,jaw,68,jaw+4,52,jaw+5,43,jaw+1],shadow);
  patch([41,34,53,jaw,71,jaw,67,jaw+2,54,jaw+3,43,jaw],fabric);
  patch([39,35,45,36,54,jaw+4,49,jaw+7,40,43],fabric);

  patch([28,30,30,21,39,15,58,15,74,19,78,24,77,30,72,33,49,32,44,38,32,39],ink);
  patch([29,30,31,22,40,16,58,16,74,20,77,24,76,29,71,31,48,30,44,37,33,37],fabric);
  patch([43,29,53,28,65,28,71,31,48,30,44,34],0xefbd96);
  patch([29,30,32,23,36,22,36,28,42,33,40,39,32,38],shadow);
  patch([30,25,37,27,41,32,39,39,32,38,29,32],0xc32a46);
  patch([30,25,37,27,40,32,31,34,29,31],red);
  patch([64,18,74,20,77,24,76,29,71,31,63,30,66,26],0xcc2951);
  patch([64,18,74,20,77,24,75,27,66,27],red);
  oval(70,22,3,1,0xffac68);
  for (let k=0;k<3;k++) oval(63,21+k*4,1,0,0x99687b);
  for (let j=0;j<3;j++) {
    const x = 23 + 4*j + round(2*cos(phase*3+j)), y = 12 - 4*j;
    path(at([39,20,x+4,y+2,x,y+2,x-3,y+5]),0x9e2342);
    path(at([38,19,x+4,y+1,x,y+1,x-3,y+4]),red);
    path(at([37,17,x+4,y,x,y,x-3,y+3]),gold);
  }
  for (const [x,y,r] of [[58,16,8],[44,15,9]]) {
    const blink = frame === 28;
    oval(x,y,r+1,r+1,ink);
    oval(x,y,r,r,shadow);
    oval(x,y-1,r,r-1,blink ? fabric : ivory);
    if (blink) {
      path(at([x-5,y,x-2,y+2,x+2,y+2,x+5,y]),ink);
    } else {
      const pupil = x + round(3*cos(angle));
      oval(pupil,y+1,4,frame===27 || frame===29 ? 2 : 5,ink);
      oval(pupil-1,y-1,1,1,ivory);
    }
  }

  // Ribbed sports cuff.
  for (let i=0; i<27; i++) {
    const y = 44 + round(3*sin(PI*i/26)) - floor(i/10);
    rect(32+i,y,1,16,ink);
    if (i===0 || i===26) continue;
    for (const [dy,height,color] of [[1,14,fabric],[2,3,red],[7,3,0x295bd1]]) {
      rect(32+i,y+dy,1,height, i%3 ? color : mix(color,0x593a7d,.25));
    }
  }
  orbitSock(true);
  gleam(16,25,round(2 + 2*cos(phase*2)),ivory);
  gleam(82,13,round(2 + 2*sin(phase*2)),gold);
});

// The wind shakes one apple loose. It bounces on the grass and rolls off the planet.
strip("orchard", 36, (phase, frame) => {
  ball(52, 44, 26, [0x130f56,0x243b84,0x1664ac,0x29bcea,0xb7ffff], (x,y,z)=>.06*cos(y+z));
  ell(52, 51, 30, 8, 0x05503f);
  ell(52, 49, 28, 6, 0x49b936);
  poly([29,49,46,46,48,38,34,25,40,22,50,31,53,22,59,23,56,35,70,25,72,29,57,42,58,46,70,51,48,52],0x592244);
  path([38,48,49,45,52,32,55,26],0xffb147);
  const sway = y => round((44 - y) * .12 * sin(phase * 2 - y * .04));
  for(const [x,y,r] of [[31,31,12],[40,20,13],[71,30,13],[61,18,11],[50,29,13],[52,13,10]]) {
    ball(x+sway(y),y,r,[0x052a38,0x027746,0x33b83d,0xa0e950,0xf5ff95],(i,j,z)=>.08*sin(i+j*z)+rnd()*.14);
  }
  function apple(x, y, radius = 3) {
    ell(x,y,radius,radius,0xce1644);
    ell(x-1,y-1,radius-1,radius-1,0xff603a);
    dot(x-2,y-2,ivory);
  }
  for (const [x,y] of [[33,29],[52,21],[44,36],[62,17]]) apple(x+sway(y), y);
  if (frame < 8) apple(70+sway(32), 32);
  else if (frame < 15) apple(70, 32 + 15 * ((frame-8)/7) ** 2);
  else if (frame < 24) apple(70 + frame-15, 47 - 6 * sin((frame-15) * PI / 9));
  else if (frame < 31) apple(79 + frame-24, 47 + .75 * (frame-24) ** 2);
  if (frame >= 31) apple(70+sway(32), 32, frame < 33 ? 2 : 3);
  gleam(30+sway(14),14,round(2 + 2 * cos(phase)),ivory);
  if (frame >= 28) gleam(70+sway(32),30,round(4 * sin((frame-28)*PI/8)),gold);
});

// A communications satellite with two solar panels and a radio beacon.
strip("relay", 30, (phase, frame) => {
  ball(52,40,28,[0x340855,0xa21965,0xed3686,0xff9164,0xffdc7c],(x,y,z)=>.07*sin(y+x*.4+z*2));
  const pitch = .19 + .12 * sin(phase);
  for (let x=7;x<98;x++) {
    const y=round(38-(x-52)*pitch);
    const d=abs(x-52);
    rect(x,y-2,1,5,0xffac5b);
    if(d>=14){
      rect(x,y-12,1,25,ivory);
      if (d!==14 && d!==45) for (let k=-10;k<=10;k++) {
        const glint = abs(x + k * .5 - (frame * 4 - 9));
        const tile = glint < 3 ? 0x9feaff : glint < 8 ? 0x5652ef : 0x3431a5;
        dot(x,y+k,k%10 && (d-15)%10 ? tile : cyan);
      }
    }else{
      rect(x,y-13,1,28,ink);
      rect(x,y-12,1,25,0xf9dda8);
      rect(x,y-5,1,17,0xaf7890);
    }
  }
  ell(52,37,11,11,0x4c2859);ell(52,36,9,9,0x7aeafa);ell(53,37,7,7,0x214290);
  path([48,24,46,15,37,12],ivory);
  ell(35,12,4,4,0xfa406e);
  gleam(34,11,round(2 + 2 * cos(phase * 2)),ivory);
  for (let r = 6 + frame % 15; r <= 20; r += 6) {
    const color = r < 12 ? ivory : r < 17 ? gold : 0xf36272;
    for (let j = -12; j <= 12; j++) {
      rect(35 - r * cos(j/22), 12 + r * sin(j/22), 2, 1, color);
    }
  }
  gleam(84,26 - 32*pitch,round(2 + 2 * cos(phase)),ivory);
  return round(2 * sin(phase));
});

// A bright phosphor dot traces the monitor line, leaving a fading green tail.
strip("signal", 24, (phase, frame) => {
  const ring = orbit(51,39,42,.35,[gold,0xef6945,0xad2646,0,0xfff0a9],phase);
  ring(false);
  ball(51,39,29,[0x143348,0x006064,0x149e84,0x46df9b,0xcdffd7],(i,j,z)=>.05*cos(i-j+z));
  rect(26,20,52,35,ink);rect(27,21,50,32,0xc0adff);rect(29,23,46,28,0x06252c);
  for(let y=26;y<50;y+=5)rect(30,y,44,1,0x104e41);
  for(let x=33;x<74;x+=6)rect(x,24,1,26,0x104e41);
  const trace = [37,37,37,37,37,37,34,31,37,44,38,32,26,32,37,40,38,36,36,36,36,36,36,36];
  for (let i=1; i<trace.length; i++) {
    const age = (frame-i+24)%24;
    const color = mix(0x46c86a,0xc0ff7d,1-age/12);
    for (let y=0; y<2; y++) line(29+2*i,trace[i-1]+y,31+2*i,trace[i]+y,color);
  }
  gleam(31+2*frame,trace[frame],2,ivory);
  ring(true);
  gleam(79,20,round(2 + 2 * sin(phase)),ivory);
});

// The postal flag goes up as a fresh letter slips through the slot.
strip("mailbox", 36, (phase, frame) => {
  const night = [0x290d55,0x5221ad,0x8045ec,0xda9ffd,0xffdbeb];
  ball(51,39,30,night,(i,j,z) => .07*sin(j*.7+z*2));
  rect(46,45,11,22,ink);
  rect(47,45,8,21,0xad5943);
  rect(47,45,3,21,0xffb965);
  rect(50,45,5,12,0x783050);
  poly([29,20,61,13,74,15,82,24,82,45,37,55],0x143294);
  poly([29,20,61,13,73,15,78,19,40,28],0x7aefff);
  poly([40,28,78,19,81,24,44,33],0x4699fa);
  path([30,20,61,13,72,15,78,20,81,25,81,44,39,54],0xa7ddff);
  ell(33,35,16,16,0x6ab5ff);
  rect(17,34,33,21,0x6ab5ff);
  ell(33,35,13,13,ink);
  rect(20,34,27,18,ink);
  path([17,35,17,54,49,54],ivory);
  const lift = clamp(min((frame-2)/8,(30-frame)/7));
  const a = 1.65*(1-lift);
  const tip = [62+round(21*sin(a)),34-round(21*cos(a))];
  for(let i=0;i<4;i++) line(61+i,35,tip[0]+i,tip[1],i ? 0xf82e50 : 0x951846);
  rect(tip[0]+1,tip[1],12,9,0xc6114b);
  rect(tip[0]+1,tip[1],11,7,0xff4942);
  rect(tip[0]+1,tip[1],10,2,0xffc566);
  ell(62,35,4,4,ink);
  ell(62,34,3,3,gold);
  dot(61,33,ivory);
  poly([17,53,49,53,40,61,6,61],0x395bcd);
  path([17,53,6,61,40,61,49,53],cyan);
  const x = 20-round(10*lift), y = 35-round(8*lift+2*sin(phase*2));
  rect(x,y,28,19,0xc36031);
  rect(x,y,27,17,0xffcb70);
  poly([x,y,x+27,y,x+14,y+11],ivory);
  path([x,y,x+14,y+11,x+26,y],0xef9145);
  ell(x+14,y+10,3,3,0xfa304c);
  gleam(x+13,y+9,1,ivory);
  gleam(23,16,round(2+2*cos(phase*2)),gold);
  gleam(86,50,round(2-2*cos(phase*2)),ivory);
});

// The cassette player has a rigid shell, hinged limbs and two independent reels.
const grape = 0x392655, plum = 0x78548b, silver = 0xb9a6c5, shell = 0xffe6ba;
const tangerine = 0xffac3a, coral = 0xed5646, rust = 0x962d53;
function capsule(x, y, x1, y1, radius, color) {
  const count = max(abs(x - x1), abs(y - y1), 1);
  for (let i = 0; i <= count; i++) {
    ell(round(x + (x1 - x) * i / count), round(y + (y1 - y) * i / count), radius, radius, color);
  }
}

function cassette(top, playing, blink, beat) {
  const face = playing ? 55 : 50;
  // Over the resting hand, the whole case tips towards the left earpiece.
  const scene = p;
  p = new Uint32Array(w * h);
  const box = (x,y,a,b,c) => {
    rect(x+2,y,a-4,b,c);
    rect(x,y+2,a,b-4,c);
    rect(x+1,y+1,a-2,b-2,c);
  };
  box(34,1,36,17,ink);
  box(36,3,32,14,silver);
  box(39,6,26,12,ink);
  rect(41,8,22,9,0);
  box(39,0,26,8,grape);
  rect(41,1,22,4,plum);
  rect(42,1,19,1,ivory);
  for (let x=26;x<=70;x+=7) {
    box(x,10,7,9,ink);
    rect(x+1,11,5,5,x===26 ? coral : silver);
    rect(x+1,11,5,1,shell);
  }
  box(22,13,60,37,ink);
  box(24,15,56,33,plum);
  box(25,15,53,31,silver);
  box(face-24,14,49,35,grape);
  box(face-23,15,47,32,0xd18f80);
  box(face-23,15,47,29,shell);
  rect(face-21,15,43,2,ivory);
  for (const side of [-1,1]) {
    const x = side < 0 ? 21 : 82;
    box(x-4,22,10,21,ink);
    box(x-3,23,8,18,0x6451a4);
    rect(x-2,24,5,3,silver);
    rect(x-4,28,10,8,0x2d2063);
    rect(x-3,29,8,5,playing ? 0x2cc8bd : 0x795683);
    rect(x-2,29,6,2,playing ? 0xaaffd8 : silver);

    const cx = face + side*14;
    const brow = playing ? [cx-4,23,cx-1,21,cx+2,21,cx+4,22]
      : [cx-5*side,21,cx-side,23,cx+4*side,24];
    path(brow,grape);
    path(brow.map((v,i)=>v+(i%2)),grape);
    if (blink) {
      path([cx-4,33,cx,31,cx+4,33],ink);
      path([cx-4,34,cx,32,cx+4,34],ink);
    } else {
      ell(cx,32,6,7,grape);
      ell(cx,32,5,6,ivory);
      const px = cx + (playing ? 2 : 0), py = playing ? 31 : 34;
      ell(px,py,3,5,ink);
      rect(px-1,py-3,2,2,ivory);
      dot(px+1,py+2,0xa69cf9);
      if (!playing) {
        rect(cx-6,25,13,5,shell);
        rect(cx-5,29,11,2,grape);
      }
    }
    rect(cx-3,40,6,2,0xfa9484);
  }
  box(face-7,27,15,12,grape);
  rect(face-6,28,13,3,coral);
  rect(face-5,28,11,1,0xffcb70);
  rect(face-6,31,13,6,0xb47770);
  for (const x of [face-3,face+3]) {
    ell(x,34,2,2,ink);
    dot(x,34,shell);
    dot(x+1.6*cos(beat),34+1.6*sin(beat),ivory);
  }
  if (playing) {
    rect(face-4,40,9,2,grape);
    rect(face-3,42,7,1,grape);
    rect(face-2,43,5,1,coral);
  } else path([face-3,43,face-1,41,face+2,41,face+4,43],grape);

  const head = p;
  p = scene;
  head.forEach((v,i) => {
    const x = i%w;
    if (v) dot(x,top+floor(i/w)+(playing ? 0 : round((52-x)*.13)),v);
  });
}

function pullover(y) {
  ell(52,y+18,15,6,ink);
  ell(52,y+18,13,5,0x493369);
  ell(52,y+9,16,13,ink);
  ell(52,y+10,15,12,rust);
  ell(54,y+9,13,11,coral);
  ell(55,y+9,11,10,tangerine);
  rect(39,y+18,26,3,rust);
  rect(45,y+18,19,2,0xff7943);
  rect(51,y+12,10,2,coral);
  rect(49,y+14,14,1,0xffcb6e);
  for (const x of [52,58]) rect(x,y+3,1,6,ivory);
}
function sleeve(x,y,ex,ey,wx,wy) {
  for (const [r,c] of [[5,ink],[4,rust],[3,coral]]) {
    capsule(x,y,ex,ey,r,c);
    capsule(ex,ey,wx,wy,r,c);
  }
  capsule(x,y-2,ex,ey-2,1,tangerine);
}
function mitten(x,y) {
  ell(x,y,5,5,ink);
  ell(x,y,4,4,silver);
  ell(x+1,y-1,3,3,ivory);
  rect(x-2,y+2,1,2,plum);
  rect(x+1,y+2,1,2,plum);
}
function sneaker(x,y,side) {
  const toe = x+side*5;
  ell(x,y-4,6,6,ink);
  ell(toe,y-3,7,5,ink);
  rect(min(x,toe)-5,y-3,17,6,ink);
  ell(x,y-4,5,5,rust);
  ell(toe,y-3,6,4,coral);
  rect(min(x,toe)-4,y-1,15,3,ivory);
  rect(toe+side*2-1,y-5,4,3,shell);
  rect(x-2,y-7,5,1,ivory);
  rect(x-1,y-5,4,1,ivory);
}
function musicNote(x,y,color,pair) {
  function stem(x,y) {
    ell(x,y,3,2,color);
    rect(x+2,y-10,2,11,color);
    rect(x-1,y-1,2,1,ivory);
  }
  stem(x,y);
  if (pair) {
    stem(x+7,y-2);
    for (let k=0;k<3;k++) line(x+2,y-10+k,x+10,y-12+k,color);
  } else path([x+3,y-10,x+6,y-7,x+6,y-5,x+3,y-7],color);
}

strip("radio",16,(phase,frame) => {
  const bob = round(2*sin(2*phase));
  const y = 53+bob;
  ell(52,97,26,3,0x231439);
  function stride(side) {
    const t = phase + (side>0 ? PI : 0);
    const lift = max(0,-sin(t));
    const ankle = 52+side*2+round(17*cos(t));
    const foot = 95-round(10*lift);
    const knee = 52+side*3+round(8*cos(t)+6*lift);
    for (const [r,c] of [[4,ink],[3,side===1 ? 0x574478 : 0x9071bd]]) {
      capsule(52+side*4,y+19,knee,81+bob,r,c);
      capsule(knee,81+bob,ankle,foot-5,r,c);
    }
    sneaker(ankle,foot,1);
  }
  function swing(side) {
    const reach=round(13*side*cos(phase));
    const x=52+side*13+reach;
    const hand=y+19-round(abs(reach)*.65)-max(0,round(reach*.4));
    sleeve(52+side*12,y+4,52+side*16+round(reach*.45),y+11,x,hand);
    mitten(x+2,hand+2);
  }
  stride(1);
  swing(1);
  stride(-1);
  pullover(y);
  swing(-1);
  cassette(7+bob,true,frame===11,phase*2);
  for (const [side,delay] of [[1,0],[-1,4],[1,8],[-1,12]]) {
    const age=(frame+delay)%16;
    if (age>12) continue;
    const x = 52+side*(40+round(4*sin(age*.24)))-(side>0 ? 1:4);
    const y = 38-age*2;
    if (age>=11) gleam(x+2,y-6,13-age,ivory);
    else musicNote(x,y,[gold,cyan,0xff85c4,0xbb92ff][delay/4],delay===4);
  }
},104);

strip("radio-idle",32,(phase,frame) => {
  const sigh = round(1.4*max(0,sin(phase)));
  ell(52,97,34,4,0x241439);
  pullover(65+sigh);
  for (const s of [-1,1]) {
    const knee=52+s*21;
    for (const [r,c] of [[7,ink],[6,0x544070],[4,0x9376aa]]) {
      capsule(52+s*8,85,knee,77,r,c);
      capsule(knee,77,knee+2*s,90,r,c);
    }
    sneaker(knee+s*3,95,s);
  }
  sleeve(63,68,72,76,70,83);
  mitten(70,87);
  sleeve(42,68,26,71,26,58);
  cassette(21+sigh,false,frame===18 || frame===19,0);
  // His right elbow rests on the raised knee. The open fingers cup the case.
  capsule(25,70,24,57+sigh,5,ink);
  capsule(25,70,24,57+sigh,4,coral);
  capsule(25,68,23,59+sigh,2,tangerine);
  for (const [r,c] of [[3,ink],[2,shell]]) {
    for (let i=0;i<3;i++) capsule(22+i*3,54+sigh,19+i*4,45+sigh-2*(i%2),r,c);
    capsule(27,55+sigh,32,49+sigh,r,c);
  }
  ell(25,54+sigh,5,5,shell);
  rect(21,56+sigh,8,2,silver);
  for (const x of [22,26]) rect(x,46+sigh,1,4,plum);
},104);

// A letter rises out of the work log as its cover folds down.
start(55,9);
for (let frame=0; frame<=4; frame++) {
  const x = frame*11;
  rect(x,0,5,2,0xf5c273);
  rect(x,1,10,8,0xb36a40);
  rect(x+1,2,8,6,0xffd66b);
  const paper = max(1,4-frame);
  rect(x+1,paper,7,5,ivory);
  rect(x+2,paper+1,5,1,0x9278ad);
  const top = [3,4,4,4,5][frame];
  for (let y=top; y<=8; y++) {
    const left = x + round((8-y)*frame/6);
    rect(left,y,frame<3 ? 10 : 9,1,y===top ? 0xfff0a2 : y===8 ? 0xbb6840 : 0xffb33e);
  }
}
save("../../src/assets/atlas/folders", true);

// Wallpapers for the homepage margins, on a 96 px grid with every pixel doubled.
function wallpaper(name, background, draw) {
  start(192, 192, background);
  draw((x, y, a, b, c) => rect(2 * x, 2 * y, 2 * a, 2 * b, c));
  save("../../src/assets/atlas/wallpaper-" + name);
}
const motifs = {
  die: ["......#......", "....##.##....", "..##..#..##..", "#....#.#....#", "#...#...#...#", "#..#.....#..#",
    "#.#########.#", "#..#.....#..#", "..#.#...#.#..", "...#.#.#.#...", "....##.##....", "......#......"],
  moon: ["...###...", ".###.....", "###......", "###......", "###......", "###......", ".###...#.", "..#####..", "...###..."],
  frog: [".##...##.", "#..###..#", "#.#...#.#", ".#.....#.", "#.......#", "#.#####.#", ".#.....#.", "##.###.##"],
};
wallpaper("arcane", 0x190d33, px => {
  for (let i=0; i<260; i++) px(R(96),R(96),1,1,i%2 ? 0x21123f : 0x130928);
  // Each line is pressed into the paper: a dark edge below and right of a bright one.
  for (const [motif,x,y] of [["die",8,8],["moon",60,14],["frog",16,58],["die",58,56]]) {
    for (const [offset,color] of [[1,0x0d051e],[0,0x46298a]]) {
      motifs[motif].forEach((row,j) => [...row].forEach((mark,i) => {
        if (mark === "#") px(x+i+offset,y+j+offset,1,1,color);
      }));
    }
  }
});
wallpaper("dungeon", 0x0c0a14, px => {
  for (let row=0; row<6; row++) for (let i=-1; i<3; i++) {
    const x = i*32 + (row%2)*16, y = row*16;
    px(x+1,y+1,30,14,(row*3+(i+3)%3)%4 ? 0x26213a : 0x2c2740);
    px(x+1,y+1,30,1,0x4a4266);
    px(x+1,y+1,1,14,0x3b3453);
    px(x+1,y+14,30,1,0x17132a);
  }
});
wallpaper("pond", 0x07302f, px => {
  for (let j=0; j<12; j++) for (let i=0; i<12; i++) px(i*8+(j%2)*4,j*8,5,1,(i+j)%3 ? 0x0b403c : 0x125650);
  for (const [x,y,r] of [[24,26,11],[70,62,13],[76,14,7]]) {
    for (let a=-r; a<=r; a++) {
      const half = floor(sqrt(r*r-a*a));
      px(x-half,y+floor(a*.6),half*2,1,a<0 ? 0x3f8a45 : 0x2c6b3c);
    }
    px(x,y-1,r,2,0x07302f);
  }
  px(68,57,5,3,0xff9ccf);
  px(69,55,3,2,0xffd8ee);
});
wallpaper("space", 0x030310, px => {
  for (let i=0; i<46; i++) px(R(96),R(96),1,1,[0x5a6298,0xcab3f4,0xfff3dc,0x64efff][i%4]);
});

// The 88 by 31 button wall. The renderer sets the lettering in HTML over these loops.
function badge(name, count, ground, draw) {
  strip("badge-" + name, count, (turn, i) => {
    rect(0,0,88,31,ground);
    draw(turn,i);
    for (const [x,y,a,b,t,c] of [[0,0,88,1,.5,0xffffff],[0,0,1,31,.5,0xffffff],[0,30,88,1,.5,1],[87,0,1,31,.5,1]]) {
      for (let j=y; j<y+b; j++) for (let k=x; k<x+a; k++) dot(k,j,mix(p[j*w+k],c,t));
    }
  }, 31, 88);
}
badge("rollsummary",20,0x3a1408,(turn,frame) => {
  for (let i=0; i<40; i++) {
    const loud = 3 + R(7), high = 2 + round(loud*(.5+.5*sin(turn*3+i*.7)));
    rect(4+i*2,26-high,1,high,i < frame*2 ? 0xffcf4d : 0xa4552a);
  }
});
badge("scout",20,0x06211f,turn => {
  for (let i=0; i<9; i++) for (let j=0; j<3; j++) rect(4+i*9,5+j*8,7,5,0x0f4a42);
  const x = 14 + round(22*(1-cos(turn)));
  for (let a=0; a<44; a++) rect(x+8*cos(a/7),13+8*sin(a/7),2,2,0x9dffcf);
  rect(x+6,19,3,3,0x9dffcf);
  rect(x+8,21,4,4,0xe8b04a);
});
badge("sockpuppet",12,0xd8323f,(turn,frame) => {
  for (let y=0; y<31; y+=6) rect(0,y,88,2,0xf3ede0);
  rect(4,4,32,23,0x1d1140);
  rect(40,8,46,15,0x1d1140);
  const blink = frame%6 === 5;
  for (const x of [8,21]) {
    rect(x,blink ? 14 : 9,11,blink ? 2 : 12,0xffffff);
    if (!blink) rect(x+(frame<6 ? 5 : 1),13,5,6,0x110e21);
  }
});
badge("github",12,0x1b1340,(turn,frame) => {
  for (let i=0; i<14; i++) dot(R(88),R(31),(i+frame)%6 ? 0x8f7fd6 : 0xfff3dc);
  rect(6,8,22,19,0x0a0718);
  for (const x of [6,23]) rect(x,4,5,5,0x0a0718);
  for (const [x,y] of [[29,23],[31,21-(frame%6>2)*2],[30,18-(frame%6>2)*3]]) rect(x-1,y,4,4,0x0a0718);
  for (const x of [10,19]) rect(x,frame === 10 ? 16 : 13,5,frame === 10 ? 1 : 5,0xffe330);
});
badge("frog",12,0xe9f6d0,(turn,frame) => {
  const croak = [0,0,0,1,2,2,1,0,0,0,0,0][frame];
  ell(17,33,14,9,0x275544);
  ell(17,34,12,9,0x438549);
  ell(25,26+croak,7+croak,4+croak,0x275544);
  ell(25,26+croak,6+croak,3+croak,0xeaf291);
  ell(20,21,13,6,0x275544);
  ell(20,21,12,5,0x81b940);
  line(16,24,31,23,0x275544);
  ell(24,16,5,5,0x275544);
  ell(24,16,4,4,frame === 9 ? 0x81b940 : 0xffeb8a);
  if (frame === 9) line(21,17,28,17,0x275544);
  else rect(25,15,2,4,0x141329);
  poly([5,10,13,-1,22,1,26,9],0x2f2456);
  poly([7,10,14,1,20,2,24,9],0x7b5899);
  poly([-1,12,4,7,30,7,37,4,36,7,28,11,8,14],0x2f2456);
  poly([2,11,6,8,30,8,34,6,28,9,9,12],0x544083);
  rect(9,6,14,2,0x983752);
  dot(15,4,0xffeb8a);
  dot(18,3,0xffeb8a);
});
// Three-bit rows for the numbers this die shows.
const pips = {
  0: [7,5,5,5,7], 1: [2,6,2,2,7], 2: [7,1,7,4,7], 3: [7,1,7,1,7], 4: [5,5,7,1,1],
  5: [7,4,7,1,7], 7: [7,1,2,2,2], 8: [7,5,7,5,7],
};
badge("master",10,0x5c1024,(turn,frame) => {
  const roll = [20,20,7,13,2,18,5,11,4,20][frame], lucky = roll === 20;
  if (lucky) rect(1,1,31,29,0xffe330);
  rect(32,4,1,23,0xa22234);
  const digits = [...String(roll)];
  digits.forEach((digit,n) => pips[digit].forEach((row,j) => {
    for (let i=0; i<3; i++) if (row & 4>>i) rect(17-digits.length*5+n*10+i*3,8+j*3,3,3,lucky ? 0xa22234 : 0xffba56);
  }));
});
badge("rio",16,0x3b1d6e,(turn,frame) => {
  [0x3b1d6e,0x7a2f86,0xc94b7c,0xff8a5c,0xffcf6b].forEach((color,i) => rect(0,i*5,88,5,color));
  const land = 0x1c0f33;
  ell(68,24,13,18,land);
  ell(82,25,12,9,land);
  ell(40,25,9,6,land);
  line(42,19,66,7,0x5a2a5e);
  const along = .5-.5*cos(turn);
  rect(42+20*along,20-10*along,4,3,0xfff3dc);
  rect(0,24,88,7,0x203a7c);
  for (let i=0; i<11; i++) rect((i*11+round(frame*88/16))%88,26+i%2*2,5,1,0xff9f6b);
});
badge("letter",8,0x0d2a63,turn => {
  const y = 9 + round(2*sin(turn)), flap = round(3*cos(turn));
  for (const side of [-1,1]) {
    for (let i=0; i<4; i++) rect(22+side*(12+i*2)-1,y+3+round(flap*i/3)-i,3,6-i,0xffc4e4);
  }
  rect(12,y,20,14,0xffd98a);
  path([12,y,21,y+7,22,y+7,31,y],0xc2702e);
  rect(20,y+5,4,4,0xe34735);
});
strip("new",2,(turn,frame) => {
  for (let y=0; y<19; y++) for (let x=0; x<37; x++) {
    const dx = (x-18)/18.5, dy = (y-9)/9.5;
    if (hypot(dx,dy) < .86+.14*cos(Math.atan2(dy,dx)*12)) dot(x,y,frame ? 0xff3d5a : 0xffe330);
  }
  const letters = [[17,25,21,19,17],[31,16,30,16,31],[17,17,21,21,10],[4,4,4,0,4]];
  letters.forEach((rows,n) => rows.forEach((row,j) => {
    for (let i=0; i<5; i++) if (row & 16>>i) dot(7+n*6+i,7+j,frame ? 0xfff3dc : 0xa3123a);
  }));
},19,37);
