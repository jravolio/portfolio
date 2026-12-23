/** @typedef {[number, number]} Point */
/** @typedef {{points: Point[], loose: boolean, start: number}} Shard A convex piece of the page in CSS pixels. */

/** @param {Point[]} points */
function shardArea(points) {
  return Math.abs(points.reduce((sum, [x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    return sum + x * ny - nx * y;
  }, 0)) / 2;
}

/** @param {Point[]} points @returns {Point} */
function shardCentre(points) {
  const sum = points.reduce((a, p) => [a[0] + p[0], a[1] + p[1]], [0, 0]);
  return [sum[0] / points.length, sum[1] / points.length];
}

/** Zero when the point is inside. @param {Point[]} points @param {Point} hit */
function shardDistance(points, [x, y]) {
  let nearest = Infinity, side = 0, inside = true;
  points.forEach(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length];
    const dx = bx - ax, dy = by - ay;
    const turn = Math.sign(dx * (y - ay) - dy * (x - ax));
    if (turn && side && turn !== side) inside = false;
    side ||= turn;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    nearest = Math.min(nearest, Math.hypot(ax + dx * t - x, ay + dy * t - y));
  });
  return inside ? 0 : nearest;
}

/** Split a convex polygon along the line through (x, y) with the given normal. */
function splitShard(points, x, y, nx, ny) {
  /** @type {Point[]} */
  const front = [];
  /** @type {Point[]} */
  const back = [];
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    const da = (a[0] - x) * nx + (a[1] - y) * ny;
    const db = (b[0] - x) * nx + (b[1] - y) * ny;
    if (da >= 0) front.push(a);
    if (da <= 0) back.push(a);
    if (da * db < 0) {
      const t = da / (da - db);
      /** @type {Point} */
      const middle = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      front.push(middle);
      back.push(middle);
    }
  });
  return [front, back].map(half => half.length > 2 && shardArea(half) > .5 ? half : null);
}

/**
 * Break the glass around a hit: spokes run out from the impact and rings cross them.
 * Every piece stays convex, so later hits can break the same pieces again.
 * @param {Shard[]} shards @param {Point} hit
 * @param {{reach: number, spokes: number, rings: number, random?: () => number}} force
 */
function breakGlass(shards, [x, y], { reach, spokes, rings, random = Math.random }) {
  const turn = random() * Math.PI * 2;
  const angles = Array.from({ length: spokes }, (_, i) => turn + (i + (random() - .5) * .7) * Math.PI * 2 / spokes);
  const wedges = angles.map((from, i) => {
    const to = i + 1 < spokes ? angles[i + 1] : angles[0] + Math.PI * 2;
    return {
      from, to, middle: (from + to) / 2,
      rings: Array.from({ length: rings }, (_, ring) => ({
        distance: reach * ((ring + 1) / rings) ** 1.7 * (.78 + random() * .44),
        tilt: (random() - .5) * .5,
      })),
    };
  });
  return shards.flatMap(shard => {
    const near = shardDistance(shard.points, [x, y]) < reach;
    if (!near) return [shard];
    if (shardArea(shard.points) < 1400) return [{ ...shard, loose: true }];
    /** @type {Shard[]} */
    const pieces = [];
    for (const wedge of wedges) {
      let rest = splitShard(shard.points, x, y, -Math.sin(wedge.from), Math.cos(wedge.from))[0];
      rest = rest && splitShard(rest, x, y, Math.sin(wedge.to), -Math.cos(wedge.to))[0];
      for (const { distance, tilt } of wedge.rings) {
        if (!rest) break;
        const angle = wedge.middle + tilt;
        const [outer, inner] = splitShard(rest,
          x + Math.cos(wedge.middle) * distance, y + Math.sin(wedge.middle) * distance, Math.cos(angle), Math.sin(angle));
        if (inner) pieces.push({ points: inner, loose: true, start: shard.start });
        rest = outer;
      }
      if (rest) pieces.push({ points: rest, loose: shard.loose, start: shard.start });
    }
    return pieces;
  });
}

const shardStride = 18;

/**
 * Two faces and the cut edges of every loose piece. The vertex shader moves them.
 * @param {Shard[]} shards @param {Point} hit @param {number} thickness
 */
function shardMesh(shards, hit, thickness) {
  /** @type {number[]} */
  const out = [];
  for (const { points, start } of shards.filter(shard => shard.loose)) {
    const [cx, cy] = shardCentre(points);
    const area = shardArea(points);
    const away = Math.atan2(cy - hit[1], cx - hit[0]) + (Math.random() - .5) * .7;
    const distance = Math.hypot(cx - hit[0], cy - hit[1]);
    const blast = 260 + 900 * Math.exp(-distance / 420) + Math.random() * 220;
    const axis = Math.random() * Math.PI * 2;
    const spin = (1.4 + Math.random() * 5) * (area > 20000 ? .4 : 1);
    const motion = [
      Math.cos(away) * blast, Math.sin(away) * blast - 160, 240 + 1500 * Math.random() ** 2 + 700 * Math.exp(-distance / 300),
      Math.cos(axis) * spin, Math.sin(axis) * spin, (Math.random() - .5) * spin, start,
    ];
    const vertex = (x, y, z, nx, ny, nz, edge) =>
      out.push(x, y, z, nx, ny, nz, edge, cx, cy, Math.sqrt(area), ...motion, Math.random());
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      let nx = (b[1] - a[1]) / length, ny = (a[0] - b[0]) / length;
      if ((a[0] - cx) * nx + (a[1] - cy) * ny < 0) { nx = -nx; ny = -ny; }
      const inset = Math.abs((a[0] - cx) * nx + (a[1] - cy) * ny);
      for (const [z, nz] of [[0, 1], [-thickness, -1]]) {
        vertex(a[0], a[1], z, 0, 0, nz, 0);
        vertex(b[0], b[1], z, 0, 0, nz, 0);
        vertex(cx, cy, z, 0, 0, nz, inset);
      }
      for (const [p, z] of /** @type {[Point, number][]} */ ([[a, 0], [b, 0], [a, -thickness], [b, 0], [b, -thickness], [a, -thickness]])) {
        vertex(p[0], p[1], z, nx, ny, 0, 0);
      }
    });
  }
  return new Float32Array(out);
}
