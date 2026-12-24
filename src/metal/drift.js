const floors = 8;
const plunge = 3.66, landing = 4.84, lock = 5.16, snap = 5.54, joined = 7;

const lerp = (from, to, t) => from + (to - from) * t;
const ease = (from, to, x) => {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** @param {number} depth */
function unravel(depth) {
  const at = (from, to) => ease(from, to, depth);
  const off = Math.max(0, joined - depth), wrong = depth < snap ? 0 : Math.min(1, (off * 1.58) ** .57);
  return {
    depth, wrong,
    veil: 1 - at(.01, .87),
    loose: at(.01, .9),
    split: at(.73, 1.92),
    wring: at(1.96, 2.92),
    melt: at(2.12, 2.94),
    pool: at(2.86, 3.62),
    set: at(4.06, 4.78),
    rise: at(3.98, 5),
    song: at(landing - .06, landing + .01),
    stuck: depth > lock && depth < snap,
    crack: at(5.12, 5.6),
    burst: at(5.52, 6.3),
    glass: at(5.55, 6.66),
    square: at(5.7, 6.5),
    scramble: at(5.52, 6) * wrong,
    latch: 1 - Math.min(1, (off * 1.65) ** .55),
    home: at(joined + .12, floors - .08),
  };
}

/** @param {number} beat From 0 to 31. @param {number} wrong */
const pieceAt = (beat, wrong) => wrong > ((beat * 11 + 3) % 32 + .5) / 32 ? (beat * 9 + 4) % 32 : beat;

/** @param {number} index @param {ReturnType<typeof unravel>} way @returns {{column: number, piece: number | null}} */
function cueAt(index, { stuck, crack, wrong }) {
  if (!stuck) return { column: index % 16, piece: index % 4 ? null : pieceAt((index >> 2) % 32, wrong) };
  return { column: index % 4, piece: index % (crack < .4 ? 4 : crack < .75 ? 2 : 1) ? null : 0 };
}

/** @param {number} i */
const stray = i => [Math.sin(i * 12.9898 + 4.1) * 43758.5453 % 1, Math.sin(i * 78.233 + 1.7) * 24634.6345 % 1];

/**
 * @param {number} i @param {ReturnType<typeof unravel>} way
 * @param {{frame: number[], narrow: number, sway: number, kick: number, light: number}} room
 */
function adrift(i, way, { frame, narrow, sway, kick, light }) {
  const { split, wring, melt } = way;
  const side = i < 16 ? 1 : -1, t = (i % 16 - 7.5) / 7.5, [jx, jy] = stray(i);
  const angle = t * lerp(4.35, 7.2, wring) + (way.depth - 1.65) * 2.9 + wring * wring * 11 + sway;
  const front = Math.cos(angle) * side, wide = Math.sin(angle) * side;

  const lean = .94 * (1 - narrow) * (1 - wring), c = Math.cos(lean), s = Math.sin(lean);
  const coil = .69 * lerp(1, .06, wring ** .8), long = t * lerp(1.5, 1.62, wring);
  const x = lerp(t * 1.43, wide * coil * c + long * s, split);
  const y = lerp(side * (.23 + t * t * .12), wide * coil * s - long * c, split);

  const run = Math.max(0, Math.min(1, melt * 1.8 - .8 * Math.abs(jy)));
  const near = 1 + (.26 + .55 * front * (1 - wring)) * split;
  const squeeze = lerp(1, .87, narrow);
  return {
    x: x * frame[0] * squeeze + kick * .02 * jx,
    y: y * frame[1] * squeeze + kick * .02 * jy,
    w: .084 * near * frame[0],
    h: .179 * near * frame[1],
    yaw: wide * .85 * split + jx * .5 * kick,
    roll: lerp(t * .21, wide * .88 * (1 - wring), split) + jy * .16 * kick,
    z: front * .71 * split * (1 - .8 * wring) + light * .06 + kick * .2,
    run,
  };
}
