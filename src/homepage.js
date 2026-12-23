function setupHomepage() {
  const recall = key => {
    try { return window.localStorage.getItem(key); } catch { return null; }
  };
  const remember = (key, value) => {
    try { window.localStorage.setItem(key, value); } catch { /* Storage is optional. */ }
  };

  const picker = /** @type {HTMLElement} */ (document.querySelector(".papers"));
  const swatches = [...picker.querySelectorAll("button")];
  function hang(paper) {
    document.body.dataset.paper = paper;
    for (const swatch of swatches) swatch.setAttribute("aria-pressed", String(swatch.dataset.paper === paper));
  }
  const paperKey = "star-atlas-wallpaper";
  const saved = recall(paperKey);
  if (swatches.some(swatch => swatch.dataset.paper === saved)) hang(saved);
  for (const swatch of swatches) swatch.onclick = () => {
    hang(swatch.dataset.paper);
    remember(paperKey, swatch.dataset.paper);
  };
  picker.hidden = false;

  const ring = /** @type {NodeListOf<HTMLAnchorElement>} */ (document.querySelectorAll("a.project"));
  const random = /** @type {HTMLAnchorElement} */ (document.querySelector("#random"));
  random.href = ring[Math.floor(Math.random() * ring.length)].href;

  // Each browser adds one to the shared count, then only reads it.
  async function countVisit() {
    const counter = /** @type {HTMLElement} */ (document.querySelector(".counter"));
    const [odometer, total, unit] = counter.children;
    const visitKey = "star-atlas-counted";
    const response = await window.fetch("/api/visits", { method: recall(visitKey) ? "GET" : "POST" });
    const { visits } = await response.json();
    if (!visits) return;
    remember(visitKey, "true");
    odometer.replaceChildren(...[...String(visits).padStart(7, "0")].map((digit, i) => {
      const wheel = document.createElement("i");
      wheel.style.setProperty("--digit", digit);
      wheel.style.setProperty("--i", String(i));
      return wheel;
    }));
    total.textContent = visits.toLocaleString("en-US");
    if (visits === 1) unit.textContent = "person has stopped by";
    counter.hidden = false;
    // The wheels wait for someone to watch them turn.
    new window.IntersectionObserver(([entry], observer) => {
      if (!entry.isIntersecting) return;
      odometer.classList.add("rolling");
      observer.disconnect();
    }, { threshold: 1 }).observe(odometer);
  }
  if (window.location.protocol !== "file:") countVisit().catch(() => { /* A static host has no counter. */ });
}
setupHomepage();
