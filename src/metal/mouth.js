/* global mouthShaders, metalShaders, makeFoundry, makeRecord, unravel, adrift, ease, lerp, deck, keeperAt, pourOut, shardAt, spinAt, rings, stepAngle, contact, plunge, snap */
/**
 * @typedef {{metal: number, was: number, pour: number, heat: number, light: number}} Tooth
 * One tooth is one step. `metal` is 0 for bone, 1 chrome, 2 ice, 3 blood, 4 gold.
 */

// Half an arch, from the front teeth to the back: width, height, how pointed.
const upperTeeth = [[1, .33, 0], [.82, .29, .1], [.88, .37, 1], [.8, .28, .35], [.78, .25, .2], [.88, .225, 0], [.86, .205, 0], [.76, .185, 0]];
const lowerTeeth = [[.86, .265, 0], [.84, .265, 0], [.88, .325, .9], [.84, .27, .3], [.84, .245, .15], [.9, .215, 0], [.88, .2, 0], [.78, .18, 0]];

/** Sixteen characters each, spaces included. */
const engravings = [" RUN YOUR MOUTH ", "  JULIO AVOLIO  "];

/** A cube's grid pushed out to a sphere, so no corner of a tooth pinches. */
function ballMesh(cells) {
  const points = [], faces = [];
  for (let side = 0; side < 6; side++) {
    const base = points.length / 3, axis = side >> 1, sign = side & 1 ? 1 : -1;
    for (let i = 0; i <= cells; i++) for (let j = 0; j <= cells; j++) {
      const p = [0, 0, 0];
      p[axis] = sign;
      p[(axis + 1) % 3] = Math.tan((i / cells - .5) * Math.PI / 2);
      p[(axis + 2) % 3] = Math.tan((j / cells - .5) * Math.PI / 2);
      const long = Math.hypot(...p);
      points.push(...p.map(n => n / long));
    }
    for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) {
      const a = base + i * (cells + 1) + j, b = a + cells + 1;
      faces.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return { points: new Float32Array(points), faces: new Uint16Array(faces) };
}

/** @param {NonNullable<ReturnType<typeof openMetal>>} metal */
function makeMouth(metal) {
  const { gl, program, texture, target, into, draw } = metal;
  const solid = Object.fromEntries([
    ["teeth", "enamel", "tooth"], ["flesh", "latex", "flesh"], ["gum", "meat", "gum"], ["blob", "mercury", "blob"], ["spark", "ember", "spark"],
  ].map(([name, fragment, vertex]) => [name, program(mouthShaders[fragment], mouthShaders[vertex])]));
  const throat = program(mouthShaders.throat, metalShaders.screen), mould = program(mouthShaders.mould);
  const cast = makeFoundry(metal), record = makeRecord(metal, cast);

  const ball = ballMesh(18);
  const seats = gl.createBuffer();
  function meshOf(points, faces) {
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    if (points) {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW);
    return array;
  }
  function gridOf(across, down) {
    const faces = [];
    for (let y = 0; y < down - 1; y++) for (let x = 0; x < across - 1; x++) {
      const a = y * across + x;
      faces.push(a, a + across, a + 1, a + 1, a + across, a + across + 1);
    }
    return { size: [across, down], count: faces.length, array: meshOf(null, new Uint32Array(faces)) };
  }
  const single = meshOf(ball.points, ball.faces);
  const row = meshOf(ball.points, ball.faces);
  gl.bindBuffer(gl.ARRAY_BUFFER, seats);
  gl.bufferData(gl.ARRAY_BUFFER, 32 * 96, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 6; i++) {
    gl.enableVertexAttribArray(i + 1);
    gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, 96, i * 16);
    gl.vertexAttribDivisor(i + 1, 1);
  }
  // One letter to a tooth, cast in the same foundry as the jaw.
  let engraving = target(16, 2);
  const engrave = () => { engraving = cast(16 * 128, 2 * 128, 128, 1, ink => {
    ink.font = "italic 700 124px 'Archivo Poster'";
    ink.textAlign = "center";
    engravings.forEach((line, below) => [...line].forEach((letter, i) => {
      const { actualBoundingBoxAscent: up, actualBoundingBoxLeft: left, actualBoundingBoxRight: right } = ink.measureText(letter);
      const squeeze = Math.min(1, 98 / (left + right));
      ink.save();
      ink.translate((i + .5) * 128, (below + .5) * 128 + up / 2);
      ink.scale(squeeze, 1);
      ink.fillText(letter, (left - right) / 2, 0);
      ink.restore();
    }));
  }); record.press(); };
  const skin = gridOf(400, 120), ridge = gridOf(260, 16);
  const plan = texture(), hide = target(skin.size[0], skin.size[1] * 4, gl.RGBA32F);
  const line = new Float32Array(128 * 2 * 4), instances = new Float32Array(32 * 24);

  /** @type {Tooth[]} Sixteen above, then sixteen below, both from left to right. */
  const teeth = Array.from({ length: 32 }, () => ({ metal: 0, was: 0, pour: 0, heat: 0, light: 0 }));
  const pose = { part: 0, open: 0, tremble: 0, tongue: 0, lookX: 0, lookY: 0, swing: 0, party: 0, grin: 0, whirl: 0, tide: 0, beat: 0, scratch: 0 };
  /** @type {{x: number, y: number, born: number, long: number}[]} */
  const drips = [];
  const lens = { frame: [1, 1, 0, 0], far: 6, spread: 1.17, tall: 1, fall: 0, narrow: 0 };
  let way = unravel(0), hero = 24;
  const tap = [0, 0, 9, 0];
  let sheet = { x: 0, y: 0, w: 1, h: 1, across: 8 };
  /** @type {{x: number, y: number, z: number, yaw: number, half: number, height: number, deep: number, side: number, point: number}[]} */
  let places = [];

  /** Frame the bite for a window. Narrow ones flatten the arch, so the back teeth stay wide enough to hit. */
  function fit(width, height) {
    const narrow = Math.max(0, Math.min(1, (1.5 - width / height) / .9));
    lens.spread = 1.17 - narrow * .5;
    lens.tall = 1 + narrow * .4;
    const bite = Math.sin(lens.spread) + .02;
    const half = Math.min(width * (.36 + narrow * .12), height * .70);
    lens.frame = [half / bite / (width / 2), half / bite / (height / 2), 0, -.01 + narrow * .12];
    lens.narrow = ease(-1.38, -.6, -width / height);
  }

  /** @param {number} depth @param {typeof sheet} place */
  function sink(depth, place) {
    way = unravel(depth);
    sheet = place;
    lens.fall = Math.min(.95, depth) * 1.24 / lens.frame[1];
  }
  const floating = i => adrift(i, way, {
    frame: lens.frame, narrow: lens.narrow, sway: pose.lookX * 1.6 + pose.whirl, kick: teeth[i].heat ** 2, light: teeth[i].light,
  });
  function plot() {
    const [fx, fy] = lens.frame, wide = 1 / fx, tall = 1 / fy, side = hero < 16 ? 1 : -1;
    const plate = deck(way, wide, tall), spin = spinAt(pose.beat, way) + pose.scratch;
    const coils = teeth.map((_, i) => {
      const f = floating(i);
      return { ...f, x: f.x / fx, y: f.y / fy, w: f.w / fx, h: f.h / fy };
    });
    return { wide, tall, side, plate, spin, coils, keeper: keeperAt(way, plate, wide, tall, coils[hero], side) };
  }
  const pieces = (plate, spin) => record.seeds(sheet.across).map((seed, i) => shardAt(i, way, {
    frame: lens.frame, plate, seed, spin, kick: teeth[i].heat ** 2, light: teeth[i].light, sheet,
  }));

  // Behind closed lips the teeth sit back, and they come forward with the grin.
  const sunk = () => (pose.part - 1) * .5;
  const drop = () => pose.open * .92 + .012;
  function settle() {
    places = [upperTeeth, lowerTeeth].flatMap((half, below) => {
      const side = below ? -1 : 1;
      const mouth = [...half.toReversed(), ...half];
      const total = mouth.reduce((sum, [w]) => sum + w, 0);
      let sum = 0;
      return mouth.map(([w, tall, point], i) => {
        const angle = ((sum + w / 2) / total * 2 - 1) * lens.spread;
        sum += w;
        const x = Math.sin(angle), z = (Math.cos(angle) - 1) * .74 + (below ? -.035 : 0) + sunk();
        const height = tall * lens.tall;
        const bite = .085 * x * x + (below ? -drop() * (1 - .22 * x * x) : .012);
        const half = w / total * lens.spread * .985;
        return { x, y: bite + side * height, z, yaw: Math.atan2(Math.sin(angle) * .74, Math.cos(angle)), half, height, deep: .085, side, point, i };
      });
    });
    // The gum follows the same seats, and rises where two teeth meet.
    for (let below = 0; below < 2; below++) {
      const seatsHere = places.slice(below * 16, below * 16 + 16);
      const angles = seatsHere.map(p => Math.asin(p.x));
      for (let i = 0; i < 128; i++) {
        const a = (i / 127 * 2 - 1) * (lens.spread + .10);
        let k = angles.findIndex(b => b > a);
        if (k < 0) k = 16;
        const l = Math.max(0, k - 1), r = Math.min(15, k);
        const t = l === r ? 0 : (a - angles[l]) / (angles[r] - angles[l]);
        const y = seatsHere[l].y * (1 - t) + seatsHere[r].y * t;
        line.set([a, y, Math.sin(t * Math.PI) ** 6, 0], (below * 128 + i) * 4);
      }
    }
  }

  /** Where a point in the mouth lands on screen, from 0 to 1 with y down. */
  function project(x, y, z) {
    const turn = (a, b, angle) => [Math.cos(angle) * a + Math.sin(angle) * b, -Math.sin(angle) * a + Math.cos(angle) * b];
    // GLSL matrices fill by column, so this mirrors turn(a) * v in the shaders.
    [x, z] = turn(x, z, pose.lookX);
    [y, z] = turn(y, z, pose.lookY);
    const w = 1 - z / lens.far;
    return [(x * lens.frame[0] / w + lens.frame[2]) * .5 + .5, .5 - ((y + lens.fall) * lens.frame[1] / w + lens.frame[3]) * .5];
  }

  function advance(dt) {
    for (const tooth of teeth) {
      if (tooth.metal) tooth.pour = Math.min(1, tooth.pour + dt / .62);
      else if (tooth.pour) tooth.pour = Math.max(0, tooth.pour - dt / .30);
      tooth.heat = Math.max(0, tooth.heat - dt / .75);
      tooth.light *= Math.exp(-dt * 11);
    }
    if (way.depth < .7) hero = [...teeth.keys()].find(i => teeth[i].metal === 4) ?? 21;
    pose.tide += dt * (1 - way.set) * 6;
    pose.whirl += dt * way.wring * (way.depth < 3.2 ? 5 : 0);
    tap[2] += dt;
    tap[3] *= Math.exp(-dt * 2.4);
  }

  function shape() {
    const { part, open, grin } = pose;
    const wide = Math.sin(lens.spread) + .135 + grin * .03 - (1 - part) * .10;
    const rest = lens.tall;
    return [wide, part * .30 * rest + .012, part * (.25 * rest + open * .98) + .012, .055 + grin * .10 - (1 - part) * .05 - open * .16];
  }

  /** @param {number} time @param {WebGLTexture} waves */
  function pour(time, waves) {
    if (way.veil) {
      into(hide);
      mould({ frame: lens.frame, look: [pose.lookX, pose.lookY, lens.far], time, fall: lens.fall, shape: shape(), waves, grid: skin.size, lipSize: [.17, .22, pose.tremble, .3 + pose.open] });
      draw();
    }
    const { wide, tall, side, plate, coils, keeper } = plot();
    coils[hero].run = 0;
    record.pour(pourOut(way, plate, { wide, tall, time, lean: .94 * (1 - lens.narrow), teeth: coils, keeper, side }), lens.frame);
  }

  function toothRow(i, x, y, w, h, yaw, roll, z, { sharp = 0, heat = 0, solid = 0 } = {}) {
    const p = places[i], tooth = teeth[i];
    return [p.x, p.y, p.z, p.yaw, p.half, p.height, p.deep, p.side,
      tooth.metal || tooth.was, tooth.pour, Math.max(tooth.heat, heat), tooth.light, p.point + sharp, i * 1.37 + .5, Math.sin(i * 12.9) * .025, i,
      x, y, w, h, yaw, roll, z, solid];
  }

  /**
   * @param {{time: number, pulse: number, torch: number[]}} light
   * @param {{page: WebGLTexture, pixels: number[], whole: number}} forged
   */
  function render({ time, pulse, torch }, { page, pixels, whole }) {
    settle();
    const look = [pose.lookX, pose.lookY, lens.far];
    const { veil } = way;
    const common = { frame: lens.frame, look, time, pulse, torch, shape: shape(), fall: lens.fall, sink: (1 - veil) * .49, veil };
    const glow = pose.part * (.35 + pulse * .9 + pose.open * .5);
    if (veil) {
      gl.disable(gl.DEPTH_TEST);
      throat({ ...common, glow });
      draw();
    }
    gl.enable(gl.DEPTH_TEST);

    const blob = (which, place, bulk, tint, gloss, more = [0, 0, 0, 0]) => {
      solid.blob({ ...common, which, place, bulk, tint, gloss, pose: more });
      gl.bindVertexArray(single);
      gl.drawElements(gl.TRIANGLES, ball.faces.length, gl.UNSIGNED_SHORT, 0);
    };
    if (veil) {
      const floor = -drop();
      blob(3, [0, .30 - .04 * pose.open, -.86, 0], [.075, .15, .075, 0], [.9, .02, .04], .8, [pose.swing, 0, 0, 0]);
      blob(0, [0, floor - .16 + pose.tongue * .08, -.72, 0], [.54, .26, .52, 0], [.85, .012, .035], 1, [pose.tongue + .25, 0, 0, 0]);
      blob(1, [0, floor + .10 + pose.tongue * .17, -.42, 0], [.042, .042, .042, 0], [1, 1, 1], 0);

      gl.bindTexture(gl.TEXTURE_2D, plan);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 128, 2, 0, gl.RGBA, gl.FLOAT, line);
      for (const side of [1, -1]) {
        solid.gum({ ...common, plan, grid: ridge.size, arch: [1, .74, sunk(), 0], ridge: [side, 0, 0, 0] });
        gl.bindVertexArray(ridge.array);
        gl.drawElements(gl.TRIANGLES, ridge.count, gl.UNSIGNED_INT, 0);
      }
    }

    const { plate, spin, coils, keeper } = plot(), { depth } = way, [fx, fy] = lens.frame;
    const enamel = { ...common, sink: 0, party: pose.party, engraving: engraving.texture, page, pixels, sheet: [sheet.x, sheet.y, sheet.w, sheet.h], drift: [way.loose, way.split] };
    const grind = copies => {
      solid.teeth(enamel);
      gl.bindVertexArray(row);
      gl.bindBuffer(gl.ARRAY_BUFFER, seats);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, instances, 0, copies * 24);
      gl.drawElementsInstanced(gl.TRIANGLES, ball.faces.length, gl.UNSIGNED_SHORT, 0, copies);
    };
    if (depth < 3.2) {
      coils.forEach((f, i) => {
        const gone = i === hero ? way.melt > 0 ? 0 : 1 : 1 - ease(.25, .85, f.run);
        instances.set(toothRow(i, f.x * fx, f.y * fy, f.w * fx * gone, f.h * fy * gone, f.yaw, f.roll, f.z, { heat: ease(0, .5, f.run) * .74, solid: i === hero ? 1 : 0 }), i * 24);
      });
      grind(32);
    }

    const steps = teeth.flatMap(({ metal: cap, light, heat }) => [cap, light, heat, 0]);
    const { set, crack } = way, ember = 1 - ease(snap, snap + .16, depth);
    const heat = Math.max(ease(2.2, 2.6, depth) * (1 - .62 * ease(3.1, 3.6, depth)) - ease(3.7, 4.2, depth), 0);
    const pressed = {
      ...common, disc: [plate.x, plate.y, plate.size, plate.tilt], "steps[0]": steps, tap, lower: Math.max(0, Math.sin(2 * plate.tilt) - .27 - .09 * way.set),
      frozen: [set, spin, ease(3.0, 3.8, depth), heat],
      swell: [pose.tide, .55 * way.pool * (1 - ease(3.4, 3.7, depth)) + .10 + pulse * .22, Math.max(0, depth - plunge) * 2.1, .95 * ease(plunge, plunge + .03, depth) * (1 - ease(3.95, 4.5, depth))],
    };
    if (depth > 2.72 && ember) record.pool({
      ...pressed, ember, puddle: [way.pool, 1 - ease(3.3, 4.2, depth), crack, Math.sin(plate.tilt)], needle: contact, mirrored: [keeper.x, keeper.y, keeper.w + .001, keeper.h + .001],
    });
    if (crack > 0) record.shatter({
      ...pressed, frozen: [1, 0, 1, 0], drift: [way.glass, way.square, way.glass ** 1.5, way.latch], loss: [way.scramble, 1 - whole, ease(0, .4, crack)],
      page, pixels, sheet: enamel.sheet,
    }, pieces(plate, spin).map((s, i) => [
      s.x, s.y, s.w, s.h, s.yaw, s.pitch, s.roll, s.z, ...record.seeds(sheet.across)[i], s.split * .008, s.near, teeth[i].metal, teeth[i].light, teeth[i].heat, i,
    ]));
    if (way.melt > 0 && depth < 6.1) {
      record.flow({ ...common, heat, twist: ease(2.5, 2.9, depth) * (1 - ease(3.1, 3.5, depth)) });
      if (keeper.w > 0) {
        gl.enable(gl.DEPTH_TEST);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        instances.set(toothRow(hero, keeper.x * fx, keeper.y * fy, keeper.w * fx, keeper.h * fy, keeper.yaw, keeper.roll, keeper.z, { sharp: keeper.sharp * 2.6, solid: 1 }), 0);
        grind(1);
      }
    }

    if (!veil) return;
    while (drips.length && time - drips[0].born > 4) drips.shift();
    for (const { x, y, born, long } of drips) {
      const age = time - born, fall = Math.max(0, age - 1.5);
      blob(2, [x, y - fall * fall * 2.6, .10 - x * x * .5, 0], [.017, 0, 0, 0], [.95, .015, .035], 1, [Math.min(1, age / 1.5) ** 2 * long + .01, Math.min(1, fall * 3), 0, 0]);
    }

    solid.flesh({ ...common, hide: hide.texture, grid: skin.size, glow });
    gl.bindVertexArray(skin.array);
    gl.drawElements(gl.TRIANGLES, skin.count, gl.UNSIGNED_INT, 0);
  }

  /** @param {{x: number, y: number, seed: number, age: number}[]} blows */
  function sparks(blows, view) {
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (const blow of blows) {
      solid.spark({ blow: [blow.x, blow.y, blow.seed, blow.age], view2: view });
      draw(4, 70);
    }
    gl.disable(gl.BLEND);
  }

  /** Each tooth's box on screen, in fractions of the window. Neighbours meet halfway, so no blow falls between them. */
  function boxes() {
    settle();
    const faces = places.map(p => {
      const out = p.deep * .5, x = p.x + Math.sin(p.yaw) * out, z = p.z + Math.cos(p.yaw) * out;
      const [across, gum] = project(x, p.y, z), [, edge] = project(x, p.y - p.side * p.height * 1.04, z);
      return { across, top: Math.min(gum, edge), tall: Math.abs(edge - gum) };
    });
    const now = plot(), torn = way.crack > 0 ? pieces(now.plate, now.spin) : undefined;
    return faces.map(({ across, top, tall }, i) => {
      const at = i % 16, before = at ? faces[i - 1].across : 2 * across - faces[i + 1].across;
      const after = at < 15 ? faces[i + 1].across : 2 * across - faces[i - 1].across;
      const seat = [(before + across) / 2, top, (after - before) / 2, tall, 0, 0];
      if (!way.loose) return seat;
      const [fx, fy] = lens.frame, { plate, spin, coils } = now;
      const box = (cx, cy, w, h, near, turn) => [(cx + 1 - w) / 2, (1 - cy - h) / 2, w, h, near, turn];
      const blend = (from, to, t) => t ? from.map((value, k) => lerp(value, to[k], t)) : from;
      let place = seat;
      if (way.depth < 3.4) {
        const { x, y, w, h, z, roll } = coils[i];
        place = blend(place, box(x * fx, y * fy, w * fx, h * fy, z, roll), way.loose);
      }
      if (way.depth > 2.9 && way.depth < 5.8) {
        const radius = rings[i >> 4], angle = spin + at * stepAngle;
        const [x, y, near] = plate.at(Math.cos(angle) * radius, Math.sin(angle) * radius);
        const turned = (Math.PI / 2 - angle) % Math.PI, size = plate.size * near;
        place = blend(place, box(x * fx, y * fy, radius * stepAngle / 2 * size * fx, .072 * size * fy, 1, turned), ease(2.95, 3.35, way.depth));
      }
      if (torn) {
        const s = torn[i];
        place = blend(place, box(s.x, s.y, s.w * s.near, s.h * s.near, s.z, -s.roll), ease(snap, snap + .24, way.depth));
      }
      return place;
    });
  }
  /** @param {number} i */
  function splashAt(i) {
    const angle = spinAt(pose.beat, way) + pose.scratch + i % 16 * stepAngle, radius = rings[i >> 4];
    tap.splice(0, 4, Math.cos(angle) * radius, Math.sin(angle) * radius, 0, 1.1);
  }
  /** The biting edge of a tooth, in mouth units. @param {number} i @returns {[number, number]} */
  const tip = i => [places[i].x, places[i].y - places[i].side * places[i].height * .96];
  settle();
  return { teeth, pose, drips, fit, sink, engrave, advance, pour, render, sparks, boxes, tip, splashAt, resize: record.resize, reach: () => lens.frame[0] };
}
