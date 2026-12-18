/* global layer, noise, etch */

// Three bits per row keep the marks on the same pixel grid at every zoom.
const marks = {
  ".": [0, 0, 0, 0, 2], ":": [0, 2, 0, 2, 0], "+": [0, 2, 7, 2, 0],
  "^": [0, 2, 5, 0, 0], "/": [0, 1, 2, 4, 0], "*": [0, 5, 2, 5, 0],
  "#": [5, 7, 5, 7, 5], "=": [0, 7, 0, 7, 0], "~": [0, 0, 3, 6, 0]
};

function stamp(c, symbol, x, y, color) {
  c.fillStyle = color;
  marks[symbol].forEach((bits, row) => {
    for (let col = 0; col < 3; col++) {
      if (bits & (4 >> col)) c.fillRect(x + col, y + row, 1, 1);
    }
  });
}

// The warm pixels between the serifs belong to the old fire. Keep the cool metal intact.
function lettering(wordmark) {
  const plate = layer(wordmark.naturalWidth, wordmark.naturalHeight);
  plate.drawImage(wordmark, 0, 0);
  plate.clearRect(0, 0, plate.canvas.width, 155);
  const band = plate.getImageData(0, 155, plate.canvas.width, 100);
  const pixels = band.data;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i] > pixels[i + 2] + 14) pixels[i + 3] = 0;
  }
  plate.putImageData(band, 0, 155);
  return plate.canvas;
}

const fireColors = ["#000000", "#711532", "#b21b2c", "#e1341c", "#ff6823", "#ffa32d", "#ffd04a", "#ffe989", "#fff5c3"];

// Edges in the 1320px Pen plate. The A and V share a diagonal boundary.
const letters = [
  [0, 146, 0], [146, 276, .086], [276, 379, .161], [379, 446, .227], [446, 590, .285],
  [610, 779, .401], [743, 881, .479], [881, 997, .548], [997, 1108, .61],
  [1108, 1177, .665], [1177, 1320, .715],
];

function makeLetters(metal) {
  const stage = layer(metal.width, metal.height);
  const pieces = letters.map(([x, end, start]) => {
    const c = layer(end - x, metal.height);
    c.translate(-x, 0);
    if (end === 779 || x === 743) {
      const edge = end === 779 ? x : end;
      c.clip(new Path2D(`M${edge} 0H743V194L779 370V416H${edge}Z`));
    }
    c.drawImage(metal, 0, 0);
    return { x, start, sprite: c.canvas, shine: -1 };
  });
  let last = -1;
  return (time, pointerX, intro) => {
    const hovered = pieces.findIndex(p => pointerX >= p.x && pointerX < p.x + p.sprite.width);
    if (hovered !== last && hovered >= 0 && !intro) pieces[hovered].shine = time;
    last = hovered;
    if (!intro && !pieces.some(p => time - p.shine < .29)) return metal;

    stage.clearRect(0, 0, metal.width, metal.height);
    for (const { x, start, sprite, shine } of pieces) {
      const u = intro ? Math.max(0, Math.min(1, (time - start) / .4)) : 1;
      const lift = Math.round(20 * (1 - u) ** 3 - 13 * Math.sin(Math.PI * u) ** 2);
      stage.save();
      stage.translate(x, lift);
      stage.globalAlpha = .52 + .48 * Math.min(1, u * 3);
      stage.drawImage(sprite, 0, 0);
      const sweep = intro ? u : (time - shine) / .29;
      if (sweep > 0 && sweep < 1) {
        const head = Math.round((sprite.width + 156) * sweep);
        stage.beginPath();
        stage.moveTo(head, 150);
        stage.lineTo(head - 46, 150);
        stage.lineTo(head - 156, 410);
        stage.lineTo(head - 110, 410);
        stage.clip();
        stage.globalCompositeOperation = "lighter";
        stage.globalAlpha = .84;
        stage.drawImage(sprite, 0, 0);
      }
      stage.restore();
    }
    return stage.canvas;
  };
}

function makeFire() {
  const width = 330, height = 55;
  const c = layer(width, height);
  const heat = new Uint8Array(width * height);
  const jets = [];
  const cinders = [];
  for (const [start, end, count] of [[14, 135, 11], [167, 317, 13]]) {
    for (let i = 0; i < count; i++) {
      const x = start + (end - start) * i / (count - 1);
      const edge = i === 0 || i === count - 1;
      const startTime = letters[letters.findIndex(([, right]) => right > 4 * x)][2];
      jets.push({ x, startTime, phase: noise(x + 4) * 19, size: edge ? 17 : 18 + noise(x + 53) * 14,
        lean: 0, lift: 0, force: 0 });
    }
  }

  // Sample the previous flame, before its ASCII highlights are drawn.
  function touch(x, y, vx, vy, time) {
    if (x < 0 || x >= width || y < 0 || y >= 41) return 0;
    const i = Math.floor(y) * width + Math.floor(x);
    const warmth = Math.max(heat[i], heat[i + width]) / 8;
    if (!warmth) return 0;
    if (Math.abs(vx) + Math.abs(vy) > .45 && (!cinders.length || time - cinders.at(-1).time > .06)) {
      cinders.push({ x, y, time, vx: vx * 16, vy: 59 - 17 * vy });
    }
    for (const jet of jets) {
      const dx = jet.x - x;
      const local = Math.max(0, 1 - Math.abs(dx) / 27);
      if (!local) continue;
      // The centre dips, the edges rise, and fast strokes carry the tips sideways.
      const pressure = local * Math.sqrt(warmth);
      if (pressure < jet.force) continue;
      jet.force = pressure;
      jet.lean = pressure * (15 * Math.tanh(dx / 5) + 13 * vx);
      jet.lift = pressure * (Math.min(11, Math.abs(dx) * 2.8 - 16) - 9 * vy);
    }
    return warmth;
  }

  function burn(time, intro) {
    heat.fill(0);
    for (const jet of jets) {
      const { x, startTime, phase, size, lean, lift } = jet;
      const spark = intro ? Math.min(1, (time - startTime - .075) / .24) : 1;
      if (spark <= 0) continue;
      const t = time * 4 + phase;
      const length = Math.max(4, size + 6 * Math.sin(t) + 3 * Math.cos(t * 1.7) + lift) * spark;
      for (let y = Math.ceil(43 - length); y < height; y++) {
        const rise = Math.max(0, 43 - y);
        const u = rise / length;
        const bend = Math.sin(t - rise * .28) * 3 + Math.sin(phase + time * 2.4) * 2;
        const axis = x + bend * u + lean * u * (1.7 - .7 * u);
        const tail = Math.max(0, y - 43);
        const r = (11.8 + 1.6 * Math.cos(t - rise * .48)) * (1 - u * .94);
        const core = (1.07 - .77 * u - tail * .088) * Math.min(1, spark * 2);
        const left = Math.max(0, Math.ceil(axis - r)), right = Math.min(width - 1, axis + r);
        for (let k = left; k <= right; k++) {
          const value = core - Math.abs(k - axis) / r * (.93 - u * .62);
          const level = Math.min(8, Math.floor(value * 8 + ((y ^ k) & 1) * .46));
          const i = y * width + k;
          if (level > heat[i]) heat[i] = level;
        }
      }
    }

    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width;) {
        const level = heat[row + x];
        let end = x + 1;
        while (end < width && heat[row + end] === level) end++;
        c.fillStyle = fireColors[level];
        if (level) c.fillRect(x, y, end - x, 1);
        else c.clearRect(x, y, end - x, 1);
        x = end;
      }
    }

    // The lines of type travel upwards through the flame, from hashes to flying punctuation.
    const scroll = Math.floor(time * 17);
    for (let y = 6 - scroll % 6; y < 51; y += 6) {
      for (let x = 3; x < width - 3; x += 4) {
        const level = heat[(y + 2) * width + x + 1];
        const seed = noise(x + (y + scroll) * 71);
        if (!level || seed < .42) continue;
        const symbol = ".:^/+*#=+"[level];
        const ink = level >= 7 ? level - 3 : Math.min(8, level + 3);
        c.fillStyle = fireColors[Math.max(0, level - 2)];
        c.fillRect(x, y, 3, 5);
        stamp(c, symbol, x, y, fireColors[ink]);
      }
    }
    for (const jet of jets) {
      const { x, phase, startTime, lean, lift } = jet;
      jet.force = 0;
      jet.lean = Math.abs(lean) < .1 ? 0 : lean * .5;
      jet.lift = Math.abs(lift) < .1 ? 0 : lift * .5;
      if (intro && time < startTime + .28) continue;
      const age = (phase + time * .58) % 1;
      const dx = Math.sin(phase + age * 5) * 4;
      stamp(c, age < .5 ? "*" : age < .7 ? "+" : age < .85 ? ":" : ".", Math.round(x + dx),
        Math.round(30 - 30 * age), fireColors[6 - Math.floor(age * 6)]);
    }
    while (cinders.length && time - cinders[0].time > .48) cinders.shift();
    for (const ember of cinders) {
      const age = Math.max(0, time - ember.time);
      const x = ember.x + ember.vx * (1 - Math.exp(-6 * age)) + 2 * Math.sin(17 * age);
      const y = ember.y - age * ember.vy;
      stamp(c, age < .16 ? "*" : age < .32 ? "+" : ".", Math.round(x), Math.round(y),
        fireColors[8 - Math.floor(age * 14)]);
    }
    return c.canvas;
  }
  return { burn, touch };
}

function drawCandle(c, t, wind, heat) {
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  heat.fill(0);
  const length = 15 + Math.round(2 * Math.sin(t * 6) + Math.cos(t * 11));
  const sway = 2 * Math.sin(4 * t) + 1.5 * Math.cos(7 * t) + wind * 6;
  const tip = 41 - length;
  // Delay the tip motion along the plume so the smoke rises independently of the wick.
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < 50; i++) {
      const d = i / 50;
      const wave = d * 13 - t * 2.5;
      const curl = Math.sin(wave) * Math.min(1, d * 5);
      const x = Math.round(32 + sway * (1 - d) ** 6 + d * 26 + curl * 6);
      const y = Math.round(26 - d * 23 + (tip - 26) * (1 - d) ** 7 + Math.cos(wave) * d * 2.2);
      const r = Math.round(2.4 * Math.sin(d * Math.PI) + curl * .45);
      c.fillStyle = pass ? (d > .68 ? "#714995" : "#9867b7") : (d > .72 ? "#332248" : "#543470");
      if (pass) c.fillRect(x, y, r === 2 ? 2 : 1, 1);
      else c.fillRect(x - r, y - r, 2 * r + 1, 2 * r + 1);
      if (pass && (i - Math.floor(t * 15)) % 19 === 0) {
        stamp(c, d < .66 ? "~" : ":", x - 1, y - 2, "#c89cdd");
      }
    }
  }
  for (let r = 11; r > 3; r -= 2) {
    c.fillStyle = r > 7 ? "#f7731810" : "#ff8c3020";
    for (let y = -r; y < r; y++) {
      const half = Math.round(Math.sqrt(r * r - y * y));
      c.fillRect(32 - half, 35 + y, half * 2, 1);
    }
  }
  for (let y = tip; y <= 42; y++) {
    const u = Math.max(0, (41 - y) / length);
    const x = 32 + sway * u * u;
    const r = 1 + 4.2 * Math.sin(Math.PI * Math.pow(1 - u, 1.8));
    for (let dx = -Math.floor(r); dx <= r; dx++) {
      const level = Math.max(1, Math.min(8, Math.round(9 - u * 5 - Math.abs(dx) / r * 4)));
      const col = Math.round(x) + dx;
      heat[y * c.canvas.width + col] = level;
      c.fillStyle = fireColors[level];
      c.fillRect(col, y, 1, 1);
    }
  }
  stamp(c, "^", 31, 30, "#ffe89a");
  stamp(c, "+", 31, 35, "#ff8b23");
  const ember = (t * .7) % 1;
  stamp(c, ember < .65 ? "+" : ".", 26 - Math.floor(ember * 3), 34 - Math.round(ember * 16),
    fireColors[5 - Math.floor(ember * 5)]);
  c.fillStyle = "#402036";
  c.fillRect(32, 40, 1, 6);
}

function makeCrown(wordmark, skull) {
  const metal = makeLetters(lettering(wordmark));
  const { burn, touch } = makeFire();
  const bone = layer(65, 93);
  bone.drawImage(skull, 0, 0, 65, 93);
  bone.clearRect(0, 0, 65, 26);
  etch(bone);
  // Remove the black matte so stars show through around the skull.
  const sprite = bone.getImageData(0, 0, 65, 93);
  for (let i = 0; i < sprite.data.length; i += 4) {
    if (sprite.data[i] + sprite.data[i+1] + sprite.data[i+2] < 32) sprite.data[i+3] = 0;
  }
  bone.putImageData(sprite, 0, 0);
  stamp(bone, "#", 49, 56, "#9284af");
  stamp(bone, "#", 46, 61, "#5e5374");
  stamp(bone, "/", 18, 44, "#fff3dc");
  stamp(bone, "/", 22, 43, "#fff3dc");
  stamp(bone, "+", 29, 57, "#ff6d36");
  const candles = [1, -1].map(side => ({
    side, c: layer(72, 46), heat: new Uint8Array(72 * 46), wind: 0
  }));
  let previous = null;
  let frame = -1;
  let fire;

  let intro = true;
  return function drawCrown(view, bounds, time, pointer, still) {
    if (intro && (still || time >= letters[letters.length - 1][2] + .4)) {
      intro = false;
      frame = -1;
    }
    const w = bounds.w, h = bounds.h;
    const width = h * 330 / 104, left = (w - width) / 2;
    const scale = h * .79 / 93;
    let warmth = 0;
    if (pointer && !still) {
      const px = pointer.x - bounds.x, py = pointer.y - bounds.y;
      const x = (px - left) * 104 / h, y = py * 104 / h;
      const dx = previous ? x - previous.x : 0, dy = previous ? y - previous.y : 0;
      const distance = Math.hypot(dx, dy);
      // Sample short sweeps between frames. A jump across the page isn't a stroke.
      const steps = distance < 96 ? Math.max(1, Math.ceil(distance / 5)) : 1;
      const vx = distance < 96 ? Math.tanh(dx / 12) : 0;
      const vy = distance < 96 ? Math.tanh(dy / 12) : 0;
      for (let i = steps - 1; i >= 0; i--) {
        warmth = Math.max(warmth, touch(x - dx * i / steps, y - dy * i / steps, vx, vy, time));
      }
      previous = { x, y };
      for (const candle of candles) {
        const { side } = candle;
        const wick = side === 1 ? left * .4 : w - left * .4;
        const u = (px - wick) * side / scale;
        const v = Math.floor((py - h * .58) / scale + 63.5);
        if (v < 0 || v >= 46 || Math.abs(u) > 20) continue;
        const power = candle.heat[v * 72 + Math.floor(u + 32.5)] / 8;
        if (!power) continue;
        candle.wind = power * (vx * side + (u < 0 ? .9 : -.9));
        warmth = Math.max(warmth, power);
      }
    } else previous = null;
    const tick = Math.floor(time * 15);
    if (frame !== tick) {
      frame = tick;
      const t = tick / 15;
      fire = burn(t, intro);
      for (let i = 0; i < 2; i++) {
        const candle = candles[i];
        drawCandle(candle.c, t + i * 3.75, candle.wind, candle.heat);
        candle.wind = Math.abs(candle.wind) < .02 ? 0 : candle.wind * .46;
      }
    }
    view.save();
    view.translate(bounds.x, bounds.y);
    view.imageSmoothingEnabled = false;
    view.drawImage(fire, left, 0, width, h * fire.height / 104);
    view.imageSmoothingEnabled = true;
    const x = pointer && pointer.y > bounds.y + h * .38 && pointer.y < bounds.y + h * .94
      ? (pointer.x - bounds.x - left) * 1320 / width : -1;
    view.drawImage(metal(time, x, intro), left, 0, width, h);
    view.imageSmoothingEnabled = false;
    for (const { side, c } of candles) {
      view.save();
      view.translate(side === 1 ? left * .4 : w - left * .4, h * .58);
      view.scale(scale * side, scale);
      view.drawImage(bone.canvas, -32.5, -46.5);
      view.drawImage(c.canvas, -32.5, -63.5);
      view.restore();
    }
    view.restore();
    return warmth;
  };
}
