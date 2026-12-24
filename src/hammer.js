/* global paintPointer, hammerSprite */
/** @param {ReturnType<typeof setupSounds>} sound */
function setupHammer(sound) {
  const hammer = /** @type {HTMLButtonElement} */ (document.querySelector("#hammer"));
  if (!("WebGL2RenderingContext" in window)) return;
  hammer.hidden = false;
  /** @param {Element | null} svg */
  const drawHammer = svg => paintPointer(svg, hammerSprite);
  drawHammer(hammer.querySelector("svg"));

  /** @type {Map<string, Promise<any>>} */
  const parts = new Map();
  /** @param {string} name */
  function bring(name) {
    const part = parts.get(name) ?? new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = name + ".js";
      script.onload = () => resolve(/** @type {any} */ (window)[name]);
      script.onerror = () => {
        parts.delete(name);
        script.remove();
        reject(new Error(script.src + " did not load"));
      };
      document.head.append(script);
    });
    parts.set(name, part);
    return part;
  }
  /** @type {ReturnType<typeof setupMetal> | undefined} */
  let metal;
  const reach = async () => {
    const open = await bring("metal");
    return metal ??= open(sound, drawHammer, () => bring("song"));
  };

  for (const sign of ["pointerenter", "pointerdown", "focus"]) hammer.addEventListener(sign, () => { reach().then(() => { if (hammer.matches(":hover")) sound.open(); }).catch(() => {}); });
  let waiting = false;
  /** @param {boolean} on */
  function wait(on) {
    waiting = on;
    hammer.setAttribute("aria-pressed", String(on));
  }
  hammer.onclick = async () => {
    if (document.body.classList.contains("dark")) return leave();
    if (metal) return metal.press();
    wait(!waiting);
    if (!waiting) return;
    sound.open();
    const side = await reach().catch(() => {});
    if (!waiting) return;
    wait(false);
    side?.press();
  };
  document.addEventListener("keydown", event => { if (event.key === "Escape" && waiting) wait(false); });

  function leave() {
    if (window.history.state?.metal) return window.history.back();
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    visit();
  }
  function visit() {
    const away = !metal && window.location.hash === "#chrome";
    document.body.classList.toggle("dark", away);
    if (away) reach().catch(() => document.body.classList.remove("dark"));
  }
  window.addEventListener("popstate", visit);
  visit();
}
