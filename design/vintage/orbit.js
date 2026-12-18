const root = document.body;
const headline = document.querySelector("h2");
const hello = headline.textContent;
const clock = document.querySelector(".city time");
const time = new Intl.DateTimeFormat("en-US", {hour: "numeric", minute: "2-digit", timeZone: "America/Sao_Paulo"});
function tick() {
  clock.textContent = time.format(new Date());
  setTimeout(tick, 60000 - Date.now() % 60000);
}
tick();

let last;
function route() {
  const port = [...document.querySelectorAll(".ports a")].find(link => link.getAttribute("href") === location.hash);
  if (port) {
    root.dataset.view = location.hash.slice(1);
    headline.textContent = root.dataset.view === "about" ? hello : port.textContent.trim();
    last = port;
    headline.focus({preventScroll:true});
  } else {
    delete root.dataset.view;
    headline.textContent = hello;
    last?.focus({preventScroll:true});
  }
  window.scrollTo(0,0);
}
route();
window.addEventListener("hashchange", route);
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && root.dataset.view && !document.querySelector(".preview:not([hidden])")) {
    location.hash = "home";
  }
});
const result = document.querySelector("output");
const label = document.querySelector(".throw");
new MutationObserver(() => { label.textContent = result.textContent; })
  .observe(result, {childList:true});
