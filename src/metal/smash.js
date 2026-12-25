/* global pause, makeWorld, makeBooth, makeGrill, sixteenth, makeCamera, readBeats, setBeats, sharpness, breakGlass, shardCentre, unravel, floors, plunge, landing, snap, joined, ease, lerp */
const chapters = [
  "The teeth sit in the mouth.",
  "The teeth come loose.",
  "The teeth twist into a helix.",
  "The helix melts into a rope of hot metal.",
  "The rope pours into a black pool. The gold tooth falls in and is thrown back out.",
  "The pool froze into a record. The gold tooth is the needle, and the song plays.",
  "The bass broke the record into 32 pieces.",
  "The pieces line up into the page you broke.",
];

/**
 * @param {ReturnType<typeof setupSounds>} sound @param {(svg: Element | null) => void} drawHammer
 * @param {() => Promise<string>} song @param {Record<string, string>} type
 */
function setupMetal(sound, drawHammer, song, type) {
  const hammer = /** @type {HTMLButtonElement} */ (document.querySelector("#hammer"));
  const side = /** @type {HTMLElement} */ (document.querySelector("#chrome"));
  const status = /** @type {HTMLOutputElement} */ (document.querySelector("#damage"));
  const scene = /** @type {HTMLCanvasElement} */ (document.querySelector("canvas"));
  const page = /** @type {HTMLElement[]} */ ([document.querySelector("main"), document.querySelector("footer"), scene]);
  document.fonts.add(new window.FontFace("Archivo Poster", `url(${type.poster})`, { style: "italic", weight: "700" }));
  document.fonts.add(new window.FontFace("Archivo", `url(${type.text})`, { style: "italic", weight: "400 600", display: "swap" }));

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.createElement("canvas");
  canvas.id = "metal";
  canvas.setAttribute("aria-hidden", "true");
  const shield = document.createElement("button");
  shield.className = "shield";
  shield.type = "button";
  shield.setAttribute("aria-label", "Hit the page");
  shield.dataset.cursor = "hammer";

  /** @type {ReturnType<typeof makeWorld>} */
  let world = null;
  /** @type {ReturnType<typeof makeGrill> | undefined} */
  let grill;
  /** @type {ReturnType<typeof makeBooth> | undefined} */
  let booth;
  const camera = makeCamera(scene);
  /** @type {HTMLCanvasElement | undefined} */
  let print;
  /** @type {ReturnType<typeof readBeats>} */
  let beats = [];
  /** @type {{points: [number, number][], loose: boolean, start: number}[]} */
  let shards = [];
  let mode = "whole", hits = 0, scroll = 0, blast = 0, busy = false;
  let request = 0, last = 0, rewind = 0, silence = 0, wide = 0, tall = 0;
  let landed = false, leaving = false, chapter = 0, goal = 0, length = 0, grown = 0, shots = 0, turn = 0;

  /** The glass comes first, and everything behind it after. @type {Promise<void>} */
  let sharp;
  /** @type {Promise<void>} */
  let ready;
  let rehearsed = false, quiet = 0;
  /** A shader in the making holds the screen, so none is built while the first hit lands. */
  const rest = async () => { while (window.performance.now() < quiet) await pause(); };

  function close() {
    if (mode === "broken") mend();
    disarm();
    canvas.remove();
    world = null;
    hammer.hidden = true;
    for (const part of page) part.hidden = false;
    document.body.classList.remove("broken", "dark");
  }
  function prepare() {
    if (world) return true;
    canvas.style.visibility = "hidden";
    side.before(canvas);
    [wide, tall] = [canvas.clientWidth, canvas.clientHeight];
    try { world = makeWorld(canvas); } catch (error) { window.console.error(error); }
    if (world) {
      grill = makeGrill(side, world, {
        swing, still: () => reduced.matches, booth: () => sound.muted() ? undefined : booth,
        say: text => { status.value = text; }, redraw: () => { if (reduced.matches) tick(0); },
      });
      sharp = world.sharpen();
      ready = sharp.then(() => Promise.all([world?.rehearse(rest), document.fonts.load("italic 700 20px 'Archivo Poster'")])).then(rest).then(() => {
        world?.engrave();
        if (!hits) world?.paint();
        canvas.style.visibility = "";
        rehearsed = true;
      }).catch(error => {
        window.console.error(error);
        close();
      });
      return true;
    }
    close();
    return false;
  }

  /** A classic scrollbar leaves with the page and comes back with it. */
  function measure() {
    if (wide === canvas.clientWidth && tall === canvas.clientHeight) return false;
    [wide, tall] = [canvas.clientWidth, canvas.clientHeight];
    world?.resize();
    return true;
  }

  /** @param {number} dt */
  function descend(dt) {
    if (!world || leaving) return;
    const { state } = world;
    const long = document.documentElement.scrollHeight, way = long - window.innerHeight;
    if (long !== length) window.scrollTo(0, way * goal / floors);
    length = long;
    goal = way - window.scrollY < 2 ? floors : floors * Math.max(0, window.scrollY / way);
    const gap = goal - state.depth, was = state.depth;
    if (reduced.matches) state.depth = goal === floors ? floors : Math.min(joined, Math.round(goal));
    else state.depth = Math.abs(gap) < 4e-4 ? goal : state.depth + gap * (1 - Math.exp(-dt * 11));
    landed = state.depth >= joined;
    state.focus = unravel(state.depth).home;
    document.body.style.setProperty("--home", String(state.focus));
    side.classList.toggle("over", state.focus === 1);
    if (gap) booth?.follow(unravel(state.depth));
    const here = Math.min(joined, Math.round(state.depth));
    if (here !== chapter && (landed || here < joined)) status.value = chapters[chapter = here];
    if (state.depth === floors) {
      leaving = true;
      return goBack();
    }
    if (reduced.matches) return;

    const { pose } = world, turn = (state.depth - was) * -5.5, back = pose.scratch * (1 - Math.exp(-dt * 5));
    pose.scratch = Math.max(-9, Math.min(9, pose.scratch + turn - back));
    if (dt && Math.abs(turn) + Math.abs(back) > 1e-5) booth?.drag(1 - (turn - back) / dt / (Math.PI * 2 / 16 / sixteenth));

    const met = at => was < at && state.depth >= at, loud = sound.muted() ? undefined : booth;
    if (met(plunge)) loud?.splash();
    if (met(landing)) { state.jolt = .7; loud?.land(); }
    if (met(snap)) { state.jolt = 1; state.pulse = 1; loud?.smash(2.2); }
    if (!met(joined)) return;
    state.jolt = 1;
    for (const tooth of world.teeth) tooth.light = 1;
    loud?.clank(24, 3);
  }

  function loop(now) {
    request = requestAnimationFrame(loop);
    const dt = Math.max(0, Math.min(.05, (now - last) / 1000));
    last = now;
    tick(dt);
  }
  function tick(dt) {
    if (!world) return;
    const { state } = world;
    if (mode === "broken") {
      descend(dt);
      world.sink();
      // Muted, the teeth keep time on their own.
      silence += dt;
      grill?.advance(dt, booth?.position() ?? silence / sixteenth);
    }
    if (mode === "mending") {
      rewind = Math.min(1, rewind + dt / 1.05);
      if (landed) {
        state.focus = lerp(grown, 1, ease(0, .9, rewind));
        world.sink();
        if (rewind === 1) unveil();
      } else {
        state.clock = blast + 2.3 * (1 - rewind) ** 2;
        state.strain = 1 - rewind ** 6;
        if (rewind === 1) return settle();
      }
    } else state.clock += dt;
    if (mode === "broken" && state.clock > blast + 3.4 && shards.length) world.fit([], [0, 0]);
    world.advance(dt);
    lay();
    if (print?.style.opacity !== "1") world.paint();
  }
  function lay() {
    if (!world || !print) return;
    const seen = reduced.matches ? 0 : ease(.55, 1, world.state.focus), [x, y, scale] = world.lie();
    print.hidden = !seen;
    print.style.opacity = String(seen);
    print.style.transform = seen === 1 ? "none" : `translate(${x}px, ${y}px) scale(${scale})`;
  }
  function run() {
    cancelAnimationFrame(request);
    if (document.hidden || mode === "whole" || (mode === "armed" && !hits)) return;
    if (reduced.matches) {
      if (mode === "mending") settle();
      else tick(0);
      return;
    }
    last = window.performance.now();
    request = requestAnimationFrame(loop);
  }

  const height = () => Math.max(tall, window.innerHeight);
  function hold() {
    if (document.body.classList.contains("held")) return;
    beats = readBeats();
    document.body.classList.add("held");
    setBeats(beats);
  }
  async function shoot() {
    hold();
    const shot = ++shots, picture = await camera.shoot(height(), beats);
    if (shot !== shots || !world) return;
    world.glaze(picture);
    print?.remove();
    print = picture;
    print.className = "print";
    print.hidden = true;
    print.setAttribute("aria-hidden", "true");
    Object.assign(print.style, { width: `${picture.width / sharpness()}px`, height: `${picture.height / sharpness()}px` });
    canvas.after(print);
  }
  function develop() {
    if (mode !== "broken" || !document.body.classList.contains("ready")) return;
    const at = window.scrollY;
    for (const part of page) part.hidden = false;
    window.scrollTo(0, scroll);
    setBeats(beats);
    scene.dispatchEvent(new window.Event("redraw"));
    shoot().then(() => { if (reduced.matches) tick(0); }, window.console.error);
    for (const part of page) part.hidden = true;
    window.scrollTo(0, at);
  }
  scene.addEventListener("ready", develop);

  async function listen() {
    const desk = await sound.open();
    if (desk && world) booth ??= makeBooth(desk, world.teeth, song);
  }
  /** @param {number} delay */
  async function drop(delay) {
    await listen();
    if (mode !== "broken" || sound.muted() || !world) return;
    booth?.follow(unravel(world.state.depth));
    booth?.start(delay);
  }

  function arm() {
    if (!prepare()) return;
    mode = "armed";
    turn++;
    busy = false;
    hits = 0;
    shards = [];
    hammer.setAttribute("aria-pressed", "true");
    document.body.append(shield);
    status.value = "Hammer ready. Hit the page three times.";
    if (!reduced.matches) camera.load(height());
    listen();
  }

  function disarm() {
    status.value = "";
    mode = "whole";
    hits = 0;
    shards = [];
    hammer.setAttribute("aria-pressed", "false");
    document.documentElement.classList.remove("cracked");
    shield.remove();
    cancelAnimationFrame(request);
    shots++;
    print?.remove();
    print = undefined;
    document.body.classList.remove("held");
    landed = leaving = false;
    chapter = 0;
    document.body.style.removeProperty("--home");
    if (world) {
      world.fit([], [0, 0]);
      Object.assign(world.state, { full: false, depth: 0, focus: 0 });
      world.sink();
      if (rehearsed) world.paint(); else canvas.style.visibility = "hidden";
    }
  }

  function swing(x, y, mouse) {
    const mallet = mouse && document.querySelector(".pointer");
    const tool = mallet || document.createElementNS("http://www.w3.org/2000/svg", "svg");
    if (!mallet) {
      tool.setAttribute("class", "mallet");
      tool.setAttribute("viewBox", "0 0 24 24");
      drawHammer(tool);
      /** @type {SVGElement} */ (tool).style.translate = `${x - 1}px ${y - 1}px`;
      document.body.append(tool);
    }
    const blow = tool.animate([
      { rotate: "0deg" }, { rotate: "52deg", offset: .34, easing: "cubic-bezier(.6,0,.9,.4)" },
      { rotate: "-14deg", offset: .56 }, { rotate: "0deg" },
    ], { duration: 220, easing: "ease-out" });
    if (!mallet) blow.onfinish = () => tool.remove();
  }

  function shake(force) {
    const frames = Array.from({ length: 7 }, (_, i) => {
      const left = force * (1 - i / 6) ** 1.5;
      return { transform: `translate(${(Math.random() - .5) * left}px, ${(Math.random() - .5) * left}px)` };
    });
    canvas.animate(frames, { duration: 190 + force * 6 });
  }

  async function strike(x, y, mouse) {
    if (mode !== "armed" || busy || !world) return;
    const mine = turn;
    busy = true;
    if (!hits) quiet = window.performance.now() + 1000;
    document.documentElement.classList.add("cracked");
    measure();
    if (!reduced.matches) {
      swing(x, y, mouse);
      const impact = new Promise(resolve => window.setTimeout(resolve, 118));
      try { await Promise.all([hits ? null : shoot(), impact]); } catch (error) { window.console.error(error); }
    }
    await sharp.catch(() => {});
    if (reduced.matches || !print || hits === 2) {
      quiet = 0;
      await ready;
    }
    if (mine !== turn || mode !== "armed") return;
    busy = false;
    if (reduced.matches || !print) return open(true);
    if (!hits) {
      canvas.style.visibility = "";
      world.state.clock = 0;
      const h = window.innerHeight;
      shards = [{ points: [[0, 0], [wide, 0], [wide, h], [0, h]], loose: false, start: 1e6 }];
    }
    hits++;
    quiet = Math.min(quiet, window.performance.now() + 60);
    const size = Math.max(.6, Math.min(1.35, Math.min(window.innerWidth, window.innerHeight) / 760));
    const all = Math.hypot(window.innerWidth, window.innerHeight);
    const force = [
      { reach: 240 * size, spokes: 9, rings: 3 }, { reach: 400 * size, spokes: 11, rings: 4 },
      { reach: all, spokes: 15, rings: 7 },
    ][hits - 1];
    shards = breakGlass(shards, [x, y], force);
    const { state } = world;
    const now = state.clock;
    for (const shard of shards) {
      const [cx, cy] = shardCentre(shard.points);
      const distance = Math.hypot(cx - x, cy - y);
      if (hits === 3) {
        shard.loose = true;
        if (shard.start > now) shard.start = now + .05 + distance / 5200 + Math.random() * .05;
      } else if (distance < 34 * hits * size && shard.start > now) shard.start = now + Math.random() * .12;
    }
    world.fit(shards, [x, y]);
    state.strain = 1;
    world.drip(x, y, 1.6);
    shake(6 + hits * 7);
    const blow = hits;
    if (!sound.muted()) listen().then(() => booth?.smash(blow));
    status.value = ["Cracked. Two more hits.", "Badly cracked. One more hit.", ""][hits - 1];
    if (hits === 3) open(false);
    else if (hits === 1) run();
  }

  /** @param {boolean} still Skip the flying glass. */
  function open(still) {
    if (!world) return;
    const { state } = world;
    scroll = window.scrollY;
    mode = "broken";
    blast = state.clock;
    // The browser saves the old scroll position with the entry it leaves.
    if (window.location.hash !== "#chrome") window.history.pushState({ metal: true }, "", "#chrome");
    window.history.scrollRestoration = "manual";
    shield.remove();
    hammer.setAttribute("aria-pressed", "false");
    hammer.setAttribute("aria-label", "Put the site back together");
    document.documentElement.classList.remove("cracked");
    hold();
    for (const part of page) part.hidden = true;
    side.hidden = false;
    document.body.classList.remove("dark");
    document.body.classList.add("broken");
    document.body.style.setProperty("--rise", `${-scroll}px`);
    window.scrollTo(0, 0);
    goal = 0;
    length = document.documentElement.scrollHeight;
    measure();
    state.full = true;
    silence = -1.05;
    grill?.enter();
    if (still) {
      shards = [];
      world.fit([], [0, 0]);
    }
    side.querySelector("h1")?.focus({ preventScroll: true });
    status.value = "The page shattered. You are on the metal side.";
    if (!sound.muted()) drop(1.05);
    if (still) {
      canvas.animate({ opacity: [0, 1] }, 200);
      develop();
    }
    run();
  }

  function mend() {
    if (mode !== "broken" || !world) return;
    booth?.stop();
    grill?.letGo();
    document.body.classList.remove("broken");
    side.hidden = true;
    for (const part of page) part.hidden = false;
    window.scrollTo(0, scroll);
    setBeats(beats);
    measure();
    hammer.setAttribute("aria-label", "Hammer");
    grown = world.state.focus;
    if (grown === 1 && !reduced.matches) return unveil();
    if (reduced.matches || !landed && !shards.length) return fade();
    mode = "mending";
    rewind = 0;
    if (landed) return run();
    for (const shard of shards) if (shard.start < blast) shard.start = blast + Math.random() * .2;
    world.fit(shards, [window.innerWidth / 2, window.innerHeight / 2]);
    run();
  }
  function fade() {
    mode = "fading";
    canvas.animate({ opacity: [1, 0] }, { duration: 200 }).onfinish = settle;
  }
  async function unveil() {
    mode = "fading";
    for (const glass of [canvas, print]) if (glass) Object.assign(glass.style, { position: "absolute", top: `${window.scrollY}px`, bottom: "auto" });
    const seen = [...document.images].filter(image => {
      const box = image.getBoundingClientRect();
      return box.width && box.bottom > 0 && box.top < window.innerHeight;
    });
    const late = new Promise(resolve => window.setTimeout(resolve, 400));
    await Promise.race([late, Promise.all(seen.map(image => image.decode().catch(() => {})))]);
    requestAnimationFrame(() => requestAnimationFrame(settle));
  }
  function settle() {
    if (!world) return;
    const strolled = leaving;
    canvas.removeAttribute("style");
    disarm();
    status.value = "The site is back together.";
    if (!strolled) hammer.focus({ preventScroll: true });
    visit();
  }

  function goBack() {
    if (window.history.state?.metal) return window.history.back();
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    window.history.scrollRestoration = "auto";
    mend();
  }

  function press() {
    if (mode === "whole") {
      arm();
      shield.focus({ preventScroll: true });
    } else if (mode === "armed") disarm();
    else if (mode === "broken") goBack();
  }
  side.querySelector(".repair")?.addEventListener("click", press);
  /** A mouse hits on the way down and a finger on a tap. Keyboards land around the middle. @param {HTMLElement} target @param {(x: number, y: number, mouse: boolean) => void} blow */
  function hittable(target, blow) {
    // Safari's clicks do not say which pointer made them.
    let finger = false;
    target.addEventListener("pointerdown", event => {
      finger = event.pointerType !== "mouse";
      if (event.pointerType === "mouse" && event.button === 0) blow(event.clientX, event.clientY, true);
    });
    target.addEventListener("click", event => {
      const box = target.getBoundingClientRect();
      const about = (from, size) => from + size * (.35 + Math.random() * .3);
      if (!event.detail) blow(about(box.x, box.width), about(box.y, box.height), false);
      else if (finger) blow(event.clientX, event.clientY, false);
    });
  }
  hittable(shield, strike);
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || mode !== "armed") return;
    disarm();
    hammer.focus({ preventScroll: true });
  });
  window.addEventListener("popstate", () => {
    if (window.location.hash === "#chrome") visit();
    else mend();
  });
  window.addEventListener("pointermove", event => {
    if (!world || mode !== "broken") return;
    const { pointer } = world;
    if (event.pointerType !== "mouse") pointer.px = -1e4;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (pointer.px < -1e3) { pointer.px = pointer.x; pointer.py = pointer.y; }
  });
  window.addEventListener("scroll", () => {
    if (mode === "broken" && reduced.matches) tick(0);
  }, { passive: true });
  let refit = 0;
  window.addEventListener("resize", () => {
    if (!world) return;
    window.clearTimeout(refit);
    refit = window.setTimeout(() => {
      if (!world) return;
      const moved = measure();
      // A phone's address bar resizes the window while its visitor picks a spot.
      if (mode === "armed" && !hits && !busy) {
        if (!reduced.matches) camera.load(height());
        return;
      }
      if (!moved) return;
      if (mode === "armed") disarm();
      shards = [];
      world.fit([], [0, 0]);
      if (mode === "broken") { develop(); run(); }
    }, 120);
  });
  document.addEventListener("visibilitychange", () => {
    run();
    if (document.hidden) booth?.stop();
    else if (mode === "broken" && !sound.muted()) booth?.start(.1);
  });
  reduced.addEventListener("change", run);
  canvas.addEventListener("webglcontextlost", close);
  sound.onchange = () => {
    if (mode === "armed" && !sound.muted()) listen();
    if (mode !== "broken") return;
    if (sound.muted()) booth?.stop();
    else drop(.05);
  };

  function visit() {
    if (mode !== "whole" || window.location.hash !== "#chrome" || hammer.hidden || !prepare()) return;
    if (rehearsed) return open(true);
    document.body.classList.add("dark");
    ready.then(visit);
  }
  if (prepare()) visit();
  return { press };
}
