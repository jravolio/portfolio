/* global layer, makeCrown, makeDesk, drawDesk, drawFrog, tailorHat, makeFrog, makeParade, makeStars, setupCursor */
const context = document.querySelector("canvas")?.getContext("2d");
const heading = document.querySelector("h1");
const studio = document.querySelector(".studio");
const parade = document.querySelector(".parade");

const wordmark = document.querySelector("img#nameplate");
const skull = document.querySelector("img#candle");

if (context && heading && studio && parade && wordmark instanceof HTMLImageElement && skull instanceof HTMLImageElement) {
  Promise.all([wordmark.decode(), skull.decode()]).then(() => {
    run(context, heading, studio, parade, wordmark, skull);
  });
}

/** @param {CanvasRenderingContext2D} view @param {Element} heading @param {Element} studio @param {Element} parade */
function run(view, heading, studio, parade, wordmark, skull) {
  const surface = view.canvas;
  const drawCrown = makeCrown(wordmark, skull);
  const scene = layer(300, 202);
  const desk = makeDesk();
  const frog = makeFrog();
  const hat = tailorHat();
  const drawParade = makeParade();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let reduceMotion = reduced.matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  for (const link of document.querySelectorAll("nav.planets a")) {
    if (!(link instanceof window.HTMLAnchorElement)) continue;
    link.onpointermove = event => {
      if (event.pointerType !== "mouse" || !fine.matches || reduceMotion) return;
      // Measure the fixed link, so its moving artwork never feeds back into the tilt.
      const box = link.getBoundingClientRect();
      link.style.setProperty("--mx", String(2 * (event.clientX - box.left) / box.width - 1));
      link.style.setProperty("--my", String(2 * (event.clientY - box.top) / box.height - 1));
    };
    link.onpointerleave = () => {
      link.style.removeProperty("--mx");
      link.style.removeProperty("--my");
    };
  }
  let time = 0, last = window.performance.now(), request = 0;
  let paintedScroll = 0;
  let pointer = null;
  const heatCursor = setupCursor(fine, reduced, e => {
    pointer = e && { x: e.pageX, y: e.pageY };
  });
  /** @type {ReturnType<typeof makeStars>} */
  let drawStars;
  /** @type {{x:number,y:number,w:number,h:number}} */
  let top;
  /** @type {typeof top} */
  let bottom;
  /** @type {typeof top} */
  let march;
  let prompt = "";
  const roll = { value: 0, start: -10 };
  const dieButton = studio.querySelector("button");
  const result = studio.querySelector("output");
  if (dieButton && result) {
    dieButton.hidden = false;
    dieButton.onclick = () => {
      roll.value = 1 + Math.floor(Math.random() * 20);
      if (reduceMotion) roll.start = time - .5;
      else if (time - roll.start >= .45) roll.start = time;
      result.value = `You rolled ${roll.value} on a d20.`;
      if (reduceMotion) paint();
    };
  }
  function showPrompt(text) {
    prompt = text;
    if (reduceMotion) paint();
  }
  for (const link of document.querySelectorAll("a, .studio button, #hammer")) {
    const show = () => showPrompt(link.getAttribute("data-command") || link.textContent.trim().toUpperCase());
    const reset = () => showPrompt("");
    link.addEventListener("pointerenter", () => { if (fine.matches) show(); });
    link.addEventListener("pointerleave", reset);
    link.addEventListener("focus", show);
    link.addEventListener("blur", reset);
  }

  const clearings = document.querySelectorAll(".intro, .studio, .planets, #experience, #lately, .parade, .works, .badges, .webring");
  // The metal side covers the page, so the desk rests until it returns.
  const away = () => surface.hidden;
  const held = () => document.body.classList.contains("held");
  function layout() {
    if (away()) return;
    const bounds = surface.getBoundingClientRect();
    const relative = (element) => {
      const r = element.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y + window.scrollY), w: r.width, h: r.height };
    };
    top = relative(heading);
    bottom = relative(studio);
    march = relative(parade);
    // The stars stay inside the column. Below 960 px the margins are negative and clear nothing.
    const h = document.body.scrollHeight, w = (bounds.width - 960) / 2;
    drawStars = makeStars(bounds.width, h, [top, { x: 0, y: 0, w, h }, { x: bounds.width - w, y: 0, w, h },
      ...Array.from(clearings, relative)]);
    const scale = Math.min(2, window.devicePixelRatio);
    const width = Math.round(bounds.width * scale);
    const height = Math.round(bounds.height * scale);
    if (surface.width !== width || surface.height !== height) {
      surface.width = width;
      surface.height = height;
    }
    view.setTransform(scale, 0, 0, scale, 0, 0);
    view.imageSmoothingEnabled = false;
    paint();
  }

  function paint(dt = 0) {
    // A visit that starts on the metal side has no layout yet.
    if (away() || !drawStars) return;
    view.clearRect(0, 0, surface.width, surface.height);
    // Keep a single viewport-sized backing store, including when every log is open.
    const scroll = window.scrollY;
    paintedScroll = scroll;
    view.save();
    view.translate(0, -scroll);
    const warmth = scroll < top.y + top.h ? drawCrown(view, top, time, pointer, reduceMotion) : 0;
    heatCursor(warmth, time, dt);
    drawStars(view, time);
    if (scroll < bottom.y + bottom.h && scroll + window.innerHeight > bottom.y) {
      scene.clearRect(0, 0, 300, 202);
      drawDesk(scene, desk, time, prompt, roll);
      drawFrog(scene, frog, hat, time);
      view.drawImage(scene.canvas, bottom.x, bottom.y, bottom.w, bottom.h);
    }
    if (scroll < march.y + march.h && scroll + window.innerHeight > march.y) drawParade(view, march, time);
    view.restore();
  }

  function step(now) {
    request = requestAnimationFrame(step);
    if (held()) return;
    if (now - last < 1000 / 30 - 1 && window.scrollY === paintedScroll) return;
    const dt = Math.min((now - last) / 1000, .08);
    if (!away()) time += dt;
    last = now;
    paint(dt);
  }

  function playback() {
    cancelAnimationFrame(request);
    document.body.classList.toggle("playing", !reduceMotion);
    if (reduceMotion) {
      pointer = null;
      if (time - roll.start < .45) roll.start = time - .5;
      paint();
    } else if (!document.hidden) {
      last = window.performance.now();
      request = requestAnimationFrame(step);
    }
  }

  layout();
  document.body.classList.add("ready");
  surface.addEventListener("redraw", layout);
  surface.dispatchEvent(new window.Event("ready"));
  const observer = new ResizeObserver(layout);
  observer.observe(surface);
  observer.observe(document.body);
  window.addEventListener("scroll", () => {
    if (!reduceMotion) return;
    cancelAnimationFrame(request);
    request = requestAnimationFrame(() => paint());
  }, { passive: true });
  document.fonts.ready.then(layout);
  document.addEventListener("visibilitychange", playback);
  reduced.addEventListener("change", event => {
    reduceMotion = event.matches;
    playback();
  });
  playback();
}

const postcard = document.querySelector("dialog");
const local = document.querySelector("dialog time");
if (postcard && local) {
  const format = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Sao_Paulo" });
  const tick = () => { local.textContent = format.format(new Date()); };
  let clock = 0;
  for (const button of document.querySelectorAll("button.city")) button.addEventListener("click", () => {
    tick();
    postcard.showModal();
    clock = window.setInterval(tick, 1000);
  });
  postcard.addEventListener("close", () => window.clearInterval(clock));
}
