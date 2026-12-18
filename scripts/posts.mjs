import { mkdirSync, writeFileSync } from "node:fs";
import { readPosts } from "./lately.mjs";

const posts = await readPosts().catch(() => []);
if (posts.length !== 3) throw Error("Expected three public posts. Kept the previous snapshot.");
const images = new URL("../src/assets/posts/", import.meta.url);
mkdirSync(images, { recursive: true });
await Promise.all(posts.map(async ({ id, media }) => {
  if (!media) return;
  const response = await fetch(media.url, { redirect: "error", signal: AbortSignal.timeout(8000) });
  const type = response.headers.get("content-type")?.split(";")[0];
  if (!response.ok || !/^image\/(jpeg|png|webp)$/.test(type)) throw Error("No preview for post " + id);
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength > 512 * 1024) throw Error("Preview too large for post " + id);
  media.format = type.split("/")[1];
  writeFileSync(new URL(id + "." + media.format, images), new Uint8Array(bytes));
}));
writeFileSync(new URL("../src/data/posts.json", import.meta.url), JSON.stringify(posts, null, 2) + "\n");
console.log("Saved " + posts.length + " posts. Latest date " + posts[0].date);
