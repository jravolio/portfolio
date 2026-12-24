/* global paintPointer, hammerSprite */
/** @param {ReturnType<typeof setupSounds>} sound */
function setupHammer(sound) {
  const hammer = /** @type {HTMLButtonElement} */ (document.querySelector("#hammer"));
  const page = /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll("main, footer, canvas"));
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

  for (const sign of ["pointerenter", "pointerdown", "focus"]) hammer.addEventListener(sign, () => { reach().then(sound.open).catch(() => {}); });
  let waiting = false;
  hammer.onclick = async () => {
    if (metal) return metal.press();
    if (waiting) return;
    waiting = true;
    hammer.setAttribute("aria-pressed", "true");
    sound.open();
    try { (await reach()).press(); } catch { hammer.setAttribute("aria-pressed", "false"); }
    waiting = false;
  };

  function visit() {
    if (metal || window.location.hash !== "#chrome") return;
    for (const part of page) part.hidden = true;
    document.body.classList.add("broken");
    reach().catch(() => {
      for (const part of page) part.hidden = false;
      document.body.classList.remove("broken");
    });
  }
  window.addEventListener("popstate", visit);
  visit();
}
