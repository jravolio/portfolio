import { readFileSync } from "node:fs";
import { CARDS, SITE, formatPeriod } from "../src/data/resume.ts";

const source = path => readFileSync(new URL("../src/" + path, import.meta.url), "utf8");
const data = (file, type) => "data:" + type + ";base64," +
  readFileSync(new URL("../src/assets/" + file, import.meta.url)).toString("base64");

const employerId = org => org.toLowerCase().replace(".", "");

function project(id, name, url, note) {
  return `<a class="project" href="${url}" aria-label="${name}" aria-describedby="${id}-note" data-command="${name.toUpperCase()}">${name}<span class="preview" hidden>
    <img src="${data(id + ".webp", "image/webp")}" width="656" height="282" alt="">
    <span class="caption" id="${id}-note">${note}</span>
    <span class="visit" aria-hidden="true">Visit ${name} ↗</span>
  </span></a>`;
}

const illustration = {
  seat: ["sock", 4.32],
  chronicler: ["recap", 3.2],
  courier: ["orchard", 3.6],
  artificer: ["relay", 3],
  watchman: ["signal", 2.4],
};

function plane(name, depth = 0, width = 104) {
  const png = readFileSync(new URL("../src/assets/atlas/" + name + ".png", import.meta.url));
  // The PNG header stores the strip width at byte 16.
  const frames = png.readUInt32BE(16) / width;
  return `<span class="plane" style="--depth:${depth}px;--frames:${frames}"><img alt="" src="data:image/png;base64,${png.toString("base64")}"></span>`;
}

function animatedIcon(name, seconds, depths = [0]) {
  const layers = depths.map((depth, i) => plane(name + (i ? "-" + i : ""), depth));
  return `<span class="strip" aria-hidden="true" style="--loop:${seconds}s">${layers.join("")}</span>`;
}

function banner(id, text, icon) {
  const letters = [...text].map((letter, i) => `<i style="--i:${i}">${letter}</i>`).join("");
  return `<h2 class="banner" id="${id}">
      ${icon}
      <span class="sr">${text}</span>
      <span class="wave" aria-hidden="true">${letters}</span>
      ${icon}
    </h2>`;
}

function badges() {
  // An 88 by 31 button wall. The label repeats the lettering before it names the destination.
  const wall = [
    ["rollsummary", 2, SITE.projectName, SITE.product],
    ["scout", 3, SITE.workProduct, SITE.scoutUrl],
    ["sockpuppet", 3, CARDS[0].roles[0].org, SITE.companyUrl],
    ["github", 2.6, "my code on\u00a0GitHub", SITE.github],
    ["frog", 2.4, "frog inside", "#top", "back to top"],
    ["master", 1.6, "roll for initiative", "#" + employerId(SITE.projectName), SITE.projectName],
    ["rio", 3.2, "Rio", null, "open the postcard"],
    ["letter", .96, "you’ve got\u00a0me", "mailto:" + SITE.email, "send an email"],
  ];
  return `<ul class="badges">${wall.map(([id, seconds, text, url, action]) => {
    const inside = `${plane("badge-" + id, 0, 88)}<span>${text}</span>`;
    const attributes = `id="badge-${id}" style="--loop:${seconds}s"${action ? ` aria-label="${text}, ${action}"` : ""}`;
    return `<li>${url ? `<a class="badge" href="${url}" ${attributes}>${inside}</a>`
      : `<button type="button" class="badge city" aria-haspopup="dialog" ${attributes}>${inside}</button>`}</li>`;
  }).join("\n")}</ul>`;
}

function lately() {
  const profile = "https://x.com/" + SITE.xHandle;
  const posts = JSON.parse(source("data/posts.json"));
  const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  const escape = text => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  function card(post) {
    const { id, media } = post;
    const preview = media && data("posts/" + id + "." + media.format, "image/" + media.format);
    return `<li><a class="post-card" href="${profile}/status/${id}" data-command="READ POST">
      <span class="post-title">
        <span class="post-avatar" aria-hidden="true"></span>
        <span><strong>${SITE.displayName.split(" ")[0]} says…</strong>@${SITE.xHandle}</span>
        <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
          <path d="M18.9 2H22l-7.5 8.6L23.4 22h-7l-5.5-7.1L4.7 22H1.5l8-9.2L1 2h7.2l5 6.6L18.9 2ZM17.5 20h2.1L7.1 3.9H5L17.5 20Z"/>
        </svg>
        <span class="launch" aria-hidden="true">↗</span>
      </span>
      <span class="post-body">
        <span class="post-text" dir="auto">${escape(post.text)}</span>
        <span class="post-media"${preview ? "" : " hidden"}>
${preview ? `          <img alt="${escape(media.alt)}" src="${preview}">` : ""}
          <span class="post-video"${media?.video ? "" : " hidden"}>${media?.duration || "Video"}</span>
        </span>
        <span class="post-meta">
          <time datetime="${post.date}">${date.format(new Date(post.date))}</time>
          <span>View on X ↗</span>
        </span>
      </span>
    </a></li>`;
  }
  return `<section id="lately" aria-labelledby="latest-heading">
    ${banner("latest-heading", "What I’ve been doing lately", animatedIcon("recap", 3.2))}
    <div class="dispatch" id="radio">
      <span class="strip" aria-hidden="true">${plane("radio")}${plane("radio-idle")}</span>
      <h3>Listening now</h3>
      <div class="record">
        <p id="listener" role="status">Spotify is offline here.</p>
        <a id="spotify" href="https://open.spotify.com/" data-command="SPOTIFY">
          <img alt="Spotify" width="92" height="25" src="${data("spotify-white.svg", "image/svg+xml")}">
        </a>
      </div>
    </div>
    <div class="dispatch" id="bulletin">
      ${animatedIcon("mailbox", 3.6)}
      <h3>Latest on X <a id="profile" href="${profile}" data-command="READ X">@${SITE.xHandle} ↗</a></h3>
      <ol id="posts">${posts.map(card).join("")}</ol>
    </div>
  </section>`;
}

function experience(card) {
  const org = card.roles[0].org;
  const roles = card.roles.map(role => `<p class="role">
    <strong>${role.title.replaceAll("&", "&amp;")}</strong>
    <span>${role.terms}</span>
    <span class="dates">${formatPeriod(role.start, role.end)}</span>
  </p>`).join("\n");
  const entries = card.deeds.map(({ topic, items }) => `<h4>${topic}</h4>
    ${items.map(item => `<p>${item}</p>`).join("\n")}`).join("\n");
  return `<article id="${employerId(org)}" aria-labelledby="${card.id}-name">
    ${animatedIcon(...illustration[card.id])}
    <h3 id="${card.id}-name">${org}${card === CARDS[0] ? `<span class="new" aria-hidden="true">${plane("new", 0, 37)}</span>` : ""}</h3>
    <div class="record">
      ${roles}
      <p class="story">${card.lede}</p>
      <details>
        <summary><span class="folder" aria-hidden="true"></span><span class="closed">Open</span><span class="opened">Close</span> work log<span class="sr"> for ${org}</span></summary>
        ${entries}
        <h4>Tools</h4>
        <p>${card.stack.join(", ")}</p>
      </details>
    </div>
  </article>`;
}

/** What the hammer lets out. The canvas draws the mouth, and these buttons sit over its teeth. */
function metalSide() {
  const { title, hint, legend, fresh, bare, repair } = SITE.metal;
  const teeth = Array.from({ length: 32 }, () => '<button type="button" data-cursor="hammer"></button>').join("");
  return `<section id="chrome" aria-label="The metal side" hidden>
    <h1 class="sr" tabindex="-1">${title}</h1>
    <div class="grill" role="group" aria-label="Drum machine">${teeth}</div>
    <div class="jaw" role="slider" tabindex="0" aria-label="Jaw" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50"></div>
    <div class="liner">
      <p>${hint}</p>
      <p>${Object.entries(legend).map(([metal, sound]) => `<span><b class="${metal}">${metal[0].toUpperCase() + metal.slice(1)}</b> ${sound}.</span>`).join(" ")}</p>
    </div>
    <div class="tools"><button type="button">${fresh}</button> <button type="button">${bare}</button></div>
    <button type="button" class="repair">${repair}</button>
  </section>`;
}

export function sides() {
  const metal = ["fracture", "snapshot", "shaders", "mouth-shaders", "record-shaders", "gl", "lettering", "drift", "vinyl", "record", "mouth", "beat", "grill", "world", "smash"]
    .map(name => source(`metal/${name}.js`)).join("\n");
  const type = { poster: data("archivo-poster.woff2", "font/woff2"), text: data("archivo-text.woff2", "font/woff2") };
  return {
    "metal.js": `(() => {
"use strict";
${metal}
window.metal = (sound, drawHammer, song) => setupMetal(sound, drawHammer, song, ${JSON.stringify(type)});
})();`,
    "song.js": `window.song = "${data("phonk-ish.mp3", "audio/mpeg")}";`,
  };
}

export function render() {
  const { name, title, displayName, city, hobby, countryCode, summary, url, email, github, linkedin } = SITE;
  const greeting = `Hey, I’m ${displayName.split(" ")[0]}!`;
  const news = `<span>${SITE.news.map(line => "*** " + line + " ").join("")}</span>`;
  const portraits = ["park", "castle", "river", "dinner"]
    .map((id, i) => `<img class="portrait" src="${data("julio-" + id + ".webp", "image/webp")}" alt=""${i ? " hidden" : ""}>`)
    .join("");
  const person = {
    "@context": "https://schema.org", "@type": "Person",
    name, url, jobTitle: title, description: summary, email: "mailto:" + email,
    address: { "@type": "PostalAddress", addressLocality: city, addressCountry: countryCode },
    sameAs: [github, linkedin], worksFor: { "@type": "Organization", name: CARDS[0].roles[0].org },
  };
  const styles = (source("style.css") + source("metal.css"))
    .replace("julio-x.jpg", data("julio-x.jpg", "image/jpeg"))
    .replace(/url\("([\w/-]+\.png)"\)/g, (_, file) => `url("${data(file, "image/png")}")`)
    .replace("vt323.woff2", data("vt323.woff2", "font/woff2"))
    .replace("jersey10.ttf", data("jersey10.ttf", "font/ttf"));
  const scene = ["art/pixels.js", "art/masthead.js", "art/desk.js", "art/frog.js",
    "art/hopper.js", "art/stars.js", "art/cursor.js", "sounds.js", "previews.js", "chat.js", "lately.js",
    "homepage.js", "night.js", "hammer.js"]
    .map(source).join("\n");
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#030310">
  <title>${name}, ${title}</title>
  <meta name="description" content="${summary}">
  <link rel="canonical" href="${url}">
  <link rel="icon" href="favicon.ico">
  <link rel="apple-touch-icon" href="apple-touch-icon.png">
  <meta property="og:title" content="${name}, ${title}">
  <meta property="og:description" content="${summary}">
  <meta property="og:url" content="${url}">
  <script type="application/ld+json">${JSON.stringify(person)}</script>
  <style>${styles}</style>
  <noscript><style>figure, .city, .parade { display: none }</style></noscript>
</head>
<body>
  <canvas aria-hidden="true"></canvas>
  <button id="hammer" type="button" aria-label="Hammer" aria-pressed="false" data-command="PUT IT DOWN" hidden>
    <svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" shape-rendering="crispEdges"></svg>
  </button>
  <output id="damage" class="sr"></output>
  <button id="sound" type="button" aria-label="Sound effects" aria-pressed="true" hidden>
    <svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" shape-rendering="crispEdges">
      <path fill="#211538" d="M1 8h4V6h3V4h3V2h3v20h-3v-2H8v-2H5v-2H1z"/>
      <path fill="#ad91df" d="M2 9h4V7h3V5h2V4h2v16h-2v-2H9v-1H6v-2H2z"/>
      <path fill="#fff3dc" d="M2 9h4V7h3V5h2V4h2v2h-2v2H9v2H7v1H2z"/>
      <path fill="#715794" d="M2 14h5v1h2v1h2v2h2v2h-2v-2H9v-1H6v-2H2zM6 11h1v3H6z"/>
      <path class="waves" fill="#ffe330" d="M15 8h2v2h-2zm2 2h2v4h-2zm-2 4h2v2h-2zm3-10h2v2h-2zm2 2h2v3h-2zm2 3h2v6h-2zm-2 6h2v3h-2zm-2 3h2v2h-2z"/>
      <path class="muted" fill="#ff8277" d="M15 8h2v2h-2zm6 0h2v2h-2zm-4 2h4v4h-4zm-2 4h2v2h-2zm6 0h2v2h-2z"/>
    </svg>
  </button>
  <main id="top">
    <header>
      <h1>
        <img id="nameplate" draggable="false" src="${data("julio-avolio.webp", "image/webp")}" alt="${displayName}" width="1320" height="416">
        <img id="candle" src="${data("skull.webp", "image/webp")}" alt="" hidden>
      </h1>
    </header>
    <p class="ticker" aria-hidden="true">${news}${news}</p>
    <div class="shift">
      <div class="intro">
        <h2 aria-label="${greeting}">
          <button type="button" class="chat" aria-label="Next message and photo" aria-describedby="chat-message" disabled>
            <span class="photo"><span class="crop">${portraits}</span></span>
            <span class="bubble">
              <span id="chat-message">${greeting}</span>
              <span class="typed" aria-hidden="true"></span>
            </span>
          </button>
        </h2>
        <p class="bio">${SITE.intro} for ${project("scout", SITE.workProduct, SITE.scoutUrl, SITE.scoutNote)} at ${project("sockpuppet", CARDS[0].roles[0].org, SITE.companyUrl, SITE.companyNote)}.</p>
        <p class="bio">${SITE.tabletop} That’s how ${project("rollsummary", SITE.projectName, SITE.product, SITE.projectNote)} started.</p>
      </div>
      <figure>
        <div class="studio" role="group" aria-label="A green frog in a wizard hat typing on a glowing computer">
          <button type="button" aria-label="Roll a d20" data-command="ROLL D20" hidden></button>
          <output></output>
        </div>
        <figcaption>The frog is my intern.</figcaption>
      </figure>
    </div>
    <nav class="planets" aria-label="Contact">
      <a href="${github}">${animatedIcon("code", 4.32, [-6, 9, 18])}GitHub</a>
      <a href="${linkedin}">${animatedIcon("network", 3.2, [-10, 0, 15, -10])}LinkedIn</a>
      <a href="mailto:${email}">${animatedIcon("letter", 0.96, [-14, 0, 11])}Email me</a>
    </nav>
    <section id="experience" aria-labelledby="history">
      ${banner("history", "Experience", animatedIcon("master", 3))}
      ${CARDS.filter(card => card.roles.length).map(experience).join("\n")}
    </section>
    ${lately()}
    <div class="parade" aria-hidden="true"></div>
    <p class="works">This page is always under construction</p>
  </main>
  <footer>
    <div class="planets signature">
      <a href="#${employerId(CARDS[0].roles[0].org)}" data-cursor="terminal">${animatedIcon("engineer", 3.6)}${title}</a>
      <a href="#${employerId(SITE.projectName)}" data-cursor="d20">${animatedIcon("master", 3)}${hobby}</a>
      <button type="button" class="city" aria-haspopup="dialog" data-cursor="rio">${animatedIcon("rio-world", 5.28)}${city}, ${countryCode}</button>
    </div>
    ${badges()}
    <div class="webring">
      <p>This site is in the Frog Ring</p>
      <a href="${SITE.scoutUrl}" aria-label="Previous site, ${SITE.workProduct}">&lt;&lt; Previous</a>
      <a id="random" href="${SITE.companyUrl}" aria-label="Random site">Random</a>
      <a href="${SITE.product}" aria-label="Next site, ${SITE.projectName}">Next &gt;&gt;</a>
    </div>
    <p class="counter" hidden>
      <span class="odometer" aria-hidden="true"></span>
      <span class="sr"></span>
      <span class="unit">people have stopped by</span>
    </p>
    <div class="papers" role="group" aria-labelledby="papers-label" hidden>
      <span id="papers-label">Wallpaper</span>
      ${["arcane", "dungeon", "pond", "space"].map((paper, i) =>
    `<button type="button" data-paper="${paper}" aria-label="${paper[0].toUpperCase() + paper.slice(1)}" aria-pressed="${!i}"></button>`).join("\n      ")}
    </div>
    <a class="back" href="#top">Back to top</a>
    <p><a class="source" href="${SITE.source}">View source on GitHub</a></p>
    <dialog aria-labelledby="postcard">
      <form method="dialog"><button aria-label="Close postcard">×</button></form>
      <h2 id="postcard">Greetings from ${city}!</h2>
      <p>It’s <time></time> here.</p>
    </dialog>
  </footer>
  ${metalSide()}
  <script type="module">${scene}
const sound = setupSounds("${data("mouse-click.wav", "audio/wav")}");
setupChat(${JSON.stringify(SITE.messages)});
setupHammer(sound);</script>
</body>
</html>`;
}
