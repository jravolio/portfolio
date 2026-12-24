/** @param {string} css @param {(length: string) => string} pixels @param {(query: string) => boolean} matches */
function pinStyles(css, pixels, matches) {
  return css
    .replace(/([\s(,:+*/-])(\d*\.?\d+)([sdl]?v[wh])(?=[\s),;}])/g, (_, lead, count, unit) => `${lead}${pixels(count + unit)}`)
    .replace(/@media([^{]+)\{/g, (_, query) => `@media ${matches(query) ? "all" : "not all"}{`);
}

const sharpness = () => Math.min(3, window.devicePixelRatio);

/** @param {string} text */
const pack = text => text.replace(/[%#\n\r\t]/g, c => "%" + c.charCodeAt(0).toString(16).padStart(2, "0"));

/** @param {string} length */
function measureLength(length) {
  const probe = document.createElement("div");
  probe.style.textIndent = length;
  document.body.append(probe);
  const { textIndent } = window.getComputedStyle(probe);
  probe.remove();
  return textIndent;
}

/** @param {string} markup */
async function drawing(markup) {
  const image = new window.Image();
  image.src = "data:image/svg+xml;charset=utf-8," + markup;
  await image.decode();
  return image;
}

async function drawsShadows() {
  const image = await drawing('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="9"><foreignObject width="1" height="9">' +
    '<div xmlns="http://www.w3.org/1999/xhtml" style="height:1px;box-shadow:0 5px red"></div></foreignObject></svg>');
  const ink = document.createElement("canvas").getContext("2d");
  ink?.drawImage(image, 0, 0);
  return Number(ink?.getImageData(0, 5, 1, 1).data[3]) > 99;
}

function readBeats() {
  return document.getAnimations().filter(beat => beat instanceof window.CSSAnimation).map(beat => {
    const { target, pseudoElement } = /** @type {KeyframeEffect} */ (beat.effect);
    return { beat, target, pseudo: pseudoElement ?? "", name: beat.animationName, at: Number(beat.currentTime), delay: Number(beat.effect?.getTiming().delay) };
  });
}

/** @param {ReturnType<typeof readBeats>} beats */
function setBeats(beats) {
  for (const { beat, target, pseudo, name } of readBeats()) {
    const old = beats.find(old => old.target === target && old.pseudo === pseudo && old.name === name);
    if (old) beat.currentTime = old.at;
  }
}

/** @param {Element} part @param {HTMLElement} copy */
function keepLines(part, copy) {
  const letter = document.createRange(), texts = document.createTreeWalker(part, 4), twins = document.createTreeWalker(copy, 4);
  let bottom = Infinity;
  while (texts.nextNode() && twins.nextNode()) {
    const text = /** @type {Text} */ (texts.currentNode), twin = /** @type {Text} */ (twins.currentNode);
    twin.data = text.data.replace(/\s+|\S+/g, (word, at) => {
      if (!word.trim()) return " ";
      letter.setStart(text, at);
      letter.setEnd(text, at + 1);
      const box = letter.getBoundingClientRect(), fresh = box.top > bottom - box.height / 2;
      if (!box.height) return word;
      bottom = box.bottom;
      return fresh ? "\n" + word : word;
    });
  }
  copy.style.cssText += "white-space:pre-line;text-wrap:nowrap";
}

/** @param {Element} part @param {HTMLElement} copy */
function keepText(part, copy) {
  const { lineHeight, textWrapStyle } = window.getComputedStyle(part), parent = /** @type {Element} */ (part.parentElement);
  const speaks = [...part.childNodes].some(node => node.nodeType === 3 && node.nodeValue?.trim());
  if (parseFloat(lineHeight) && speaks) copy.style.lineHeight = Math.floor(parseFloat(lineHeight) * 64) / 64 + "px";
  if (/pretty|balance/.test(textWrapStyle) && !/pretty|balance/.test(window.getComputedStyle(parent).textWrapStyle)) keepLines(part, copy);
}

/** @param {HTMLCanvasElement} scene */
function makeCamera(scene) {
  let zoomed = false;
  const upright = drawsShadows().then(direct => {
    zoomed = !direct;
    return direct;
  });
  const tile = parseFloat(window.getComputedStyle(document.body).backgroundSize);
  /** @type {{key: string, styles: string, back: Promise<HTMLCanvasElement>} | undefined} */
  let film;

  /** @param {{width: number, height: number, scale: number}} size @param {string} styles @param {string} markup */
  async function print({ width, height, scale }, styles, markup) {
    const wide = Math.round(width * scale), tall = Math.round(height * scale);
    const direct = await upright, box = direct ? `width="${width}" height="${height}"` : `width="${wide}" height="${tall}"`;
    const zoom = direct ? "" : `zoom:${scale};width:${width}px;`;
    const rules = direct ? styles : styles.replace(/([\d.]+)cqw(?=[\s),;}%])/g, (_, count) => `${count / scale}cqw`);
    const image = await drawing(`<svg xmlns="http://www.w3.org/2000/svg" ${box}><foreignObject ${box}>` +
      `<div xmlns="http://www.w3.org/1999/xhtml" style="${zoom}height:${height}px;overflow:hidden"><style>${rules}</style>${markup}</div></foreignObject></svg>`);
    const paper = document.createElement("canvas");
    paper.width = wide;
    paper.height = tall;
    const ink = /** @type {CanvasRenderingContext2D} */ (paper.getContext("2d"));
    for (let i = 0; i < 2; i++) {
      ink.clearRect(0, 0, wide, tall);
      ink.drawImage(direct ? image : await window.createImageBitmap(image, { resizeWidth: wide, resizeHeight: tall }).catch(() => image), 0, 0, wide, tall);
      await new Promise(resolve => window.setTimeout(resolve, 30));
    }
    return paper;
  }

  /** @param {number} height */
  function load(height) {
    const size = { width: document.documentElement.clientWidth, height, scale: sharpness() };
    const key = Object.values(size).join() + document.body.dataset.paper;
    if (film?.key !== key) {
      const styles = pack(pinStyles([...document.head.querySelectorAll("style")].map(style => style.textContent).join("\n"),
        measureLength, query => window.matchMedia(query).matches).replace(/[<&]/g, c => c === "<" ? "&lt;" : "&amp;"));
      const body = /** @type {HTMLElement} */ (document.body.cloneNode());
      body.classList.remove("broken");
      body.style.height = height + tile + "px";
      const back = print({ ...size, height: height + tile }, styles, new window.XMLSerializer().serializeToString(body));
      back.catch(() => { if (film?.back === back) film = undefined; });
      film = { key, styles, back };
    }
    return { size, ...film };
  }

  /** @param {number} height @param {ReturnType<typeof readBeats>} beats @returns {Promise<HTMLCanvasElement>} */
  async function shoot(height, beats) {
    const { size, styles, back } = load(height), from = window.scrollY;
    const page = /** @type {HTMLElement} */ (document.body.cloneNode(true));
    const live = [...document.body.querySelectorAll("*")], copies = page.querySelectorAll("*");
    live.forEach((part, i) => {
      const image = part instanceof window.HTMLImageElement;
      if (!image && !zoomed) return;
      const box = part.getBoundingClientRect();
      if (zoomed && box.width && box.bottom > 0 && box.top < height) keepText(part, /** @type {HTMLElement} */ (copies[i]));
      if (!image) return;
      const copy = /** @type {HTMLImageElement} */ (copies[i]);
      copy.decoding = "sync";
      if (!box.width || box.bottom < 0 || box.top > height || !part.src.startsWith("data:")) copy.removeAttribute("src");
    });
    const still = beats.map(({ target, pseudo, at, delay }, i) => {
      const copy = target && copies[live.indexOf(target)];
      copy?.setAttribute("data-beat", (copy.getAttribute("data-beat") ?? "") + ` b${i}`);
      return `[data-beat~="b${i}"]${pseudo}{animation-delay:${delay - at}ms!important}`;
    }).join("");
    for (const extra of page.querySelectorAll("script, dialog, canvas, #hammer, #sound, .pointer, .trail, .mallet, .shield, #chrome")) extra.remove();
    page.classList.remove("broken");
    page.classList.add("held");
    page.style.cssText = `margin-top:${-from}px;position:relative;background:none`;
    const front = print(size, styles + pack(still + "body::before{content:none}"), pack(new window.XMLSerializer().serializeToString(page)));

    const photo = document.createElement("canvas");
    photo.width = Math.round(size.width * size.scale);
    photo.height = Math.round(height * size.scale);
    const ink = /** @type {CanvasRenderingContext2D} */ (photo.getContext("2d"));
    const desk = document.createElement("canvas");
    desk.width = scene.width;
    desk.height = scene.height;
    desk.getContext("2d")?.drawImage(scene, 0, 0);
    ink.drawImage(await back, 0, -Math.round(from % tile * size.scale));
    ink.drawImage(desk, 0, 0, photo.width, photo.height);
    ink.drawImage(await front, 0, 0);
    return photo;
  }
  return { load, shoot };
}
