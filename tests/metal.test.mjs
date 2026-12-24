import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext, Script } from "node:vm";
import { render, sides } from "../scripts/render.mjs";

const source = name => readFileSync(new URL(`../src/metal/${name}.js`, import.meta.url), "utf8");

test("three blows break the whole pane into convex pieces without losing any glass", () => {
  const { breakGlass, shardArea } = runInNewContext(source("fracture") + "\n({breakGlass, shardArea})");
  let seed = 7;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const pane = [[0, 0], [1440, 0], [1440, 900], [0, 900]];
  let shards = [{ points: pane, loose: false, start: 1e6 }];
  let count = 1;
  for (const [hit, reach, spokes, rings] of [[[700, 420], 240, 9, 3], [[300, 700], 400, 11, 4], [[1100, 200], 1700, 15, 7]]) {
    shards = breakGlass(shards, hit, { reach, spokes, rings, random });
    assert.ok(shards.length > count);
    count = shards.length;
    const total = shards.reduce((sum, { points }) => sum + shardArea(points), 0);
    assert.ok(Math.abs(total - 1440 * 900) < 200, `${total} square pixels of glass`);
    for (const { points } of shards) {
      const turns = points.map(([ax, ay], i) => {
        const [bx, by] = points[(i + 1) % points.length], [cx, cy] = points[(i + 2) % points.length];
        return (bx - ax) * (cy - by) - (by - ay) * (cx - bx);
      });
      assert.ok(turns.every(turn => turn > -1e-6) || turns.every(turn => turn < 1e-6), "a piece caved in");
      assert.ok(points.every(([x, y]) => x > -.01 && x < 1440.01 && y > -.01 && y < 900.01));
    }
  }
});

test("the picture of the page keeps the window's sizes and queries", () => {
  const { pinStyles } = runInNewContext(source("snapshot") + "\n({pinStyles})");
  const pin = css => pinStyles(css, length => parseFloat(length) * ({ vw: 4, vh: 9, lvh: 10 })[length.replace(/^[\d.]+/, "")] + "px", query => query.includes("width <= 800px"));
  assert.equal(pin("a{width:calc(100vw - 20px);margin:0 -5vw 2.5vw}"), "a{width:calc(400px - 20px);margin:0 -20px 10px}");
  assert.equal(pin("a{height:min(50vh,.5lvh)}"), "a{height:min(450px,5px)}");
  assert.equal(pin("@media (width <= 800px) {a{top:0}}@media (hover: hover){a{top:1px}}"), "@media all{a{top:0}}@media not all{a{top:1px}}");
  const font = `@font-face{src:url("data:font/woff2;base64,d09GMg/5vw+7vh/8vwAB=")}`;
  assert.equal(pin(font), font);
});

test("every pattern and engraving fills one mouth", () => {
  const { grills, metals } = runInNewContext(source("grill") + "\n({grills, metals})");
  for (const grill of grills) assert.match(grill, /^[.1-4]{32}$/);
  assert.equal(new Set(grills).size, grills.length);
  assert.equal(metals.length, 5);
  const { engravings } = runInNewContext(source("mouth") + "\n({engravings})");
  assert.deepEqual([...engravings].map(line => line.length), [16, 16]);
});

const story = runInNewContext(source("drift") + source("vinyl") + `
({floors, joined, plunge, landing, lock, snap, unravel, adrift, pieceAt, cueAt, deck, keeperAt, pourOut, shardSeeds, shardAt, spinAt})`);
const { floors, joined, plunge, landing, lock, snap, unravel, adrift, pieceAt, cueAt, deck, keeperAt, pourOut, shardSeeds, shardAt, spinAt } = story;
const sizes = [[1.307, .817, 8], [.668, 1.446, 4]];
const steps = (from, to) => Array.from({ length: Math.round((to - from) / .004) + 1 }, (_, i) => from + i * .004);

test("the pieces only make a whole page where they line up, and then it only grows", () => {
  const top = unravel(0), bottom = unravel(joined);
  assert.deepEqual([top.loose, top.veil, top.scramble], [0, 1, 0]);
  assert.deepEqual([bottom.glass, bottom.square, bottom.scramble, bottom.latch, bottom.home], [1, 1, 0, 1, 0]);
  assert.ok(unravel(joined - .02).scramble > .1, "the page is readable too early");
  for (const depth of steps(joined, floors)) {
    const { home, ...way } = unravel(depth);
    assert.deepEqual({ ...way, depth: joined, home: 0 }, { ...bottom });
    assert.ok(home >= unravel(depth - .004).home);
  }
  assert.equal(unravel(floors - .05).home, 1);
  for (const across of [8, 4]) {
    const sheet = { x: .1, y: -.05, w: .8, h: .6, across };
    const room = { frame: [.9, 1.4], plate: deck(bottom, 1.1, .7), spin: 2, kick: 0, light: 1, sheet };
    const tiles = shardSeeds(across).map((seed, i) => shardAt(i, bottom, { ...room, seed }));
    for (const [at, half, centre, span, count] of [["x", "w", .1, .8, across], ["y", "h", -.05, .6, 32 / across]]) {
      const starts = [...new Set(tiles.map(tile => (tile[at] - tile[half]).toFixed(6)))].map(Number).sort((a, b) => a - b);
      assert.equal(starts.length, count);
      starts.forEach((start, i) => assert.ok(Math.abs(start - (centre - span + 2 * span / count * i)) < 1e-5, `a gap at ${at} ${i}`));
      assert.ok(tiles.every(tile => Math.abs(tile[half] - span / count) < 1e-9 && tile.near === 1));
      assert.ok(tiles.every(tile => Math.abs(tile.roll) + Math.abs(tile.yaw) + Math.abs(tile.pitch) < 1e-9));
    }
  }
});

test("the record breaks exactly where it lies", () => {
  const way = unravel(lock);
  for (const [wide, tall, across] of sizes) {
    const plate = deck(way, wide, tall), spin = spinAt(6, way), seeds = shardSeeds(across);
    assert.equal(plate.tilt, 0);
    assert.ok(plate.size < Math.min(wide, tall), "the record hangs over the window");
    seeds.forEach((seed, i) => {
      assert.ok(Math.hypot(...seed) < .98, `piece ${i} is off the record`);
      assert.ok(seeds.every((other, k) => k === i || Math.hypot(other[0] - seed[0], other[1] - seed[1]) > .08), `piece ${i} is a sliver`);
      const piece = shardAt(i, way, { frame: [1 / wide, 1 / tall], plate, seed, spin, kick: 0, light: 0, sheet: { x: 0, y: 0, w: 1, h: 1, across } });
      const turned = Math.atan2(seed[1], seed[0]) + spin, far = Math.hypot(...seed) * plate.size;
      assert.ok(Math.hypot(piece.x * wide - Math.cos(turned) * far, piece.y * tall - plate.y - Math.sin(turned) * far) < 1e-9);
    });
  }
});

test("nothing on screen jumps on the way down", () => {
  for (const [wide, tall, across] of sizes) {
    const frame = [1 / wide, 1 / tall], sheet = { x: 0, y: 0, w: .9, h: .8, across }, seeds = shardSeeds(across);
    const calm = { frame, narrow: across === 4 ? 1 : 0, sway: 0, kick: 0, light: 0 };
    /** @type {Record<string, {x: number, y: number, size: number}>} */
    let before = {};
    for (const depth of steps(.9, floors)) {
      const way = unravel(depth), plate = deck(way, wide, tall), now = {};
      const coils = Array.from({ length: 32 }, (_, i) => {
        const { x, y, w, h, yaw, roll, z, run } = adrift(i, way, calm);
        return { x: x * wide, y: y * tall, w: w * wide, h: h * tall, yaw, roll, z, run };
      });
      if (depth < 2.9) coils.forEach((tooth, i) => { now[`tooth ${i}`] = { ...tooth, size: tooth.w }; });
      const keeper = keeperAt(way, plate, wide, tall, coils[24], -1);
      now.keeper = { ...keeper, size: keeper.w };
      if (depth > snap) seeds.forEach((seed, i) => {
        const { x, y } = shardAt(i, way, { frame, plate, seed, spin: 0, kick: 0, light: 0, sheet });
        now[`piece ${i}`] = { x: x * wide, y: y * tall, size: 1 };
      });
      for (const [name, { x, y, size }] of Object.entries(now)) {
        assert.ok([x, y, size].every(Number.isFinite), `${name} is nowhere at ${depth}`);
        const old = before[name];
        if (!old || Math.min(size, old.size) < .02 || Math.min(Math.abs(y), Math.abs(old.y)) > tall * 1.1) continue;
        const jump = Math.hypot(x - old.x, y - old.y);
        assert.ok(jump < .09, `${name} jumps ${jump.toFixed(2)} at ${depth.toFixed(3)}`);
      }
      const balls = pourOut(way, plate, { wide, tall, time: 1.3, lean: .5, teeth: coils, keeper, side: -1 });
      assert.ok(balls.length <= 192 && balls.flat().every(Number.isFinite) && balls.every(ball => ball[2] >= 0 && ball[3] > 0), `bad liquid at ${depth}`);
      before = now;
    }
  }
});

test("the gold tooth falls in, comes back and lands on the record", () => {
  for (const [wide, tall] of sizes) {
    const at = depth => {
      const way = unravel(depth), plate = deck(way, wide, tall);
      return { plate, tooth: keeperAt(way, plate, wide, tall, { x: 0, y: 0, w: .1, h: .2, yaw: 0, roll: 0, z: 0 }, 1) };
    };
    const { plate, tooth } = at(plunge - .001);
    assert.ok(Math.abs(tooth.y - plate.y) < .06 && Math.abs(tooth.x) < .06, "it misses the pool");
    assert.ok(at(4.1).tooth.y > at(4.1).plate.y + .5, "it stays under");
    const { plate: record, tooth: needle } = at(landing + .02);
    const tip = [needle.x - Math.sin(needle.roll) * needle.h, needle.y - Math.cos(needle.roll) * needle.h - record.y];
    assert.ok(Math.abs(Math.hypot(...tip) / record.size - .915) < .02, "the needle hangs over the edge");
  }
});

test("the song plays in order on the record, sticks in the crack and only comes back with the page", () => {
  const beats = [...Array(32).keys()];
  const heard = depth => beats.map(beat => pieceAt(beat, unravel(depth).wrong));
  assert.equal(unravel(landing - .1).song, 0);
  assert.equal(unravel(landing + .02).song, 1);
  for (const depth of [5, joined, floors]) assert.deepEqual(heard(depth), beats);
  for (const depth of [snap, 6, 6.3]) {
    const pieces = heard(depth);
    assert.deepEqual([...pieces].sort((a, b) => a - b), beats);
    assert.ok(pieces.every((piece, beat) => piece !== beat && piece % 4 === beat % 4), "a chopped beat keeps its place in the bar");
  }
  const right = heard(joined - .1).filter((piece, beat) => piece === beat).length;
  assert.ok(right > 4 && right < 28, `${right} beats are back in place`);

  const stuck = depth => [...Array(64).keys()].map(index => cueAt(index, unravel(depth)));
  const starts = depth => stuck(depth).filter(({ piece }) => piece !== null).length;
  for (const depth of [5.2, 5.5]) assert.ok(stuck(depth).every(({ column, piece }, index) => column === index % 4 && !piece));
  assert.ok(starts(5.2) < starts(5.4) && starts(5.4) < starts(5.52), "the stutter speeds up");
});

test("the metal side waits hidden with a control for every tooth", () => {
  const side = render().split('<section id="chrome"')[1].split("</section>")[0];
  assert.match(side, /^[^>]* hidden>/);
  assert.equal(side.split('<div class="jaw"')[0].match(/<button /g).length, 32);
  assert.match(side, /role="slider" tabindex="0" aria-label="Jaw"/);
  assert.match(side, /class="repair">Put the site back together</);
});

test("a visitor who leaves the hammer alone downloads none of the metal side", () => {
  const page = render(), parts = sides();
  assert.doesNotMatch(page, /audio\/mpeg|function setupMetal|gl_Position|url\(.*archivo/);
  assert.deepEqual(Object.keys(parts), ["metal.js", "song.js"]);
  for (const part of Object.values(parts)) new Script(part);
  assert.match(parts["song.js"], /^window\.song = "data:audio\/mpeg;base64,/);
});
