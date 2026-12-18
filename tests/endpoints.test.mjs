import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";

for (const name of ["posts", "now-playing"]) {
  test(name + " runs without provider credentials and rejects writes", async t => {
    delete process.env.SPOTIFY_CLIENT_ID;
    delete process.env.SPOTIFY_REFRESH_TOKEN;
    delete process.env.X_BEARER_TOKEN;
    process.env.VERCEL = "1";
    const { default: handler } = await import("../api/" + name + ".js");
    const server = createServer(handler);
    t.after(() => server.close());
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const url = "http://127.0.0.1:" + server.address().port + "/api/" + name;
    const response = await fetch(url);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("content-type"), "application/json");
    assert.deepEqual(await response.json(), name === "posts" ? { posts: [] } : { offline: true });
    const head = await fetch(url, { method: "HEAD" });
    assert.equal(head.status, 200);
    assert.equal(await head.text(), "");
    const denied = await fetch(url, { method: "POST" });
    assert.equal(denied.status, 405);
    assert.equal(denied.headers.get("allow"), "GET, HEAD");
  });
}
