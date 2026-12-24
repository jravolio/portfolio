/* global ease, lerp, stray, plunge, lock, snap */
/** @typedef {ReturnType<typeof unravel>} Way */
/** @typedef {[number, number]} Spot */

const stepAngle = Math.PI / 8, needleAngle = .66, eye = 4;
const rings = [.8, .655];

/** @type {Spot} */
const contact = [Math.cos(needleAngle) * .915, Math.sin(needleAngle) * .915];

/** @param {number[][]} stops @param {number} depth */
function along(stops, depth) {
  let i = 1;
  while (i < stops.length - 1 && depth > stops[i][0]) i++;
  const [from, ...before] = stops[i - 1], [to, ...after] = stops[i], t = ease(from, to, depth);
  return before.map((value, k) => lerp(value, after[k], t));
}

/** @param {Way} way @param {number} wide @param {number} tall */
function deck(way, wide, tall) {
  const [y] = along([[2.72, -tall * 2.3], [3.42, -tall * .38], [3.98, -tall * .38], [5, 0]], way.depth);
  const size = lerp(Math.min(wide * 1.22, .98), Math.min(wide, tall) * .9, way.rise);
  const tilt = lerp(1.2, 1.02, ease(1, 2.1, tall / wide)) * (1 - way.rise), c = Math.cos(tilt), s = Math.sin(tilt);
  return {
    x: 0, y, size, tilt,
    /** @param {number} a @param {number} b @param {number} up @returns {[number, number, number]} */
    at(a, b, up = 0) {
      const w = 1 - (up * c - b * size * s) / eye;
      return [a * size / w, y + (b * size * c + up * s) / w, 1 / w];
    },
  };
}

/**
 * @param {Way} way @param {ReturnType<typeof deck>} plate @param {number} wide @param {number} tall
 * @param {{x: number, y: number, w: number, h: number, yaw: number, roll: number, z: number}} coil
 * @param {number} side
 */
function keeperAt(way, plate, wide, tall, coil, side) {
  const { depth } = way, down = side > 0 ? 0 : Math.PI;
  const [px, py] = plate.at(...contact);
  const size = { w: .075, h: .16 };
  if (depth < 3.2) {
    const away = ease(2.8, 3.16, depth);
    return { ...coil, y: coil.y + away * tall * 2.4, w: lerp(coil.w, size.w * 1.25, way.wring), h: lerp(coil.h, size.h * 1.25, way.wring), sharp: 0 };
  }
  if (depth < plunge) {
    const t = Math.max(0, (depth - 3.24) / (plunge - 3.24));
    return { ...size, x: .02, y: lerp(tall * 1.4, plate.y + .02, t * t), yaw: .5 - t * 3, roll: down + (1 - t) * 5.2, z: .5, sharp: 0 };
  }
  const flight = Math.max(0, Math.min(1, (depth - 3.8) / .3)), top = plate.y + tall * .82;
  const thrown = [.02, lerp(plate.y + .02, top, 1 - (1 - flight) ** 2)], out = ease(3.8, 3.86, depth);
  const carry = ease(4.1, 4.86, depth), off = ease(5.52, 5.95, depth);
  const h = lerp(size.h, .15, carry), lift = Math.sin(carry * Math.PI) * .16;
  const lean = .52 * ease(4.3, 4.86, depth);
  const tip = [px + Math.sin(lean) * h, py + Math.cos(lean) * h + lift];
  return {
    x: lerp(thrown[0], tip[0], carry) + off * wide * .9, y: lerp(thrown[1], tip[1], carry) + off * tall * 1.5,
    w: lerp(size.w, .066, carry) * out, h: h * out,
    yaw: (1 - flight) * 2 + .35 * carry, roll: down + lean + (1 - flight) * 4 + off * 5, z: .5, sharp: carry,
  };
}

/**
 * @param {Way} way @param {ReturnType<typeof deck>} plate
 * @param {{wide: number, tall: number, time: number, lean: number, teeth: {x: number, y: number, w: number, run: number}[], keeper: {x: number, y: number, h: number, roll: number}, side: number}} scene
 * @returns {number[][]}
 */
function pourOut(way, plate, { wide, tall, time, lean, teeth, keeper, side }) {
  const { depth, melt } = way, balls = [];
  if (melt <= 0 || depth > 6.1) return balls;

  const thin = ease(2.95, 3.12, depth);
  if (thin < 1) teeth.forEach(({ x, y, w, run }, i) => {
    if (!run) return;
    const size = w * lerp(.35, 1.02, ease(0, .55, run)) * lerp(1, .62, way.wring) * (1 - thin);
    balls.push([x, y, size, size * lerp(1.9, 1.25, run), 0, 1]);
    const fall = (time * .55 + i * .377) % 1;
    if (run < 1) balls.push([x + stray(i)[0] * w * .4, y - w - fall * fall * 1.5, w * .2 * (1 - fall * .5), w * (.24 + fall * .5), 0, 1]);
  });

  const grown = ease(2.6, 2.92, depth);
  if (grown > 0) {
    const [reach, ay] = along([[3.4, 0, tall * 1.3], [4.5, wide * 1.02 + .1, tall * 1.12], [5.5, wide * 1.02 + .1, tall * 1.12], [6, wide * 1.5, tall * 1.7]], depth);
    const ax = reach + Math.tan(lean * (1 - way.wring)) * -ay;
    const [size] = along([[2.6, .004], [2.92, .098], [3.3, .07], [3.6, .013], [4.2, .013], [4.7, .021]], depth);
    const neck = [keeper.x + side * Math.sin(keeper.roll) * keeper.h * .8, keeper.y + side * Math.cos(keeper.roll) * keeper.h * .8];
    const caught = ease(3.94, 4.1, depth), snapped = ease(3.42, 3.62, depth), end = Math.max(-tall * 1.3, plate.y);
    const tip = lerp(end, tall * .62, snapped), tilt = lean * (1 - way.wring);
    const free = [-Math.tan(tilt) * tip, tip];
    const [bx, by] = [lerp(free[0], neck[0], caught), lerp(free[1], neck[1], caught)];
    const bend = ease(4, 4.86, depth);
    const [cx, cy] = [lerp((ax + bx) / 2, lerp(bx, ax, .22), bend), lerp((ay + by) / 2, by + (ay - by) * .82, bend)];
    const count = 52, loose = (1 - ease(3.3, 3.6, depth)) * grown;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1), u = 1 - t;
      const x = u * u * ax + 2 * u * t * cx + t * t * bx, y = u * u * ay + 2 * u * t * cy + t * t * by;
      const dx = 2 * u * (cx - ax) + 2 * t * (bx - cx), dy = 2 * u * (cy - ay) + 2 * t * (by - cy);
      const lump = 1 + loose * (.24 * Math.sin(y * 5.2 + time * 3.1 + depth * 9) + .16 * Math.sin(y * 11.7 + time * 4.7 + depth * 15));
      const flare = 1 + .9 * loose * way.pool * Math.max(0, 1 - (y - end) / .16) ** 2;
      const swing = loose * .022 * Math.sin(y * 3.3 + time * 1.9);
      balls.push([x + swing, y, size * lump * flare, Math.hypot(dx, dy) / count * 1.7 + .004, Math.atan2(-dx, dy), .36]);
    }
  }

  const peel = ease(2.62, 2.86, depth) * (1 - ease(2.9, 3.36, depth)), fade = 1 - ease(3.12, 3.4, depth);
  if (depth > 2.62 && fade) for (let i = 0; i < 56; i++) {
    const t = (i >> 1) / 27, side2 = i % 2 ? Math.PI : 0, y = lerp(tall * 1.12, Math.max(-tall * 1.12, plate.y), t);
    const angle = y * 3.4 + depth * 8 + time * 1.5 + side2, far = .2 * peel + .04;
    balls.push([Math.sin(angle) * far, y, lerp(.013, .026, peel) * fade * (1 + .3 * Math.sin(y * 13 + time * 4 + side2)), tall * .062, -Math.cos(angle) * far * 3.4, .5]);
  }

  const leap = (depth - plunge) / .5;
  if (leap > 0 && leap < 1) for (let i = 0; i < 18; i++) {
    const [j, k] = stray(i), angle = (i + j * .3) / 18 * Math.PI * 2, tip = (.40 + .16 * j) * plate.size;
    const wide2 = .10 + .34 * Math.sqrt(leap), wall = Math.max(0, 1 - leap * 1.9);
    for (let level = 0; level < 4; level++) {
      const t = level / 3, high = 4 * leap * (1 - leap) * tip * (level === 3 ? 1.12 : t * .84), far = wide2 * (.80 + .34 * t * t) + .03 * k * t;
      const [x, y, near] = plate.at(Math.cos(angle) * far, Math.sin(angle) * far, high);
      const size = near * (level === 3 ? .027 * (1 - leap * .4) : lerp(.034, .013, t) * wall);
      if (size > .001) balls.push([x, y, size, level === 3 ? size : size + tip * .16 * wall, -Math.cos(angle) * .35 * t, level === 3 ? 1 : .62]);
    }
  }
  const jet = (depth - 3.79) / .62;
  if (jet > 0 && jet < 1) {
    const high = (tall * .82 - .1) * Math.min(1, 1 - (1 - Math.min(1, jet * 2)) ** 2) * (1 - ease(.5, 1, jet));
    for (let i = 0; i < 14; i++) {
      const t = i / 13, size = lerp(.10, .026, t ** .5) * (1 - ease(.55, 1, jet) * .6);
      balls.push([.02 * t + .006 * Math.sin(t * 9 + time * 5), plate.y + t * high, size, high / 13 * 1.5 + size * .5, 0, .45]);
    }
  }
  return balls;
}

/** @param {number} across @returns {Spot[]} */
function shardSeeds(across) {
  const down = 32 / across;
  return Array.from({ length: 32 }, (_, i) => {
    const [jx, jy] = stray(i + 3);
    const x = ((i % across + .5 + jx * .3) / across) * 2 - 1, y = 1 - ((Math.floor(i / across) + .5 + jy * .3) / down) * 2;
    return [x * Math.sqrt(1 - y * y / 2) * .97, y * Math.sqrt(1 - x * x / 2) * .97];
  });
}

/**
 * @param {number} i @param {Way} way
 * @param {{frame: number[], plate: ReturnType<typeof deck>, seed: Spot, spin: number, kick: number, light: number,
 *   sheet: {x: number, y: number, w: number, h: number, across: number}}} room
 */
function shardAt(i, way, { frame, plate, seed, spin, kick, light, sheet }) {
  const { glass, scramble, latch, crack, burst } = way, [jx, jy] = stray(i), [kx, ky] = stray(i + 40);
  const { across } = sheet, down = 32 / across;
  const home = [sheet.x + ((i % across + .5) / across * 2 - 1) * sheet.w, sheet.y - ((Math.floor(i / across) + .5) / down * 2 - 1) * sheet.h];
  const c = Math.cos(spin), s = Math.sin(spin), a = seed[0] * c - seed[1] * s, b = seed[0] * s + seed[1] * c;
  const [px, py] = plate.at(a, b);
  const far = Math.hypot(a - contact[0], b - contact[1]);
  const split = ease(far * .4, far * .4 + .2, crack);
  const pop = Math.sin(Math.min(1, burst) * Math.PI), push = 1 + pop * .55;
  const tile = 1 - .125 * scramble, near = 1 + pop * (.18 + .5 * Math.abs(kx)) * (1 - latch);
  const mess = glass * scramble * .12 + kick * .02;
  return {
    x: lerp(px * push * frame[0], home[0], glass) + mess * jx,
    y: lerp(py * push * frame[1], home[1], glass) + mess * jy,
    w: sheet.w / across * tile, h: sheet.h / down * tile, near, split,
    yaw: jx * (.41 * scramble * glass + .5 * kick + .05 * split * (1 - glass)) + pop * kx * 1.5,
    pitch: ky * (.05 * split * (1 - glass) + pop * 1.3),
    roll: lerp(spin, 0, ease(0, .85, glass)) + jx * .29 * scramble * glass + jy * .16 * kick + pop * jy * 1.1,
    z: jx * .23 * scramble + kx * pop * .5 + light * .06 * (1 - latch) + kick * .2,
  };
}

/** @param {number} position @param {Way} way */
function spinAt(position, { depth }) {
  const step = depth < lock ? position % 16 : lerp(position % 4, needleAngle / stepAngle, ease(snap - .14, snap, depth));
  return needleAngle - step * stepAngle;
}
