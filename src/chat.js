/** @param {string[]} messages */
function setupChat(messages) {
  const button = /** @type {HTMLButtonElement} */ (document.querySelector(".chat"));
  const message = /** @type {HTMLElement} */ (button.querySelector("#chat-message"));
  const typed = /** @type {HTMLElement} */ (button.querySelector(".typed"));
  const photos = button.querySelectorAll("img");
  const greeting = message.textContent;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let remaining = messages.slice();
  let photo = 0;
  let timer = 0;

  /** @param {() => void} then @param {number} ms */
  function wait(then, ms, missed = false) {
    timer = window.setTimeout(() => {
      const seen = button.offsetParent && !document.body.classList.contains("held");
      if (seen && !missed) then(); else wait(then, ms, !seen);
    }, missed ? 250 : ms);
  }

  function finish() {
    window.clearTimeout(timer);
    button.classList.remove("pressed", "typing");
    typed.textContent = "";
    if (!reduced.matches && !document.hidden) {
      wait(() => next(false), 6500 + Math.random() * 2500);
    }
  }

  function type(line) {
    window.clearTimeout(timer);
    message.textContent = line;
    if (reduced.matches || document.hidden) return finish();
    button.classList.add("typing");
    typed.textContent = line[0];
    let i = 0;
    function tick() {
      if (i === 0) button.classList.remove("pressed");
      i++;
      if (i >= line.length - 1) return finish();
      typed.textContent = line.slice(0, i + 1);
      const key = line[i];
      wait(tick, key === "…" ? 380 : /[,.]/.test(key) ? 210 : 48 + Math.random() * 55);
    }
    wait(tick, 110);
  }

  function next(clicked) {
    if (clicked) {
      photos[photo].hidden = true;
      photo = (photo + 1) % photos.length;
      photos[photo].hidden = false;
      button.classList.add("pressed");
    }
    // Let assistive technology read a whole requested line, never each keystroke.
    message.setAttribute("aria-live", clicked ? "polite" : "off");
    let line = greeting;
    if (remaining.length) {
      const index = Math.floor(Math.random() * remaining.length);
      line = remaining.splice(index, 1)[0];
    } else remaining = messages.slice();
    type(line);
  }

  button.disabled = false;
  button.onclick = () => next(true);
  reduced.addEventListener("change", finish);
  document.addEventListener("visibilitychange", finish);
  type(greeting);
}
