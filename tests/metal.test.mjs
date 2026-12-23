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

test("the metal side waits hidden with a control for every tooth", () => {
  const side = render().split('<section id="chrome"')[1].split("</section>")[0];
  assert.match(side, /^[^>]* hidden>/);
  assert.equal(side.split('<div class="jaw"')[0].match(/<button /g).length, 32);
  assert.match(side, /role="slider" tabindex="0" aria-label="Jaw"/);
  assert.match(side, /class="repair">Put the site back together</);
});
