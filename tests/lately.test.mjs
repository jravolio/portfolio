import { test } from "node:test";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { render } from "../scripts/render.mjs";
import { SITE } from "../src/data/resume.ts";
import { parseProfile, publicPosts, timelinePosts, spotifyReader, cached } from "../scripts/lately.mjs";

test("the offline edition includes three real post links and never claims live playback", () => {
  const section = render().split('<section id="lately"')[1]?.split("</section>")[0];
  assert.ok(section);
  assert.equal(section.match(/href="https:\/\/x.com\/jravolio_dev\/status\/\d+"/g)?.length, 3);
  assert.equal(section.match(/class="post-card"/g)?.length, 3);
  assert.match(section, /Spotify is offline/);
  assert.doesNotMatch(section, /refresh_token|Bearer |CLIENT_ID/);
});

test("the player embeds separate walk and seated loops with distinct still poses", () => {
  const radio = render().split('id="radio">')[1].split('<div class="dispatch"')[0];
  const images = [...radio.matchAll(/src="data:image\/png;base64,([^"]+)"/g)]
    .map(match => Buffer.from(match[1], "base64"));
  assert.deepEqual(images.map(image => [image.readUInt32BE(16), image.readUInt32BE(20)]),
    [[16 * 104, 104], [32 * 104, 104]]);
});

test("the public feed keeps the post's own preview and ignores quoted attachments", () => {
  const url = "https://x.com/" + SITE.xHandle + "/status/";
  const image = "https://pbs.twimg.com/amplify_video_thumb/123/img/post?format=jpg&name=medium";
  const posts = parseProfile([
    "[Dec 15](" + url + "2132729132467306895)\n\n  Play this\n\n  ![Video thumbnail](" + image + ")\n\n  01:15",
    "[Dec 13](" + url + "2132162284529086490)\n\n  Updates\n\n  ![@another](https://pbs.twimg.com/profile_images/user.jpg)\n\n  ![Image](" + image + ")",
  ].join("\n"));
  assert.equal(posts[0].media.url, image.replace("medium", "small"));
  assert.equal(posts[0].media.duration, "1:15");
  assert.equal(posts[1].media, undefined);
});

test("timeline attachments join by media key and only use X's image CDN", () => {
  const rows = [
    { id:"2132729132467306895", text:"demo https://t.co/abc", attachments:{media_keys:["v"]} },
    { id:"2132162350190837956", text:"pic", attachments:{media_keys:["p"]} },
    { id:"2132162284529086490", text:"post", attachments:{media_keys:["bad"]} },
  ];
  const posts = timelinePosts({data:rows, includes:{media:[
    {media_key:"p", type:"photo", url:"https://pbs.twimg.com/media/test.jpg", alt_text:"Desk"},
    {media_key:"bad", type:"photo", url:"https://pbs.twimg.com.invalid/media/other.jpg"},
    {media_key:"v", type:"video", preview_image_url:"https://pbs.twimg.com/ext_tw_video_thumb/test.jpg", duration_ms:75000},
  ]}});
  assert.equal(posts[0].media.duration, "1:15");
  assert.equal(posts[0].text, "demo");
  assert.equal(posts[1].media.alt, "Desk");
  assert.equal(posts[2].media, undefined);
});

test("profile extracts ignore quotes, pinned ordering, duplicate IDs and links to other authors", () => {
  const url = "https://x.com/" + SITE.xHandle + "/status/";
  const post = (id, body) => "[Dec 15](" + url + id + ")\n\n  " + body + "\n\n  42";
  const old = post("2132162284529086490", "older");
  const latest = post("2132729132467306895", "see [this](https://t.co/abc) & that");
  const entries = parseProfile([old, latest, latest, old.replace(SITE.xHandle,"another")].join("\n"));
  assert.deepEqual(entries.map(row => row.text), ["see this & that", "older"]);
  assert.equal(entries[0].date, "2026-12-15");
  assert.deepEqual(parseProfile("please log in"), []);
});

test("post output is bounded and keeps only valid post IDs with text", () => {
  const posts = publicPosts([{ id: "javascript:alert(1)", text: "bad" },
    { id: "2132162284529086490", text: "one ".repeat(80) }, {id:"2132162350190837956",text:"   "}]);
  assert.equal(posts.length, 1);
  assert.ok(posts[0].text.length <= 280 && posts[0].text.endsWith("…"));
});

test("a public listener gets just the live song and artist, never credentials or device data", async () => {
  let tokens = 0;
  let playing = true;
  const read = spotifyReader("client", "private", async (url, opts) => {
    if (url.startsWith("https://accounts.spotify.com/")) {
      tokens++;
      assert.equal(opts.body.get("refresh_token"), "private");
      return Response.json({ access_token:"access", expires_in:3600 });
    }
    assert.equal(opts.headers.Authorization, "Bearer access");
    assert.ok(url.endsWith("/me/player/currently-playing"));
    return Response.json({is_playing: playing, currently_playing_type: "track", device:{id:"secret"},
      item:{id:"0123456789abcdefghijkL", name:"A & B", artists:[{name:"A"},{name:"B"}]}});
  });
  assert.deepEqual(await read(), {id:"0123456789abcdefghijkL", title:"A & B", artist:"A, B"});
  playing=false;
  assert.equal(await read(), null);
  assert.equal(tokens,1);
});

test("no active player and non-track playback do not leave a song on air", async () => {
  for (const result of [new Response(null,{status:204}),Response.json({is_playing:true,currently_playing_type:"ad"})]) {
    const read=spotifyReader("client","private", async url => url.includes("/api/token")
      ? Response.json({access_token:"token",expires_in:3600}) : result);
    assert.equal(await read(),null);
  }
});

test("visitors share one request to each provider, even during a failure", async () => {
  let count=0;
  const load=cached(async () => { count++; throw Error("offline"); }, 10000);
  assert.deepEqual(await Promise.all([load(),load(),load()]), [undefined,undefined,undefined]);
  assert.equal(count,1);
});

test("an incomplete X response cannot overwrite the three saved cards", t => {
  const dir = mkdtempSync(join(tmpdir(), "portfolio-posts-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, "scripts"));
  mkdirSync(join(dir, "src/data"), { recursive: true });
  const snapshot = join(dir, "src/data/posts.json");
  writeFileSync(snapshot, "previous");
  copyFileSync(new URL("../scripts/posts.mjs", import.meta.url), join(dir, "scripts/posts.mjs"));
  for (const count of [0, 1, 2, 3]) {
    const rows = Array.from({ length: count }, (_, id) => ({ id, text: "post" }));
    writeFileSync(join(dir, "scripts/lately.mjs"), `export const readPosts = async () => ${JSON.stringify(rows)};`);
    const run = spawnSync(process.execPath, ["scripts/posts.mjs"], { cwd: dir, timeout: 5000 });
    const saved = readFileSync(snapshot, "utf8");
    if (count < 3) {
      assert.equal(saved, "previous");
      assert.equal(run.status, 1);
    } else {
      assert.equal(run.status, 0);
      assert.deepEqual(JSON.parse(saved), rows);
    }
  }
});
