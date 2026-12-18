import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script, runInNewContext } from "node:vm";
import { CARDS, SITE, formatPeriod } from "../src/data/resume.ts";
import { render } from "../scripts/render.mjs";

const starSource = readFileSync(new URL("../src/art/stars.js", import.meta.url), "utf8");
const { makeStars, makeTrail } = runInNewContext(starSource + "\n({makeStars, makeTrail})");

test("the pointer leaves sparks even where the starfield has a clearing", () => {
  const drawStars = makeStars(800, 600, [{x: 100, y: 200, w: 400, h: 200}]);
  const trail = makeTrail();
  const point = clientX => ({ clientX, clientY: 300 });
  assert.equal(trail(point(180)), undefined);
  assert.equal(trail(point(184)), undefined);
  const spark = trail(point(220));
  assert.ok(Math.abs(spark.x - 180) <= 6 && spark.y === 300);
  trail(null);
  assert.equal(trail(point(350)), undefined);
  let stars = 0;
  drawStars({
    save() {}, restore() {},
    fillRect(x, y) {
      stars++;
      assert.ok(x < 100 || x > 500 || y < 200 || y > 400);
    }
  }, 1);
  assert.ok(stars);
});

test("the trail mixes sparks and embers while the metal cools", () => {
  function embers(heat) {
    const trail = makeTrail();
    let count = 0;
    for (let x = 50; x < 760; x += 32) {
      const spark = trail({clientX: x, clientY: 180}, heat);
      if (["#ffe681", "#ff7434"].includes(spark?.color)) count++;
    }
    return count;
  }
  assert.equal(embers(0), 0);
  const partial = embers(.5);
  assert.ok(partial > 0 && partial < embers(1));
});

test("the complete introduction and destinations are readable before animation starts", () => {
  const html = render().split("<body>")[1].split("<script")[0];
  assert.ok(html.includes(`id="chat-message">Hey, I’m ${SITE.displayName.split(" ")[0]}!</span>`));
  assert.match(html, /<button [^>]+aria-label="Next message and photo"/);
  const portraits = [...html.matchAll(/<img class="portrait" src="data:image\/webp;base64,([^"]+)"/g)];
  assert.equal(new Set(portraits.map(match => match[1])).size, 4);
  for (const [, bytes] of portraits) {
    assert.ok(!Buffer.from(bytes, "base64").includes("EXIF"));
  }
  for (const value of [SITE.displayName, SITE.title, SITE.city, SITE.intro, SITE.workProduct, SITE.tabletop, SITE.projectName]) {
    assert.ok(html.includes(value));
  }
  const urls = content => [...content.matchAll(/href="([^"]+)"/g)].map(match => match[1]);
  const [welcome, rest] = html.split('<section id="experience"');
  assert.ok(rest);
  assert.deepEqual(urls(welcome), [SITE.scoutUrl, SITE.companyUrl, SITE.product, SITE.github, SITE.linkedin, "mailto:" + SITE.email]);
  assert.equal(html.match(/<canvas/g)?.length, 1);
  assert.match(html, /<canvas aria-hidden="true"/);
  assert.doesNotMatch(welcome, /data-cursor=|<hr\b/);
  const footer = rest.split("<footer>")[1];
  assert.deepEqual([...footer.matchAll(/data-cursor="(\w+)"/g)].map(m => m[1]), ["terminal", "d20", "rio"]);
  for (const hash of urls(footer)) assert.ok(html.includes('id="' + hash.slice(1) + '"'));
});

test("experience covers every LinkedIn role and groups the two V.tal positions", () => {
  const section = render().split('<section id="experience"')[1].split("</section>")[0];
  const roles = CARDS.flatMap(card => card.roles);
  assert.equal(roles.length, 6);
  assert.equal(section.match(/<article /g).length, 5);
  assert.equal(section.match(/class="strip"/g)?.length, 5);
  const sock = readFileSync(new URL("../src/assets/atlas/sock.png", import.meta.url));
  assert.ok(section.split("</article>")[0].includes(sock.toString("base64")));
  assert.equal(section.match(/<details>/g).length, 5);
  assert.doesNotMatch(section, /The Swarm|The Courier|The Watchman/);
  for (const role of roles) {
    assert.ok(section.includes(role.org));
    assert.ok(section.includes(role.title.replaceAll("&", "&amp;")));
    assert.ok(section.includes(formatPeriod(role.start, role.end)));
  }
  assert.ok(section.includes("26 paying customers"));
  assert.ok(section.includes("165 merge requests"));
  assert.ok(section.includes("80%"));
  assert.ok(section.includes("multi-agent workflow"));
});

test("the standalone page contains the local fonts and portrait, both Pen sprites and no network scripts", () => {
  const html = render();
  new Script(html.split('<script type="module">')[1].split("</script>")[0]);
  assert.equal(html.match(/data:image\/webp;base64,/g)?.length, 9);
  assert.match(html, /<h1>[\s\S]*alt="Julio Avolio"/);
  assert.doesNotMatch(html, /(?:Pause|Play|Stop) animation/i);
  assert.doesNotMatch(html.match(/<header>[\s\S]*?<\/header>/)[0], /<button/);
  assert.equal(html.match(/class="strip"/g)?.length, 13);
  assert.match(html, /data:font\/woff2;base64,/);
  assert.match(html, /data:font\/ttf;base64,/);
  for (const note of [SITE.scoutNote, SITE.companyNote, SITE.projectNote]) assert.ok(html.includes(note));
  assert.doesNotMatch(html, /fax-status|fax-title|project-fax/);
  assert.doesNotMatch(html, /url\("[^"]+\.svg"\)/);
  assert.doesNotMatch(html, /<script[^>]+src=|design\/art\/|\.webp/);
  const meta = JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
  assert.equal(meta.name, SITE.name);
  assert.deepEqual(meta.sameAs, [SITE.github, SITE.linkedin]);
});
