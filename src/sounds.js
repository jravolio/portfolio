/* global actionTarget */
/** @param {string} recording */
function setupSounds(recording) {
  const toggle = document.querySelector("#sound");
  const desk = {
    muted: () => true,
    onchange() { /* The metal side follows the speaker. */ },
    /** @returns {Promise<{context: AudioContext, out: AudioNode} | null>} */
    open: async () => null,
  };
  if (!(toggle instanceof window.HTMLButtonElement) || !window.AudioContext) return desk;

  const key = "star-atlas-muted";
  let muted = false;
  try { muted = window.localStorage.getItem(key) === "true"; } catch { /* Storage is optional. */ }
  toggle.setAttribute("aria-pressed", String(!muted));
  toggle.hidden = false;

  /** @type {AudioContext | undefined} */
  let audio;
  /** @type {Promise<AudioBuffer> | undefined} */
  let sample;
  /** @type {Set<AudioBufferSourceNode>} */
  const active = new Set();
  let pressedAt = 0;
  // The release starts 80 ms into the recording. A real mouse controls the gap.
  const release = .08;
  /** @type {Promise<unknown> | undefined} */
  let warmth;
  /** Chrome stops the page while a context opens the speakers. A silent player opens them without that. */
  const warm = () => warmth ??= new Promise(resolve => {
    const hush = new window.Audio(recording);
    hush.muted = true;
    hush.oncanplaythrough = () => hush.play().then(() => hush.pause(), () => {}).then(resolve);
    window.setTimeout(resolve, 1500);
  });
  const wake = async () => {
    if (!audio && "AudioSinkInfo" in window) await warm();
    const context = audio ??= new window.AudioContext({ latencyHint: "interactive" });
    if (context.state !== "running") await context.resume();
    return context;
  };
  desk.muted = () => muted;
  desk.open = async () => {
    if (muted) return null;
    try {
      const context = await wake();
      return { context, out: context.destination };
    } catch {
      return null;
    }
  };
  /** @type {Record<string, number>} */
  const calls = {};
  const play = async (part = "click") => {
    if (muted || document.hidden) return;
    const call = calls[part] = (calls[part] ?? 0) + 1;
    try {
      const context = await wake();
      sample ??= context.decodeAudioData(Uint8Array.from(window.atob(recording.split(",")[1]), c => c.charCodeAt(0)).buffer);
      const buffer = await sample;
      if (muted || document.hidden || call !== calls[part]) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      active.add(source);
      source.onended = () => active.delete(source);
      if (part === "down") {
        pressedAt = context.currentTime;
        source.start(pressedAt, 0, release);
      } else if (part === "up") {
        source.start(Math.max(pressedAt + .045, context.currentTime), release);
      } else source.start();
    } catch {
      muted = true;
      toggle.hidden = true;
    }
  };

  function silence() {
    for (const source of active) source.stop();
    active.clear();
  }
  toggle.onclick = () => {
    muted = !muted;
    toggle.setAttribute("aria-pressed", String(!muted));
    try { window.localStorage.setItem(key, String(muted)); } catch { /* Keep this visit's setting. */ }
    if (muted) silence();
    else play();
    desk.onchange();
  };
  document.addEventListener("visibilitychange", () => { if (document.hidden) silence(); });

  let mousePress = false;
  document.addEventListener("pointerdown", event => {
    const target = actionTarget(event.target);
    mousePress = event.pointerType === "mouse" && event.button === 0 && !!target && target !== toggle;
    if (mousePress) play("down");
  });
  document.addEventListener("pointerup", event => {
    if (mousePress && event.button === 0) play("up");
  });
  document.addEventListener("pointercancel", () => { mousePress = false; });
  // Wait for a completed tap so finger scrolling through the cards stays silent.
  document.addEventListener("click", event => {
    const target = actionTarget(event.target);
    if (target && target !== toggle && (!mousePress || !event.detail)) play();
    mousePress = false;
  });
  document.querySelector("dialog")?.addEventListener("cancel", () => play());
  return desk;
}
