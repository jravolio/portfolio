// The store holds one number per environment. No address, cookie or visitor ID reaches it.
async function ask(command) {
  const { KV_REST_API_URL: url, KV_REST_API_TOKEN: token, VERCEL_ENV: stage = "local" } = process.env;
  if (!url || !token) return;
  const response = await fetch(url, {
    method: "POST", signal: AbortSignal.timeout(5000),
    headers: { Authorization: "Bearer " + token },
    body: JSON.stringify([command, "visits:" + stage]),
  });
  if (!response.ok) throw Error("Counter unavailable");
  return Number((await response.json()).result);
}

export default async function visits(req, res) {
  const command = { GET: "GET", POST: "INCR" }[req.method];
  if (!command) {
    res.writeHead(405, { Allow: "GET, POST" }).end();
    return;
  }
  const total = await ask(command).catch(() => undefined);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(total === undefined ? { offline: true } : { visits: total }));
}
