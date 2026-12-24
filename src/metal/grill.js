/* global melody, cueAt, unravel, snap */
/** @typedef {NonNullable<ReturnType<typeof makeWorld>>} World */

const metals = ["bare", "chrome hat", "ice roll", "blood 808", "gold clap"];
// Sixteen above, sixteen below. 1 chrome, 2 ice, 3 blood, 4 gold.
const grills = [
  "1.1.112.1.1.112." + "3.....3.4..3..3.",
  "1.12.1.11.12.112" + "3..3....4.3..3.4",
  "2.1.2.1.2.1.2.11" + "3.3...3.4.....33",
  "1121112111211122" + "3...3.4...3.4.3.",
];

/**
 * The drum machine: 32 buttons over 32 teeth, and a jaw that moves with the beat.
 * @param {HTMLElement} side @param {World} world
 * @param {{swing: (x: number, y: number, mouse: boolean) => void, booth: () => ReturnType<typeof makeBooth> | undefined, still: () => boolean, say: (text: string) => void, redraw: () => void}} hands
 */
function makeGrill(side, world, hands) {
  const { pose, teeth, state } = world;
  const plate = /** @type {HTMLElement} */ (side.querySelector(".grill"));
  const buttons = [...plate.querySelectorAll("button")];
  const jaw = /** @type {HTMLElement} */ (side.querySelector(".jaw"));
  let tune = 0, brush = -1, last = -1, bite = 0, age = 0, spin = 0, steady = 0;
  /** @type {number | null} How far the visitor holds the jaw open, from 0 to 1. */
  let held = null;
  /** @type {number[]} Timers of teeth on their way out. */
  let falling = [];
  /** @type {Set<number>} Teeth that wait for the beat to reach them. */
  let waiting = new Set();

  function name(i) {
    return `Step ${i % 16 + 1}, ${i < 16 ? "top" : "bottom"}, ${metals[teeth[i].metal]}`;
  }
  /** @param {number} i @param {number} metal */
  function cap(i, metal) {
    const tooth = teeth[i];
    waiting.delete(i);
    if (tooth.metal) tooth.was = tooth.metal;
    if (metal && metal !== tooth.metal) tooth.pour = 0;
    tooth.metal = metal;
    tooth.heat = 1;
    if (hands.still()) Object.assign(tooth, { pour: metal ? 1 : 0, heat: 0 });
    else if (!metal || i < 16) world.drool(i);
    buttons[i].setAttribute("aria-label", name(i));
    const capped = teeth.filter(({ metal: on }) => on).length;
    pose.grin = capped / 32;
    pose.party = capped === 32 ? 1 : 0;
    if (capped === 32) hands.say("Full set.");
  }
  /** @param {string} pattern */
  function wear(pattern) {
    for (const timer of falling) window.clearTimeout(timer);
    [...pattern].forEach((metal, i) => {
      Object.assign(teeth[i], { metal: Number(metal) || 0, pour: hands.still() && Number(metal) ? 1 : 0, heat: 0 });
      buttons[i].setAttribute("aria-label", name(i));
    });
    waiting = new Set(hands.still() ? [] : teeth.keys());
    pose.party = 0;
    pose.grin = teeth.filter(({ metal }) => metal).length / 32;
  }
  // Each row starts with the metal it plays most.
  const after = i => {
    const order = i < 16 ? [0, 1, 2, 4, 3] : [0, 3, 4, 1, 2];
    return order[(order.indexOf(teeth[i].metal) + 1) % 5];
  };

  /** @param {number} i @param {number} metal */
  function hit(i, metal, x, y, mouse) {
    const still = hands.still();
    if (!still) hands.swing(x, y, mouse);
    window.setTimeout(() => {
      cap(i, metal);
      hands.booth()?.clank(i, metal);
      hands.booth()?.chop(i);
      hands.say(name(i));
      if (still) return hands.redraw();
      world.spark(x, y);
      world.drip(x, y, .8);
      world.splashAt(i);
      state.jolt = Math.min(1, state.jolt + .35);
      bite = Math.max(bite, .5);
    }, still ? 0 : 118);
  }
  const toothAt = event => buttons.indexOf(/** @type {HTMLButtonElement} */ (document.elementFromPoint(event.clientX, event.clientY)));
  let under = -1, over = -1;
  /** @type {(() => void) | undefined} */
  let tap;
  plate.addEventListener("pointerover", event => { over = event.pointerType === "mouse" ? buttons.indexOf(/** @type {HTMLButtonElement} */ (event.target)) : -1; });
  plate.addEventListener("pointerleave", () => { over = -1; });
  plate.addEventListener("pointerdown", event => {
    under = toothAt(event);
    if (under < 0 || event.button) return;
    brush = after(under);
    const { clientX, clientY } = event, [i, metal] = [under, brush];
    if (event.pointerType === "mouse") hit(i, metal, clientX, clientY, true);
    else tap = () => { tap = undefined; hit(i, metal, clientX, clientY, false); };
  });
  // Dragging caps every tooth on the way with the same metal.
  plate.addEventListener("pointermove", event => {
    if (brush < 0) return;
    const i = toothAt(event);
    if (i < 0 || i === under) return;
    tap?.();
    under = i;
    if (teeth[i].metal !== brush) hit(i, brush, event.clientX, event.clientY, event.pointerType === "mouse");
  });
  for (const end of ["pointerup", "pointercancel"]) window.addEventListener(end, () => {
    if (end === "pointerup") tap?.();
    tap = undefined;
    brush = -1;
    letGo();
  });
  plate.addEventListener("click", event => {
    const i = buttons.indexOf(/** @type {HTMLButtonElement} */ (event.target));
    if (event.detail || i < 0) return;
    const box = buttons[i].getBoundingClientRect();
    hit(i, after(i), box.x + box.width / 2, box.y + box.height / 2, false);
  });

  function hold(open) {
    held = Math.max(0, Math.min(1, open));
    jaw.setAttribute("aria-valuenow", String(Math.round(held * 100)));
    hands.booth()?.muffle(held);
    if (hands.still()) { pose.open = held * .34; hands.redraw(); }
  }
  function letGo() {
    if (held === null) return;
    held = null;
    hands.booth()?.muffle(1);
  }
  let from = 0, grabbed = 0;
  jaw.addEventListener("pointerdown", event => {
    jaw.setPointerCapture(event.pointerId);
    from = event.clientY;
    grabbed = pose.open / .34;
    hold(grabbed);
  });
  jaw.addEventListener("pointermove", event => {
    if (held !== null && jaw.hasPointerCapture(event.pointerId)) hold(grabbed + (event.clientY - from) / (world.unit() * .34));
  });
  jaw.addEventListener("keydown", event => {
    const way = { ArrowDown: .12, ArrowUp: -.12, ArrowRight: .12, ArrowLeft: -.12 }[event.key];
    if (!way) return;
    event.preventDefault();
    hold((held ?? pose.open / .34) + way);
  });
  jaw.addEventListener("blur", letGo);

  const [fresh, bare] = side.querySelectorAll(".tools button");
  fresh.addEventListener("click", () => {
    tune = (tune + 1) % grills.length;
    wear(grills[tune]);
    hands.say("New grill.");
    hands.redraw();
  });
  bare.addEventListener("click", () => {
    falling = [...teeth.keys()].filter(i => teeth[i].metal)
      .map(i => window.setTimeout(() => cap(i, 0), hands.still() ? 0 : Math.abs(i % 16 - 7.5) * 34));
    hands.booth()?.clank(24, 0);
    hands.say("Every tooth is bare.");
    if (hands.still()) window.setTimeout(hands.redraw);
  });

  /** One sixteenth. @param {number} index */
  function step(index) {
    const { column: at, piece } = cueAt(index, unravel(state.depth));
    let push = 0;
    if (state.depth > snap && piece !== null) teeth[piece].light = 1;
    for (const i of [at, at + 16]) {
      const tooth = teeth[i];
      tooth.light = 1;
      if (waiting.delete(i) && tooth.metal) tooth.heat = .7;
      push = Math.max(push, [0, .16, .24, 1, .66][tooth.metal]);
      if (tooth.metal === 2) pose.tremble = 1;
      if (tooth.metal === 3) {
        state.pulse = 1;
        state.jolt = Math.max(state.jolt, .4);
        pose.tongue = 1;
        world.drip((.3 + Math.random() * .4) * window.innerWidth, (Math.random() < .5 ? .12 : .9) * window.innerHeight, .5);
        if (Math.random() < .3) world.drool(Math.floor(Math.random() * 16));
      }
    }
    bite = Math.max(bite, push);
    if (index >= 16 && melody.has(index % 64)) spin += Math.random() < .5 ? 2.4 : -2.4;
  }

  const sizes = buttons.map(() => "");
  /** Lay the buttons over the teeth. */
  function place() {
    const boxes = world.boxes(), away = state.depth > .12;
    buttons.forEach((button, i) => {
      const [x, y, wide, tall, near, roll] = boxes[i];
      button.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${roll.toFixed(3)}rad)`;
      button.style.zIndex = String(Math.round(near * 20));
      const size = `${Math.round(wide)}px ${Math.round(tall)}px`;
      if (size === sizes[i]) return;
      sizes[i] = size;
      [button.style.width, button.style.height] = size.split(" ");
    });
    const [, low, , deep] = boxes[24];
    jaw.style.transform = `translateY(${(low + deep).toFixed(1)}px)`;
    if (jaw.hidden === away) return;
    jaw.hidden = away;
    side.classList.toggle("deep", away);
  }

  return {
    letGo, place,
    /** Close the mouth and let the next bar put the metal on. */
    enter() {
      wear([...teeth].some(({ metal }) => metal) ? teeth.map(({ metal }) => metal).join("") : grills[tune]);
      age = 0;
      last = -1;
      Object.assign(pose, { part: hands.still() ? 1 : 0, open: hands.still() ? .16 : 0 });
    },
    /** @param {number} dt @param {number} position Sixteenths since the beat began. */
    advance(dt, position) {
      if (hands.still()) return place();
      pose.beat = Math.max(0, position);
      age += dt;
      const now = Math.floor(position);
      if (now !== last && now >= 0) step(now);
      last = now;
      for (const i of waiting) teeth[i].pour = 0;
      if (over >= 0) teeth[over].light = Math.max(teeth[over].light, .45);
      const lips = Math.max(0, Math.min(1, (age - .95) / .85));
      pose.part = 1 - (1 - lips) ** 4;
      state.pulse *= Math.exp(-dt * 6.5);
      pose.tongue *= Math.exp(-dt * 4);
      pose.tremble *= Math.exp(-dt * 14);
      bite *= Math.exp(-dt * 7);
      // The jaw calms down under a pointer, so the lower teeth hold still to be hit.
      steady += ((plate.matches(":hover, :focus-within") ? 1 : 0) - steady) * (1 - Math.exp(-dt * 8));
      const wish = held === null ? pose.part * (.055 + bite * (.27 - .20 * steady)) : held * .34 + bite * .03;
      pose.open += (wish - pose.open) * (1 - Math.exp(-dt * (wish > pose.open ? 34 : 15)));
      spin += (-pose.swing * 60 - spin * 2.2) * dt;
      pose.swing += spin * dt;
      const { x, y } = world.pointer, seen = x > -1e3;
      const ease = 1 - Math.exp(-dt * 4);
      pose.lookX += ((seen ? (x / window.innerWidth - .5) * -.22 : 0) + Math.sin(state.time * .5) * .03 - pose.lookX) * ease;
      pose.lookY += ((seen ? (y / window.innerHeight - .5) * -.12 : 0) + state.pulse * .03 - pose.lookY) * ease;
      place();
    },
  };
}
