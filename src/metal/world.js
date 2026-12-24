/* global sharpness, pause, openMetal, metalShaders, mouthShaders, makeMouth, shardMesh, shardStride, lerp */
/**
 * Everything drawn in liquid metal: the mouth, the pool under its skin and the flying glass.
 * @param {HTMLCanvasElement} canvas
 */
function makeWorld(canvas) {
  const metal = openMetal(canvas);
  if (!metal) return null;
  const { gl, link, taste, idle, program, texture, target, stage, into, draw, drop } = metal;
  const glass = program(metalShaders.glass, metalShaders.shard);
  const gap = program(metalShaders.gap, metalShaders.shard);
  const ripple = program(metalShaders.ripple), blur = program(metalShaders.blur);
  const lift = program(mouthShaders.lift), print = program(mouthShaders.print);
  const mouth = makeMouth(metal);
  const { pose, teeth } = mouth;

  const photo = texture(true, true);
  let paper = [1, 1], sheet = [0, 0, 1, 1];
  const pane = gl.createVertexArray();
  const corners = gl.createBuffer();
  gl.bindVertexArray(pane);
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  let offset = 0;
  [3, 3, 4, 3, 3, 2].forEach((size, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, shardStride * 4, offset);
    offset += size * 4;
  });
  let vertices = 0;

  let width = 1, height = 1;
  /** @type {ReturnType<typeof stage> | undefined} */
  let scene;
  /** @type {Record<string, ReturnType<typeof target>>} */
  let pools = {};
  const pointer = { x: -1e4, y: -1e4, px: -1e4, py: -1e4 };
  const state = { clock: 0, strain: 0, full: false, time: 0, pulse: 0, jolt: 0, depth: 0, focus: 0 };
  /** @type {{x: number, y: number, seed: number, age: number}[]} */
  let blows = [];
  /** @type {number[]} */
  let drip = [0, 0, 0, 0];
  let owed = 0;
  /** The mouth can be drawn. Until then the cracks open on the dark. */
  let lit = false;
  // Pixels drawn per frame. Slow machines give some up.
  let budget = 3.2e6, slow = 0;

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const density = Math.min(2, window.devicePixelRatio);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    mouth.fit(width, height);
    drop(...Object.values(pools));
    scene?.drop();
    const share = Math.min(1, Math.sqrt(budget / (canvas.width * canvas.height)));
    const w = Math.round(canvas.width * share), h = Math.round(canvas.height * share);
    const grid = Math.round(180 * Math.min(2.2, width / height));
    scene = stage(w, h);
    mouth.resize(w, h);
    pools = { ripple: target(grid, 180), last: target(grid, 180), haze: target(w >> 2, h >> 2), swap: target(w >> 2, h >> 2) };
  }

  function sink() {
    const [w, h] = paper, { depth, focus } = state;
    const scale = lerp(Math.min(width * .92 / w, (height - 132) / h), Math.max(width / w, height / h), focus);
    sheet = [0, lerp(20 / height, 0, focus), w * scale / width, h * scale / height];
    mouth.sink(depth, { x: sheet[0], y: sheet[1], w: sheet[2], h: sheet[3], across: w > h ? 8 : 4 });
  }

  /** @param {number} dt */
  function advance(dt) {
    state.time += dt;
    state.jolt *= Math.exp(-dt * 9);
    owed = Math.min(owed + dt * 60, 3);
    const inside = pointer.px > -1e3;
    let force = inside ? Math.min(.3, Math.hypot(pointer.x - pointer.px, pointer.y - pointer.py) / 260) : 0;
    for (; lit && owed >= 1; owed--) {
      into(pools.last);
      ripple({
        last: pools.ripple.texture, cell: [1 / pools.ripple.width, 1 / pools.ripple.height], aspect: width / height,
        stroke: [pointer.x / width, 1 - pointer.y / height, .035, force], drop: drip,
      });
      draw();
      [pools.ripple, pools.last] = [pools.last, pools.ripple];
      force = 0;
      drip = [0, 0, 0, 0];
    }
    pointer.px = pointer.x;
    pointer.py = pointer.y;
    for (const blow of blows) blow.age += dt;
    blows = blows.filter(blow => blow.age < .75);
    mouth.advance(dt);

    slow = slow * .97 + (lit && dt > .021 ? .03 : 0);
    if (slow > .6 && budget > 7e5) {
      budget *= .7;
      slow = 0;
      resize();
    }
  }

  function breathe() {
    if (!scene) return;
    const { time, pulse } = state;
    const torch = inside() ? [pointer.x / width * 2 - 1, 1 - pointer.y / height * 2] : [-.4, .5];
    mouth.pour(time, pools.ripple.texture);
    into(scene);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    mouth.render({ time, pulse, torch }, { page: photo, pixels: [scene.width, scene.height], whole: state.focus });
    gl.disable(gl.DEPTH_TEST);
    mouth.sparks(blows, [width, height]);
    scene.resolve();

    into(pools.haze);
    lift({ source: scene.flat.texture });
    draw();
    for (let i = 0; i < 4; i++) {
      for (const hop of [[(1 + i * 1.7) / pools.haze.width, 0], [0, (1 + i * 1.7) / pools.haze.height]]) {
        into(pools.swap);
        blur({ source: pools.haze.texture, hop });
        draw();
        [pools.haze, pools.swap] = [pools.swap, pools.haze];
      }
    }
  }
  function paint() {
    if (!scene) return;
    const { time, pulse } = state;
    const view = [width, height], pixels = [canvas.width, canvas.height];
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    if (lit) breathe();
    into(null);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const world = scene.flat.texture;
    if (state.full) {
      print({ scene: world, haze: pools.haze.texture, time, jolt: state.jolt, whole: state.focus });
      draw();
    }
    if (!vertices) return;
    gl.bindVertexArray(pane);
    if (!state.full) {
      gap({ view, pixels, world, clock: 0, strain: 0 });
      gl.drawArrays(gl.TRIANGLES, 0, vertices);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    glass({ view, paper, pixels, photo, world, clock: state.clock, strain: state.strain, pulse });
    gl.drawArrays(gl.TRIANGLES, 0, vertices);
  }
  const inside = () => pointer.x > -1e3;

  /** One pixel of a scene, which is enough to have its shaders built. @returns {boolean} Whether it was drawn to the end. */
  function dab() {
    gl.scissor(0, 0, 1, 1);
    gl.enable(gl.SCISSOR_TEST);
    owed = 1;
    const done = taste(() => {
      advance(0);
      paint();
    });
    gl.disable(gl.SCISSOR_TEST);
    return done;
  }
  async function sharpen() {
    await link([glass, gap]);
    const pane = () => mesh([{ points: [[0, 0], [1, 0], [1, 1], [0, 1]], loose: true, start: 1 }], [0, 0]);
    for (pane(); !dab(); pane()) await idle();
    mesh([], [0, 0]);
    await idle();
  }
  /** @param {() => Promise<void>} rest */
  async function rehearse(rest) {
    await link(undefined, rest);
    const scenes = [0, 0, 1.6, 2.7, 3.5, 4.6, 5.4, 6, 6.8];
    for (let i = 0; i < scenes.length;) {
      await rest();
      const { depth, full } = state, shown = vertices;
      Object.assign(state, { depth: scenes[i], full: i > 0 });
      blows = [{ x: 0, y: 0, seed: 0, age: 0 }];
      vertices = 0;
      lit = true;
      sink();
      if (dab()) i++;
      lit = false;
      vertices = shown;
      blows = [];
      Object.assign(state, { depth, full });
      sink();
      await idle();
    }
    lit = true;
  }

  /** @param {Parameters<typeof shardMesh>[0]} shards @param {[number, number]} hit */
  function mesh(shards, hit) {
    const points = shardMesh(shards, hit, 9);
    vertices = points.length / shardStride;
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.DYNAMIC_DRAW);
  }

  resize();
  return {
    state, pointer, pose, teeth, resize, sink, advance, paint, sharpen, rehearse, fit: mesh, engrave: mouth.engrave, splashAt: mouth.splashAt,
    boxes: () => mouth.boxes().map(([x, y, w, h, near, roll]) => [x * width, y * height, w * width, h * height, near, roll]),
    /** Pixels to one mouth unit. */
    unit: () => mouth.reach() * width / 2,
    /** Metal running off a tooth. @param {number} i */
    drool(i) {
      const [x, y] = mouth.tip(i);
      mouth.drips.push({ x, y, born: state.time, long: .12 + Math.random() * .16 });
      if (mouth.drips.length > 7) mouth.drips.shift();
    },
    drip(x, y, force) { drip = [x / width, 1 - y / height, .09, force]; },
    spark(x, y) { blows.push({ x, y, seed: Math.random() * 90, age: 0 }); },
    lie() {
      const scale = sheet[2] * width / paper[0];
      return [(width - paper[0] * scale) / 2, (height * (1 - sheet[1]) - paper[1] * scale) / 2, scale];
    },
    /** @param {HTMLCanvasElement} picture */
    glaze(picture) {
      gl.bindTexture(gl.TEXTURE_2D, photo);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      gl.generateMipmap(gl.TEXTURE_2D);
      paper = [picture.width, picture.height].map(size => size / sharpness());
    },
  };
}
