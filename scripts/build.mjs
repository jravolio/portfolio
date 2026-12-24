import { mkdirSync, writeFileSync, copyFileSync } from "node:fs";
import { SITE } from "../src/data/resume.ts";
import { icons } from "./icons.mjs";
import { render, sides } from "./render.mjs";

mkdirSync("dist", { recursive: true });
writeFileSync("dist/index.html", render());
for (const [file, script] of Object.entries(sides())) writeFileSync("dist/" + file, script);
for (const [file, bytes] of Object.entries(icons())) writeFileSync("dist/" + file, bytes);
for (const font of ["jersey10", "vt323", "archivo"]) {
  const file = font + "-OFL.txt";
  copyFileSync("src/assets/" + file, "dist/" + file);
}
writeFileSync("dist/robots.txt", `User-agent: *
Allow: /
Sitemap: ${SITE.url}/sitemap.xml
`);
writeFileSync("dist/sitemap.xml", `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${SITE.url}/</loc></url></urlset>`);
