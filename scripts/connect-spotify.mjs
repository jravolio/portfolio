import { execFile } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, renameSync } from "node:fs";
import { createServer } from "node:http";

const client = process.env.SPOTIFY_CLIENT_ID;
if (!client) throw Error("Set SPOTIFY_CLIENT_ID in .env.local first.");
const redirect = "http://127.0.0.1:8888/callback";
const verifier = randomBytes(48).toString("base64url");
const state = randomBytes(24).toString("hex");
const authorize = new URL("https://accounts.spotify.com/authorize");
authorize.search = new URLSearchParams({
  client_id: client, redirect_uri: redirect, response_type: "code", state,
  scope: "user-read-currently-playing", code_challenge_method: "S256",
  code_challenge: createHash("sha256").update(verifier).digest("base64url"),
});

const server = createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, redirect);
  if (pathname !== "/callback" || searchParams.get("state") !== state) {
    res.writeHead(404).end();
    return;
  }
  server.close();
  clearTimeout(timer);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  try {
    const code = searchParams.get("code");
    if (!code) throw Error();
    const response = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST", signal: AbortSignal.timeout(10000),
      body: new URLSearchParams({
        grant_type: "authorization_code", client_id: client, redirect_uri: redirect,
        code_verifier: verifier, code,
      }),
    });
    const data = await response.json();
    if (!response.ok || !data.refresh_token || !data.scope?.includes("user-read-currently-playing")) throw Error();
    const other = readFileSync(".env.local", "utf8").replace(/^SPOTIFY_REFRESH_TOKEN=.*\n?/gm, "").trimEnd();
    const file = ".env.local." + randomBytes(6).toString("hex");
    writeFileSync(file, other + "\nSPOTIFY_REFRESH_TOKEN=" + data.refresh_token + "\n", { flag: "wx", mode: 0o600 });
    renameSync(file, ".env.local");
    res.end("Spotify connected to Julio’s portfolio. You can close this tab.");
    console.log("Spotify connected.");
  } catch {
    res.end("Spotify authorization was declined or could not be completed. You can close this tab.");
    console.error("Spotify did not grant access.");
    process.exitCode = 1;
  }
});
const timer = setTimeout(() => {
  server.close();
  console.error("Spotify sign-in timed out.");
  process.exitCode = 1;
}, 240000);

server.listen(8888, "127.0.0.1", () => {
  console.log("Waiting for Spotify approval in the default browser.");
  execFile(process.platform === "darwin" ? "open" : "xdg-open", [authorize.href], error => {
    if (error) console.error("Could not open your browser. Run this command from a desktop session.");
  });
});
