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

test("visits adds one per POST, only reads on GET and keeps each environment apart", async t => {
  const store = new Map();
  let status = 200;
  const redis = createServer(async (req, res) => {
    const [command, key] = JSON.parse((await req.toArray()).join(""));
    assert.equal(req.headers.authorization, "Bearer secret");
    if (command === "INCR") store.set(key, (store.get(key) ?? 0) + 1);
    else assert.equal(command, "GET");
    // Redis answers INCR with a number and GET with a string or null.
    const result = command === "INCR" ? store.get(key) : store.get(key)?.toString() ?? null;
    res.writeHead(status).end(JSON.stringify({ result }));
  });
  const { default: visits } = await import("../api/visits.js");
  const site = createServer(visits);
  t.after(() => {
    site.close();
    redis.close();
    for (const name of ["KV_REST_API_URL", "KV_REST_API_TOKEN", "VERCEL_ENV"]) delete process.env[name];
  });
  for (const server of [redis, site]) {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
  }
  const url = "http://127.0.0.1:" + site.address().port;
  const ask = async method => {
    const response = await fetch(url, { method });
    assert.equal(response.headers.get("cache-control"), "no-store");
    return response.json();
  };

  delete process.env.KV_REST_API_URL;
  assert.deepEqual(await ask("POST"), { offline: true });

  process.env.KV_REST_API_URL = "http://127.0.0.1:" + redis.address().port;
  process.env.KV_REST_API_TOKEN = "secret";
  assert.deepEqual(await ask("GET"), { visits: 0 });
  assert.deepEqual(await ask("POST"), { visits: 1 });
  assert.deepEqual(await ask("POST"), { visits: 2 });
  assert.deepEqual(await ask("GET"), { visits: 2 });
  process.env.VERCEL_ENV = "production";
  assert.deepEqual(await ask("POST"), { visits: 1 });
  assert.deepEqual([...store], [["visits:local", 2], ["visits:production", 1]]);

  status = 500;
  assert.deepEqual(await ask("GET"), { offline: true });
  const denied = await fetch(url, { method: "DELETE" });
  assert.equal(denied.status, 405);
  assert.equal(denied.headers.get("allow"), "GET, POST");
});
