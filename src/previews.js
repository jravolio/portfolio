/** @type {HTMLElement | null} */
let preview = null;
let closeTimer = 0;

function hidePreview() {
  window.clearTimeout(closeTimer);
  if (preview) preview.hidden = true;
  preview = null;
}

const bio = document.querySelectorAll(".bio");
function positionPreview() {
  if (!preview || window.innerWidth > 800) return;
  const first = bio[0].getBoundingClientRect().top;
  const last = bio[bio.length - 1].getBoundingClientRect().bottom;
  const { innerHeight } = window;
  if (last < 0 || first > innerHeight) return hidePreview();
  const h = preview.offsetHeight;
  const above = first >= h + 16 || first > innerHeight - last;
  const top = above ? first - h - 8 : last + 8;
  preview.style.setProperty("--preview-origin", above ? "bottom" : "top");
  preview.style.setProperty("--preview-top", Math.max(8, Math.min(top, innerHeight - h - 8)) + "px");
}

for (const link of document.querySelectorAll("a.project")) {
  const card = link.querySelector("span.preview");
  if (!(link instanceof window.HTMLAnchorElement && card instanceof window.HTMLElement)) continue;
  const show = (touch = false) => {
    if (preview === card) return window.clearTimeout(closeTimer);
    card.classList.toggle("instant", !!preview);
    card.classList.toggle("touch", touch);
    hidePreview();
    preview = card;
    card.hidden = false;
    positionPreview();
  };

  link.onpointerenter = e => { if (e.pointerType === "mouse") show(); };
  link.onpointerleave = e => {
    // Let the pointer cross the gap between a name and its picture.
    if (e.pointerType === "mouse" && preview === card && !link.matches(":focus-visible")) {
      closeTimer = window.setTimeout(hidePreview, 190);
    }
  };
  link.onfocus = () => { if (link.matches(":focus-visible")) show(); };
  link.onblur = () => { if (preview === card) hidePreview(); };
  let touch = false;
  link.onpointerdown = e => { touch = e.pointerType === "touch"; };
  link.onclick = e => {
    if (touch && e.detail && card.hidden) {
      e.preventDefault();
      show(true);
    }
  };
}
document.addEventListener("keydown", e => { if (e.key === "Escape") hidePreview(); });
document.addEventListener("pointerdown", e => {
  if (preview && e.target instanceof Element && !preview.parentElement?.contains(e.target)) hidePreview();
});
window.addEventListener("pagehide", hidePreview);
window.addEventListener("resize", positionPreview);
window.addEventListener("scroll", positionPreview, { passive: true });
