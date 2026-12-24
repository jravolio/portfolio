import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { render } from "../scripts/render.mjs";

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

test("every pattern and engraving fills one mouth", () => {
  const { grills, metals } = runInNewContext(source("grill") + "\n({grills, metals})");
  for (const grill of grills) assert.match(grill, /^[.1-4]{32}$/);
  assert.equal(new Set(grills).size, grills.length);
  assert.equal(metals.length, 5);
  const { engravings } = runInNewContext(source("mouth") + "\n({engravings})");
  assert.deepEqual([...engravings].map(line => line.length), [16, 16]);
});

test("the loose teeth only make a whole page at the very bottom", () => {
  const { floors, unravel, adrift } = runInNewContext(source("drift") + "\n({floors, unravel, adrift})");
  const top = unravel(0), bottom = unravel(floors);
  assert.deepEqual([top.loose, top.veil, top.scramble], [0, 1, 0]);
  assert.deepEqual([bottom.glass, bottom.scramble, bottom.latch], [1, 0, 1]);
  assert.ok(unravel(floors - .02).scramble > .1, "the page is readable before the bottom");
  for (const across of [8, 4]) {
    const sheet = { x: .1, y: -.05, w: .8, h: .6, across };
    const room = { frame: [.9, 1.4], narrow: .5, sway: .2, kick: 0, light: 1, sheet };
    const tiles = Array.from({ length: 32 }, (_, i) => adrift(i, bottom, room));
    for (const [at, half, centre, span, count] of [["x", "w", .1, .8, across], ["y", "h", -.05, .6, 32 / across]]) {
      const starts = [...new Set(tiles.map(tile => (tile[at] - tile[half]).toFixed(6)))].map(Number).sort((a, b) => a - b);
      assert.equal(starts.length, count);
      starts.forEach((start, i) => assert.ok(Math.abs(start - (centre - span + 2 * span / count * i)) < 1e-5, `a gap at ${at} ${i}`));
      assert.ok(tiles.every(tile => Math.abs(tile[half] - span / count) < 1e-9 && !tile.roll && !tile.yaw));
    }
  }
});

test("the song plays in order only where the page is whole", () => {
  const { floors, unravel, pieceAt } = runInNewContext(source("drift") + "\n({floors, unravel, pieceAt})");
  const beats = [...Array(32).keys()];
  const heard = depth => beats.map(beat => pieceAt(beat, unravel(depth).wrong));
  assert.deepEqual(heard(floors), beats);
  for (const depth of [0, 1, 2, 3]) {
    const pieces = heard(depth);
    assert.deepEqual([...pieces].sort((a, b) => a - b), beats);
    assert.ok(pieces.every((piece, beat) => piece !== beat && piece % 4 === beat % 4), "a chopped beat keeps its place in the bar");
  }
  const right = heard(floors - .1).filter((piece, beat) => piece === beat).length;
  assert.ok(right > 4 && right < 28, `${right} beats are back in place`);
});

test("the metal side waits hidden with a control for every tooth", () => {
  const side = render().split('<section id="chrome"')[1].split("</section>")[0];
  assert.match(side, /^[^>]* hidden>/);
  assert.equal(side.split('<div class="jaw"')[0].match(/<button /g).length, 32);
  assert.match(side, /role="slider" tabindex="0" aria-label="Jaw"/);
  assert.match(side, /class="repair">Put the site back together</);
});
