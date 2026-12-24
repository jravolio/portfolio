import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import nowPlaying from "../api/now-playing.js";
import posts from "../api/posts.js";
import visits from "../api/visits.js";

const local = process.argv.includes("--local");

const files = new Map([
  ["index.html","text/html"], ["sitemap.xml","application/xml"], ["robots.txt","text/plain"],
  ["metal.js","text/javascript"], ["song.js","text/javascript"],
  ["jersey10-OFL.txt","text/plain"], ["vt323-OFL.txt","text/plain"],
  ["favicon.ico","image/x-icon"], ["apple-touch-icon.png","image/png"], ["archivo-OFL.txt","text/plain"],
].map(([name, type]) => ["/" + name, {type, bytes: readFileSync(new URL("../dist/" + name, import.meta.url))}]));

const server = createServer((req, res) => {
  const path = req.url.split("?")[0];
  if (path === "/api/now-playing") return nowPlaying(req, res);
  if (path === "/api/posts") return posts(req, res);
  if (path === "/api/visits") return visits(req, res);
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }
  const file = files.get(path === "/" ? "/index.html" : path);
  if (file) {
    res.writeHead(200, { "Content-Type": file.type.startsWith("image/") ? file.type : file.type + "; charset=utf-8" }).end(file.bytes);
    return;
  }
  res.writeHead(404, { "Cache-Control": "no-store", "Content-Type": "application/json" }).end("{}");
});

const host = local ? "127.0.0.1" : process.env.HOST || "127.0.0.1";
server.listen(Number(process.env.PORT || 3000), host, () => {
  console.log("Portfolio listening on http://" + host + ":" + server.address().port);
});
