/** @param {string} css @param {(unit: string) => number} pixels @param {(query: string) => boolean} matches */
function pinStyles(css, pixels, matches) {
  return css
    .replace(/([\s(,:+*/-])(\d*\.?\d+)([sdl]?v[wh])(?=[\s),;}])/g, (_, lead, count, unit) => `${lead}${count * pixels(unit)}px`)
    .replace(/@media([^{]+)\{/g, (_, query) => `@media ${matches(query) ? "all" : "not all"}{`);
}

/** @param {string} unit */
function measureUnit(unit) {
  const probe = document.createElement("div");
  probe.style.cssText = `position:fixed;visibility:hidden;width:100${unit}`;
  document.body.append(probe);
  const { width } = probe.getBoundingClientRect();
  probe.remove();
  return width / 100;
}

/**
 * Picture the visible page, including its canvas, through an SVG foreignObject.
 * Every stylesheet, font and image in the page is already a data URI.
 * @param {HTMLCanvasElement} scene @returns {Promise<HTMLCanvasElement>}
 */
async function photographPage(scene) {
  const width = document.documentElement.clientWidth;
  const height = window.innerHeight;
  const scale = Math.min(2, window.devicePixelRatio);
  const page = /** @type {HTMLElement} */ (document.body.cloneNode(true));
  const live = document.body.querySelectorAll("img");
  page.querySelectorAll("img").forEach((img, i) => {
    const box = live[i].getBoundingClientRect();
    const seen = box.width && box.bottom > 0 && box.top < height;
    // An SVG image cannot load remote posts, and unseen images only slow it down.
    if (!seen || !img.src.startsWith("data:")) img.removeAttribute("src");
  });
  const picture = document.createElement("img");
  picture.src = scene.toDataURL();
  picture.setAttribute("style", `position:fixed;inset:0;width:${width}px;height:${height}px`);
  page.querySelector("canvas")?.replaceWith(picture);
  for (const img of page.querySelectorAll("img")) img.decoding = "sync";
  for (const extra of page.querySelectorAll("script, dialog, .pointer, .trail, .mallet, .shield, #metal, #chrome")) extra.remove();
  page.classList.remove("broken");
  page.style.marginTop = -window.scrollY + "px";
  page.style.position = "relative";
  const styles = pinStyles([...document.head.querySelectorAll("style")].map(style => style.textContent).join("\n"),
    measureUnit, query => window.matchMedia(query).matches);
  const markup = new window.XMLSerializer().serializeToString(page);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%">` +
    `<div xmlns="http://www.w3.org/1999/xhtml" style="height:${height}px;overflow:hidden"><style>${styles.replace(/[<&]/g, c => c === "<" ? "&lt;" : "&amp;")}</style>${markup}</div></foreignObject></svg>`;
  const image = new window.Image();
  image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  await image.decode();

  const photo = document.createElement("canvas");
  photo.width = Math.round(width * scale);
  photo.height = Math.round(height * scale);
  const ink = photo.getContext("2d");
  if (!ink) throw new Error("No 2D canvas");
  // Browsers finish loading the embedded fonts after the first draw.
  for (let i = 0; i < 2; i++) {
    ink.fillStyle = "#030310";
    ink.fillRect(0, 0, photo.width, photo.height);
    ink.drawImage(image, 0, 0, photo.width, photo.height);
    await new Promise(resolve => window.setTimeout(resolve, 30));
  }
  return photo;
}
