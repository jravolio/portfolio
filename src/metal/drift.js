const floors = 4;

const lerp = (from, to, t) => from + (to - from) * t;
const ease = (from, to, x) => {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** @param {number} depth */
function unravel(depth) {
  const off = Math.abs(floors - depth), wrong = Math.min(1, (off * 1.58) ** .57);
  return {
    depth,
    veil: 1 - ease(.01, .87, depth),
    loose: ease(.01, .9, depth),
    split: ease(.73, 1.92, depth),
    glass: ease(2.04, 3.71, depth),
    wrong,
    scramble: ease(1.1, 2.3, depth) * wrong,
    latch: 1 - Math.min(1, (off * 1.65) ** .55),
  };
}

/** @param {number} beat From 0 to 31. @param {number} wrong */
const pieceAt = (beat, wrong) => wrong > ((beat * 11 + 3) % 32 + .5) / 32 ? (beat * 9 + 4) % 32 : beat;

/** @param {number} i */
const stray = i => [Math.sin(i * 12.9898 + 4.1) * 43758.5453 % 1, Math.sin(i * 78.233 + 1.7) * 24634.6345 % 1];

/**
 * @param {number} i @param {ReturnType<typeof unravel>} way
 * @param {{frame: number[], narrow: number, sway: number, kick: number, light: number,
 *   sheet: {x: number, y: number, w: number, h: number, across: number}}} room
 */
function adrift(i, way, { frame, narrow, sway, kick, light, sheet }) {
  const { split, glass, scramble, latch } = way;
  const side = i < 16 ? 1 : -1, t = (i % 16 - 7.5) / 7.5, [jx, jy] = stray(i);
  const angle = t * 4.35 + (way.depth - 1.65) * 2.9 + sway;
  const front = Math.cos(angle) * side, wide = Math.sin(angle) * side;

  const lean = .94 * (1 - narrow), c = Math.cos(lean), s = Math.sin(lean);
  const x = lerp(t * 1.43, wide * .69 * c + t * 1.5 * s, split);
  const y = lerp(side * (.23 + t * t * .12), wide * .69 * s - t * 1.5 * c, split);

  const { across } = sheet, down = 32 / across;
  const home = [sheet.x + ((i % across + .5) / across * 2 - 1) * sheet.w, sheet.y - ((Math.floor(i / across) + .5) / down * 2 - 1) * sheet.h];
  const near = 1 + (.26 + .55 * front) * split, tile = 1 - .125 * scramble;
  const squeeze = lerp(1, .87, narrow);
  return {
    x: lerp(x * frame[0] * squeeze, home[0], glass) + (glass * scramble * .12 + kick * .02) * jx,
    y: lerp(y * frame[1] * squeeze, home[1], glass) + (glass * scramble * .12 + kick * .02) * jy,
    w: lerp(.084 * near * frame[0], sheet.w / across * tile, glass),
    h: lerp(.179 * near * frame[1], sheet.h / down * tile, glass),
    yaw: wide * .85 * split * (1 - glass) + jx * (.41 * scramble + .5 * kick),
    roll: lerp(lerp(t * .21, wide * .88, split), 0, glass) + jx * .29 * scramble + jy * .16 * kick,
    z: front * .71 * split * (1 - glass) + jx * .23 * scramble + light * .06 * (1 - latch) + kick * .2,
  };
}
