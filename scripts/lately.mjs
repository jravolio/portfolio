import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { xHandle, xUserId } from "../src/data/x.mjs";

const run = promisify(execFile);

export function readEndpoint(load) {
  return async (req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "application/json");
    res.end(req.method === "HEAD" ? undefined : JSON.stringify(await load()));
  };
}

// A post ID includes its UTC timestamp. The public profile sometimes omits the year.
export function publicPosts(rows) {
  const posts = new Map();
  for (const { id, text, media } of rows) {
    if (!/^\d{18,19}$/.test(id) || typeof text !== "string" || (!text.trim() && !media)) continue;
    const date = new Date(Number(BigInt(id) >> 22n) + 1288834974657).toISOString().slice(0, 10);
    const line = text.trim().replace(/\s+/g, " ");
    const excerpt = line.length > 280 ? line.slice(0, 279).replace(/\s+\S*$/, "") : line;
    const post = { id, date, text: excerpt + (excerpt === line ? "" : "…") };
    if (media) post.media = media;
    posts.set(id, post);
  }
  return [...posts.values()].sort((a, b) => BigInt(a.id) > BigInt(b.id) ? -1 : 1).slice(0, 3);
}

function thumbnail(url, video, seconds, alt = "") {
  if (!/^https:\/\/pbs\.twimg\.com\/(media|amplify_video_thumb|ext_tw_video_thumb|tweet_video_thumb)\//.test(url)) return;
  const image = new URL(url);
  image.searchParams.set("name", "small");
  const media = { url: image.href, alt, video };
  if (video && seconds) media.duration = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  return media;
}

export function parseProfile(markdown) {
  const rows = [];
  const lines = markdown.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  for (const [i, line] of lines.entries()) {
    const match = line.match(/^\[[^\]]+\]\(https:\/\/x\.com\/(\w+)\/status\/(\d+)\)$/);
    if (match?.[1] !== xHandle) continue;
    const body = lines[i + 1] || "";
    const text = body.startsWith("![") ? "" : body.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
    // Only the attachment immediately following the post belongs to its author.
    const index = i + (text ? 2 : 1);
    const attachment = lines[index]?.match(/^!\[([^\]]*)\]\(([^)]+)\)/);
    const duration = lines[index + 1]?.match(/^(\d+):(\d\d)$/);
    const seconds = duration && Number(duration[1]) * 60 + Number(duration[2]);
    const media = attachment && thumbnail(attachment[2], /video/i.test(attachment[1]), seconds);
    rows.push({ id: match[2], text, media });
  }
  return publicPosts(rows);
}

export function timelinePosts({ data = [], includes }) {
  return publicPosts(data.map(post => {
    const key = post.attachments?.media_keys?.[0];
    const item = key && includes?.media?.find(m => m.media_key === key);
    if (!item) return post;
    const media = thumbnail(item.preview_image_url || item.url, item.type !== "photo",
      Math.round(item.duration_ms / 1000), item.alt_text);
    return { ...post, media, text: post.text.replace(/\s*https:\/\/t\.co\/\w+$/, "") };
  }));
}

export async function readPosts() {
  const token = process.env.X_BEARER_TOKEN;
  if (!token) {
    if (process.env.VERCEL) return [];
    const { stdout } = await run("firecrawl-local", ["scrape", "https://x.com/" + xHandle, "--markdown"],
      { timeout: 20000, maxBuffer: 1024 * 1024 });
    return parseProfile(stdout);
  }
  const url = new URL("https://api.x.com/2/users/" + xUserId + "/tweets");
  url.search = new URLSearchParams({
    max_results: 5, exclude: "retweets,replies", expansions: "attachments.media_keys",
    "media.fields": "type,url,preview_image_url,duration_ms,alt_text",
  });
  const response = await fetch(url, {
    headers: { Authorization: "Bearer " + token }, signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw Error("X unavailable");
  return timelinePosts(await response.json());
}

export function cached(load, lifetime) {
  let pending, until = 0;
  return () => {
    if (!pending || Date.now() >= until) {
      until = Infinity;
      pending = load().catch(() => undefined).finally(() => { until = Date.now() + lifetime; });
    }
    return pending;
  };
}

function track(id, title, artist) {
  return /^[a-zA-Z0-9]{22}$/.test(id) && title && artist ? { id, title, artist } : null;
}

// Only the loopback development server may inspect Spotify on this Mac.
export async function macTrack() {
  const { stdout } = await run("/usr/bin/osascript", ["-l", "JavaScript", "-e", [
    "const app = Application('Spotify');",
    "if (app.running() && app.playerState() === 'playing') {",
    "  const song = app.currentTrack();",
    "  JSON.stringify([song.id(), song.name(), song.artist()]);",
    "}",
  ].join("\n")], { timeout: 4500 });
  if (!stdout.trim()) return null;
  const [uri, title, artist] = JSON.parse(stdout);
  return track(uri.replace(/^spotify:track:/, ""), title, artist);
}

export function spotifyReader(clientId, refreshToken, request = fetch) {
  let access, expires = 0;
  return async () => {
    if (Date.now() >= expires) {
      const auth = await request("https://accounts.spotify.com/api/token", {
        method: "POST", signal: AbortSignal.timeout(5000),
        body: new URLSearchParams({ client_id: clientId, grant_type: "refresh_token", refresh_token: refreshToken }),
      });
      if (!auth.ok) throw Error("Spotify needs authorization");
      const data = await auth.json();
      access = data.access_token;
      refreshToken = data.refresh_token || refreshToken;
      expires = Date.now() + (data.expires_in - 60) * 1000;
    }
    const response = await request("https://api.spotify.com/v1/me/player/currently-playing", {
      headers: { Authorization: "Bearer " + access }, signal: AbortSignal.timeout(5000),
    });
    if (response.status === 401) expires = 0;
    if (!response.ok) throw Error("Spotify unavailable");
    if (response.status === 204) return null;
    const { is_playing, currently_playing_type, item } = await response.json();
    if (!is_playing || currently_playing_type !== "track" || !item || item.is_local) return null;
    return track(item.id, item.name, item.artists.map(a => a.name).join(", "));
  };
}
