/* global mouthShaders, metalShaders, makeFoundry, unravel, adrift, ease, lerp */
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
  const { gl, program, texture, target, draw } = metal;
  const solid = Object.fromEntries([
    ["teeth", "enamel", "tooth"], ["flesh", "latex", "flesh"], ["gum", "meat", "gum"], ["blob", "mercury", "blob"], ["spark", "ember", "spark"],
  ].map(([name, fragment, vertex]) => [name, program(mouthShaders[fragment], mouthShaders[vertex])]));
  const throat = program(mouthShaders.throat, metalShaders.screen);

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
  const engrave = () => { engraving = makeFoundry(metal)(16 * 128, 2 * 128, 128, 1, ink => {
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
  }); };
  const skin = gridOf(400, 120), ridge = gridOf(260, 16);
  const plan = texture();
  const line = new Float32Array(128 * 2 * 4), instances = new Float32Array(32 * 24);

  /** @type {Tooth[]} Sixteen above, then sixteen below, both from left to right. */
  const teeth = Array.from({ length: 32 }, () => ({ metal: 0, was: 0, pour: 0, heat: 0, light: 0 }));
  const pose = { part: 0, open: 0, tremble: 0, tongue: 0, lookX: 0, lookY: 0, swing: 0, party: 0, grin: 0 };
  /** @type {{x: number, y: number, born: number, long: number}[]} */
  const drips = [];
  const lens = { frame: [1, 1, 0, 0], far: 6, spread: 1.17, tall: 1, fall: 0, narrow: 0 };
  let way = unravel(0);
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
    frame: lens.frame, narrow: lens.narrow, sheet, sway: pose.lookX * 1.6 * (1 - way.glass), kick: teeth[i].heat ** 2, light: teeth[i].light,
  });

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
  }

  function shape() {
    const { part, open, grin } = pose;
    const wide = Math.sin(lens.spread) + .135 + grin * .03 - (1 - part) * .10;
    const rest = lens.tall;
    return [wide, part * .30 * rest + .012, part * (.25 * rest + open * .98) + .012, .055 + grin * .10 - (1 - part) * .05 - open * .16];
  }

  /**
   * @param {{time: number, pulse: number, waves: WebGLTexture, torch: number[]}} light
   * @param {{page: WebGLTexture, pixels: number[], whole: number}} forged
   */
  function render({ time, pulse, waves, torch }, { page, pixels, whole }) {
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

    places.forEach((p, i) => {
      const tooth = teeth[i], f = floating(i);
      instances.set([p.x, p.y, p.z, p.yaw, p.half, p.height, p.deep, p.side,
        tooth.metal || tooth.was, tooth.pour, tooth.heat, tooth.light, p.point, i * 1.37 + .5, Math.sin(i * 12.9) * .025, i,
        f.x, f.y, f.w, f.h, f.yaw, f.roll, f.z, 0], i * 24);
    });
    solid.teeth({
      ...common, sink: 0, party: pose.party, engraving: engraving.texture, page, pixels, sheet: [sheet.x, sheet.y, sheet.w, sheet.h],
      drift: [way.loose, way.split, way.glass, way.latch], loss: [way.scramble, 1 - whole, 0],
    });
    gl.bindVertexArray(row);
    gl.bindBuffer(gl.ARRAY_BUFFER, seats);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, instances);
    gl.drawElementsInstanced(gl.TRIANGLES, ball.faces.length, gl.UNSIGNED_SHORT, 0, 32);

    if (!veil) return;
    while (drips.length && time - drips[0].born > 4) drips.shift();
    for (const { x, y, born, long } of drips) {
      const age = time - born, fall = Math.max(0, age - 1.5);
      blob(2, [x, y - fall * fall * 2.6, .10 - x * x * .5, 0], [.017, 0, 0, 0], [.95, .015, .035], 1, [Math.min(1, age / 1.5) ** 2 * long + .01, Math.min(1, fall * 3), 0, 0]);
    }

    solid.flesh({ ...common, waves, grid: skin.size, lipSize: [.17, .22, pose.tremble, .3 + pose.open], glow });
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
    return faces.map(({ across, top, tall }, i) => {
      const at = i % 16, before = at ? faces[i - 1].across : 2 * across - faces[i + 1].across;
      const after = at < 15 ? faces[i + 1].across : 2 * across - faces[i - 1].across;
      const seat = [(before + across) / 2, top, (after - before) / 2, tall, 0, 0];
      if (!way.loose) return seat;
      const { x, y, w, h, z, roll } = floating(i);
      return [(x + 1 - w) / 2, (1 - y - h) / 2, w, h, z, roll].map((to, k) => lerp(seat[k], to, way.loose));
    });
  }
  /** The biting edge of a tooth, in mouth units. @param {number} i @returns {[number, number]} */
  const tip = i => [places[i].x, places[i].y - places[i].side * places[i].height * .96];
  settle();
  return { teeth, pose, drips, fit, sink, engrave, advance, render, sparks, boxes, tip, reach: () => lens.frame[0] };
}
