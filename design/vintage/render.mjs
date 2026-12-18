import { readFileSync, writeFileSync } from "node:fs";
import { SITE } from "../../src/data/resume.ts";

const file = path => new URL(path, import.meta.url);
const read = path => readFileSync(file(path), "utf8");
const inline = (path, type) => "data:" + type + ";base64," + readFileSync(file(path)).toString("base64");
const page = read("../previews/night-shift.html")
  // Fire and candle sprites previously used a black matte over a black sky.
  .replace("etch(bone);", `etch(bone);
  const sprite = bone.getImageData(0, 0, 65, 93);
  for (let i = 0; i < sprite.data.length; i += 4) {
    if (sprite.data[i] + sprite.data[i+1] + sprite.data[i+2] < 32) sprite.data[i+3] = 0;
  }
  bone.putImageData(sprite, 0, 0);`)
  .replace("c.fillRect(x, y, end - x, 1);", "if (level) c.fillRect(x, y, end - x, 1); else c.clearRect(x, y, end - x, 1);");

function study(css, html = page) {
  const styles = [read("common.css"), read(css + ".css")].join("\n")
    .replace(/url\("([^"]+\.(png|svg|ttf))"\)/g, (_, path, ext) =>
      'url("' + inline(path, {png: "image/png", svg: "image/svg+xml", ttf: "font/ttf"}[ext]) + '")');
  return html.replace("</style>", styles + "</style>");
}

for (const landscape of ["castle","rio"]) {
  writeFileSync(file("../previews/" + landscape + ".html"), study(landscape));
}

const links = [
  ["work", SITE.title, "#work", "engineer", "terminal"],
  ["table", SITE.hobby, "#table", "master", "d20"],
  ["city", SITE.city + ", " + SITE.countryCode, "#city", "rio-world", "rio"],
  ["about", "About me", "#about", "halo"],
  ["recaps", SITE.projectName, "#recaps", "recap"],
  ["mail", "Email me", "mailto:" + SITE.email, "letter"],
  ["code", "GitHub", SITE.github, "code"],
  ["network", "LinkedIn", SITE.linkedin, "network"],
];
const planets = links.map(([id,label,href,image,cursor]) => {
  const action = cursor ? ' data-cursor="' + cursor + '"' : "";
  const portrait = id === "about" ? '<img class="face" alt="" src="' + inline("../../src/assets/julio.jpg", "image/jpeg") + '">' : "";
  return `<a class="planet ${id}" href="${href}"${action}>
    <span><img src="${inline(image + ".png", "image/png")}" alt="" width="104" height="76">${portrait}</span>
    <b>${label}</b>
  </a>`;
});
const details = `<div class="extra">
  <p class="work">${SITE.scoutNote}</p>
  <p class="table">${SITE.projectNote}</p>
  <p class="recaps">${SITE.projectNote}
    <a href="${SITE.product}" aria-label="Visit ${SITE.projectName}"><img src="${inline("../../src/assets/rollsummary.webp", "image/webp")}" alt=""></a>
  </p>
  <p class="city">It’s <time></time> here in ${SITE.city}.</p>
</div>`;
const orbit = page
  .replace("<main>", `<main>
    <div class="ports" role="navigation" aria-label="Julio’s planets">${planets.join("\n")}</div>
    <a class="home" href="#home">Back to orbit</a>`)
  .replace('<h2>', '<h2 tabindex="-1">')
  .replace('        </div>\n        <nav', details + '</div>\n        <nav')
  .replace('<figcaption>', '<figcaption><span class="throw">Roll a d20</span><span class="intern">')
  .replace('</figcaption>', '</span></figcaption>')
  .replace('new ResizeObserver(layout).observe(surface);', `new ResizeObserver(layout).observe(surface);
  window.addEventListener("hashchange", layout);
  new ResizeObserver(layout).observe(heading);`)
  .replace('<script type="module">', `<script type="module">${read("orbit.js")}</script><script type="module">`);
const starMap = study("orbit", orbit);
for (const [i, version] of ["classic", "arc", "intern", "sides"].entries()) {
  writeFileSync(file("../previews/vintage-" + "abcd"[i] + ".html"),
    starMap.replace("<body>", '<body class="' + version + '">'));
}
