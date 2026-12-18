function starHash(a, b, salt) {
  let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(salt, 1274126177);
  h = Math.imul(h ^ h >>> 13, 1103515245);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
}

/** @param {number} width @param {number} height @param {{x:number,y:number,w:number,h:number}[]} areas */
function makeStars(width, height, areas) {
  const wide = width >= 720;
  const g = 2;
  const cell = wide ? 55 : 36;
  const pad = wide ? 20 : 8;
  const centre = Math.round(width / 2);
  const axes = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const diagonals = [[1, 1], [-1, 1], [1, -1], [-1, -1]];

  const field = (x, y) => {
    const fx = x / 4, fy = y / 4, ix = Math.floor(fx), iy = Math.floor(fy);
    const u = fx - ix, v = fy - iy;
    const at = (i, j) => starHash(ix + i, iy + j, 9);
    const top = at(0, 0) + (at(1, 0) - at(0, 0)) * u;
    const low = at(0, 1) + (at(1, 1) - at(0, 1)) * u;
    return top + (low - top) * v;
  };
  const clear = (x, y, reach) => areas.every(a =>
    x + reach < a.x - pad || x - reach > a.x + a.w + pad || y + reach < a.y - pad || y - reach > a.y + a.h + pad);

  const colors = [["#5a6298", "#6a6299", "#506a94"], ["#9ea7d6", "#cab3f4", "#b7c3e6"], ["#f0c77e", "#cab3f4"]];
  const stars = [];
  /** @type {{x:number,y:number}[]} */
  const bright = [];
  const first = Math.floor(-centre / cell) - 1, last = Math.ceil((width - centre) / cell);
  for (let cy = 0; cy * cell < height; cy++) {
    for (let cx = first; cx <= last; cx++) {
      const f = field(cx, cy);
      if (starHash(cx, cy, 1) > .16 + .7 * f * f) continue;
      const x = Math.round((centre + (cx + .12 + .76 * starHash(cx, cy, 2)) * cell) / g) * g;
      const y = Math.round(((cy + .12 + .76 * starHash(cx, cy, 3)) * cell) / g) * g;
      const roll = starHash(cx, cy, 4);
      let depth = roll < .145 ? 2 : roll < .48 ? 1 : 0;
      if (depth === 2 && bright.some(s => Math.hypot(s.x - x, s.y - y) < cell * 3)) depth = 1;
      const reach = [1, 2, 4][depth] * g;
      if (x < reach || y < reach || x + reach + g > width || y + reach + g > height || !clear(x, y, reach)) continue;
      const pick = starHash(cx, cy, 5);
      const period = [7, 5, 6.5][depth] + starHash(cx, cy, 6) * [7, 6, 4][depth];
      if (depth === 2) bright.push({ x, y });
      stars.push({
        x, y, depth, period,
        phase: starHash(cx, cy, 7) * period,
        color: colors[depth][Math.floor(pick * colors[depth].length)],
        gem: depth === 2 && pick > .62,
      });
    }
  }
  const queue = stars.filter(s => s.depth === 2).sort((a, b) => a.y - b.y);
  queue.forEach((s, i) => { s.phase = s.period * (.25 - i / queue.length); });

  /** @param {CanvasRenderingContext2D} ctx @param {number} time */
  return (ctx, time) => {
    ctx.save();
    const dot = (x, y, color, alpha) => {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, g, g);
    };
    for (const s of stars) {
      const { x, y } = s;
      const wave = .5 + .5 * Math.sin((time + s.phase) / s.period * Math.PI * 2);
      if (s.depth === 0) {
        dot(x, y, s.color, .5 + .2 * Math.min(2, Math.floor(wave * 3)));
      } else if (s.depth === 1) {
        dot(x, y, s.color, wave > .55 ? 1 : .72);
        if (wave > .9) for (const [i, j] of axes) dot(x + i * g, y + j * g, s.color, .38);
      } else {
        const flare = Math.round(Math.pow(wave, 5) * 3);
        if (s.gem) {
          for (const [i, j] of axes) {
            dot(x + i * g, y + j * g, s.color, .85);
            if (flare >= 2) dot(x + 2 * i * g, y + 2 * j * g, s.color, flare === 3 ? .5 : .3);
          }
          dot(x, y, "#fff3dc", flare ? 1 : .25);
        } else {
          dot(x, y, "#fff3dc", 1);
          for (const [i, j] of axes) {
            for (let k = 1; k <= 1 + flare; k++) dot(x + i * k * g, y + j * k * g, s.color, k === 1 ? .9 : k === 2 ? .55 : .28);
          }
          if (flare === 3) for (const [i, j] of diagonals) dot(x + i * g, y + j * g, s.color, .3);
        }
      }
    }
    ctx.restore();
  };
}

// Sparks follow the mouse across the viewport, including the clearings in the sky.
function makeTrail() {
  let previous = null;
  const snap = n => Math.round(n / 2) * 2;
  /** @param {{clientX:number, clientY:number} | null} point */
  return (point, heat = 0) => {
    const last = previous;
    if (point && last && Math.hypot(point.clientX - last.x, point.clientY - last.y) < 28) return;
    previous = point && { x: point.clientX, y: point.clientY };
    if (!point || !last) return;
    const { x, y } = last;
    const seed = starHash(x, y, 13);
    const ember = starHash(x, y, 14) < heat;
    const color = ember ? (seed > .62 ? "#ffe681" : "#ff7434") : (seed > .62 ? "#f0c77e" : "#cab3f4");
    return { x: snap(x + seed * 12 - 6), y: snap(y), color };
  };
}
