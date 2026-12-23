/* global makeTrail */
// The arrow tip is the origin of the 24 × 24 grid, including during a morph.
const inks = {
  k: "#110e21", w: "#fff8de", y: "#ffda79", o: "#ef9152",
  a: "#ece4ff", b: "#baa2ed", c: "#7862ae", d: "#443661",
  t: "#dec4a2", u: "#a08279", v: "#695467", f: "#263142",
  g: "#123d39", m: "#7fff87", l: "#cfffa5",
  r: "#e34735", s: "#a52641", h: "#651e3e",
  i: "#a5ebdf", e: "#56b9b2", p: "#317593", n: "#233b5c"
};

const arrow = [
  "kk",
  "kwk",
  "kwwk",
  "kwawk",
  "kwaawk",
  "kwaaawk",
  "kwaabawk",
  "kwabbbawk",
  "kwabbbbawk",
  "kwabbbbbawk",
  "kwabbcccccck",
  "kwabcbkkkkkk",
  "kwbkkabk",
  "kbk.kabk",
  "kk...kabk",
  ".....kwck",
  "......kk"
];

const wand = [
  ".....y",
  "....ywy",
  "...yywyy",
  "yywwwwwwyyy",
  ".yywwwyyyo",
  "..yywyyoo",
  "..oyyyookkk",
  "..oyyykkayk",
  "..ooyokkbyyk",
  "...oo..kkcckk",
  "....b...kkbbkk",
  "...bwb...kkaakk",
  "....b.....kkbbkk",
  "...........kkaakk",
  "............kkbbyk",
  ".............kkywwk",
  "..............kkook",
  "...............kkk"
];

const hammerSprite = [
  "..........kkkk",
  "........kkaaaak",
  ".......kaabbbbk",
  "......kwabccck",
  ".....kwaabccck",
  "....kwaabbcck",
  "..kkwaabbccdk",
  ".kwbbabbccdk",
  "kwwabcbccduvk",
  ".kaaacdcdktuvk",
  "..kaabdkk.ktuvk",
  "...kbbck...ktuvk",
  "....kcck....ktuvk",
  ".....kk......ktuvk",
  "..............ktusk",
  "...............kyosk",
  "................kyosk",
  ".................kyosk",
  "..................kyok",
  "...................kk"
];

const terminal = [
  "..kkkkkkkkkkkkkkkk",
  ".kwwwwwwwwwwwwwwttkk",
  "kwttttttttttttttuttutk",
  "kwuvvvvvvvvvvvvuttuvvk",
  "kwvkkkkkkkkkkkkvttuvvk",
  "kwvkgffffffffffkttuvvk",
  "kwvkglgggggggggkttuvdk",
  "kwvkggmggggggggkttuvvk",
  "kwvkgggmgggggggkttuvdk",
  "kwvkggmggggggggkttuvvk",
  "kwvkglgggmmmmggkttuvdk",
  "kwvkgggggggggggkttuvvk",
  "kwukkkkkkkkkkkkvttuvvk",
  "kwttwwwwwwwwwwttttuvvk",
  "kwuuuuttuuuummuttuvvk",
  ".kvvvvvvvvvvvvvvvvdk",
  "..kkkkkuttuuuvkkkkk",
  "....kuwwtttttuuvk",
  "...kuuuuvvvvvvvvdk",
  "....kkkkkkkkkkkkk"
];

const die = [
  ".........kkk",
  ".......kkywykk",
  ".....kkyroyorrkk",
  "...kkyrrroyorssskk",
  ".kkyrrrrroyossssshkk",
  ".koyyyyyyyyyyyyyyohk",
  "koryosssssssssssyrshk",
  "koyryhhhhhhhhhhhorshk",
  "koyrrohhhhhhhhhosssok",
  "kyrrryhhhhhhhhhosrrok",
  "kyrrsryhhhhhhhosrrrok",
  "korrssohhhhhhoohrrrok",
  "kossyyoohhhhhoossoook",
  ".kyyossryhhhosssooyk",
  ".koorrssohhhossssshk",
  "..korsssrohossshhhk",
  "...kksshsoyosshhkk",
  ".....kkhhhyhhhkk",
  ".......kksyskk",
  ".........kkk"
];

const digits = [
  "75557", "26227", "71747", "71717", "55711",
  "74717", "74757", "71122", "75757", "75717"
];

function rollDie() {
  const sprite = die.slice();
  const number = String(1 + Math.floor(Math.random() * 20));
  for (let y = 0; y < 5; y++) {
    const row = [...sprite[y + 7]];
    let x = number.length === 2 ? 7 : 9;
    for (const digit of number) {
      const bits = Number(digits[Number(digit)][y]);
      for (const mask of [4, 2, 1]) row[x++] = bits & mask ? "w" : "h";
      x++;
    }
    sprite[y + 7] = row.join("");
  }
  return sprite;
}

const rio = [
  "..............kkkk",
  ".............kiiepk",
  "...yyyy.....kiieppnk",
  "..ywwwwy....kieeppnk",
  ".ywwwwwwy..kieeeppnnk",
  ".ywwyyyyy..kieepppnnk",
  ".yyyyykkk.kieeepppnnk",
  "..yyokiepkkieepppnnnnk",
  "....kieepnieeeppnnnnnk",
  "...kieepppnnepppnnnnnk",
  "..kieepppnnnpppnnnddnkk",
  ".kiiepppnnnppnnnnddddnk",
  "kiegppnnnnnnnnnddddddddk",
  "kgggnnnnnngggggnnnnnnnnk",
  "kiiiiiieeeeeiiiiiiieeeek",
  ".keeeyeyyppppppeeeppppk",
  "...kppyypppeeepppppnk",
  ".....keeepppppnnnnk",
  "........kkkkkkkk"
];

// Reveal the bay from the waterline up, and the other sprites on a diagonal.
function morph(from, to, progress) {
  const mix = (a, b) => Math.round(a + (b - a) * progress);
  const height = mix(from.length, to.length);
  const rows = [];
  for (let y = 0; y < height; y++) {
    const pick = sprite => sprite[Math.round(y * (sprite.length - 1) / (height - 1))];
    const a = pick(from), b = pick(to);
    const start = mix(a.search(/[^.]/), b.search(/[^.]/));
    const end = mix(a.length, b.length);
    let row = ".".repeat(start);
    for (let x = start; x < end; x++) {
      const source = progress > (to === rio ? (height - 1 - y) / height : (x + y) / 48) ? b : a;
      const left = source.search(/[^.]/);
      const u = (x - start + .5) / (end - start);
      row += source[left + Math.floor(u * (source.length - left))];
    }
    rows.push(row);
  }
  return rows;
}

// Each facet keeps its own highlights as the same band of heat travels up it.
const metal = {
  w: [inks.w, "#ff9976", "#ffcb68", "#fff9b7", "#ffffff"],
  a: [inks.a, "#ec5546", "#ff9025", "#ffdd62", "#ffffcf"],
  b: [inks.b, "#c63236", "#f45b16", "#ffac21", "#ffe65f"],
  c: [inks.c, "#8c2036", "#cf3418", "#f25414", "#ff8630"],
};
const gradients = Object.entries(metal).map(([key, colors]) =>
  `<linearGradient id="metal-${key}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="9">` +
  colors.map((color, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${color}"/>`).join("") +
  "</linearGradient>"
).join("");

// Each column is a tongue of fire rising from the back edge of the arrow.
const flicker = [
  [3, 5, 9, 13, 8, 6, 8, 5, 3], [4, 8, 11, 8, 6, 9, 12, 6, 4],
  [5, 9, 6, 5, 8, 15, 9, 6, 3], [3, 5, 7, 9, 11, 8, 6, 4, 6],
];

function paintPointer(pointer, rows) {
  const paths = {};
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const color = row[x];
      let end = x + 1;
      while (row[end] === color) end++;
      if (color !== ".") {
        paths[color] = (paths[color] || "") + `M${x} ${y}h${end - x}v1H${x}Z`;
      }
      x = end;
    }
  });
  const layers = rows === arrow ? `<defs>${gradients}</defs><g></g>` : "";
  pointer.innerHTML = layers + Object.keys(paths).map(key => {
    const fill = rows === arrow && key in metal ? `url(#metal-${key})` : inks[key];
    return `<path fill="${fill}" d="${paths[key]}"/>`;
  }).join("");
  if (rows === wand) {
    pointer.insertAdjacentHTML("beforeend", '<path class="glint" opacity="0" fill="#fff5a8" d="M5 -6h1v4H5zM5 10h1v3H5zM-5 3h4v1h-4zM12 3h4v1h-4zM-2 -3h2v2h-2zM11 -3h2v2h-2zM-2 9h2v2h-2z"/>');
  }
}

function heatArrow(pointer, heat, tick) {
  // The tail is at y=15.5. At full heat the white end of the band reaches the tip.
  const front = 15.5 - heat * 24;
  for (const gradient of pointer.querySelectorAll("linearGradient")) {
    gradient.setAttribute("gradientTransform", `translate(0 ${front})`);
  }
  pointer.toggleAttribute("data-heat", heat > 0);
  const glow = Math.max(0, (heat - .4) / .6);
  pointer.style.filter = glow ? `drop-shadow(0 0 3px rgb(255 90 20 / ${glow * .54}))` : "";
  const flame = pointer.querySelector("g");
  if (!glow) {
    if (flame.firstChild) flame.replaceChildren();
    return;
  }
  const tips = flicker[tick % flicker.length];
  flame.innerHTML = ["#e13518", "#ff9221", "#ffed72"].map((color, i) => {
    let d = "";
    tips.forEach((size, x) => {
      const base = x + 2;
      // Each pixel ignites five rows behind the leading red edge.
      const ignition = (15.5 - base + 5) / 24;
      const h = Math.round(size * (heat - ignition) / (1 - ignition)) - i * 3;
      if (h > 0) d += `M${x + 3} ${base}v-${h}h1v${h}Z`;
    });
    return `<path fill="${color}" d="${d}"/>`;
  }).join("");
}

/** @param {EventTarget | null} target */
function actionTarget(target) {
  return target instanceof Element ? target.closest("a[href], button:enabled, summary") : null;
}

function setupCursor(fine, reduced, move) {
  const trail = document.createElement("div");
  trail.className = "trail";
  trail.setAttribute("aria-hidden", "true");
  const sample = makeTrail();
  const pointer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  pointer.setAttribute("class", "pointer");
  pointer.setAttribute("viewBox", "0 0 24 24");
  pointer.setAttribute("aria-hidden", "true");
  document.body.append(trail, pointer);

  const forced = matchMedia("(forced-colors: active)");
  const rest = { x: 0, y: 0, angle: 0, sx: 1, sy: 1 };
  let current = arrow, frame = 0, mode = "", pose = rest;
  let heat = 0, warmth = 0, tick = 0;
  const hide = () => {
    move(null);
    sample(null);
    trail.replaceChildren();
    cancelAnimationFrame(frame);
    document.body.classList.remove("pointing");
    heat = warmth = 0;
    pointer.removeAttribute("data-heat");
    pointer.style.filter = "";
    mode = "";
    pose = rest;
    current = arrow;
  };

  function change(next) {
    cancelAnimationFrame(frame);
    const from = current;
    const target = next === "d20" ? rollDie() : { terminal, rio, arrow, wand, hammer: hammerSprite }[next];
    const entering = next !== "arrow" && next !== "wand";
    const switchingWand = next === "wand" || mode === "wand";
    const duration = entering ? 270 : !mode ? 0 : switchingWand ? 100 : 145;
    const startPose = pose;
    const squish = next === "terminal" ? .72 : next === "rio" ? .52 : .2;
    mode = next;
    pointer.dataset.shape = next;
    const start = window.performance.now();
    function draw(now) {
      const t = duration && !reduced.matches ? Math.min(1, Math.max(0, (now - start) / duration)) : 1;
      const blend = Math.min(1, t / (entering ? .64 : 1));
      const progress = blend * blend * (3 - 2 * blend);
      // Wind up, then spring past the final shape as the last pixels fill in.
      const wind = entering && t < .46 ? Math.sin(Math.PI * t / .46) ** 2 : 0;
      const pop = entering && t > .46 && t < 1 ? Math.sin(Math.PI * (t - .46) / .54) ** 2 : 0;
      const settle = (a, b) => a + (b - a) * (1 - (1 - t) ** 3);
      const roll = next === "d20" && t < .76 ? Math.sin(Math.PI * t / .76) ** 2 : 0;
      pose = {
        x: settle(startPose.x, next === "wand" ? -5 : 0),
        y: settle(startPose.y, entering ? 12 : next === "wand" ? -3 : 0) + (next === "rio" ? 7 * wind - 4 * pop : 0),
        angle: settle(startPose.angle, 0) - 100 * roll + (next === "d20" ? 10 * pop : 0),
        sx: settle(startPose.sx, 1) + (next === "terminal" ? .18 : -.16) * wind + .12 * pop,
        sy: settle(startPose.sy, 1) * (1 - squish * wind + .18 * pop),
      };
      pointer.style.transform = `translate(${pose.x}px,${pose.y}px) rotate(${pose.angle}deg) scale(${pose.sx},${pose.sy})`;
      if (!duration || current !== target) {
        current = blend === 1 ? target : morph(from, target, progress);
        paintPointer(pointer, current);
        if (current === arrow) heatArrow(pointer, heat, tick);
        else if (pointer.hasAttribute("data-heat")) {
          pointer.removeAttribute("data-heat");
          pointer.style.filter = "";
        }
      }
      if (t < 1) frame = requestAnimationFrame(draw);
    }
    draw(start);
  }

  window.addEventListener("pointerdown", event => {
    if (event.button !== 0 || event.pointerType !== "mouse" || current !== wand || reduced.matches) return;
    pointer.querySelector(".glint")?.animate([
      { transform: "scale(.6)", opacity: 1 }, { transform: "scale(1.55)", opacity: 0 },
    ], { duration: 210, easing: "cubic-bezier(.2,.8,.3,1)" });
  });
  window.addEventListener("pointermove", e => {
    if (!fine.matches || forced.matches || e.pointerType !== "mouse") return hide();
    if (!reduced.matches) {
      move(e);
      const spark = sample(e, heat);
      if (spark) {
        const pixel = document.createElement("i");
        pixel.style.left = spark.x + "px";
        pixel.style.top = spark.y + "px";
        pixel.style.color = spark.color;
        pixel.onanimationend = () => pixel.remove();
        trail.append(pixel);
      }
    }
    const target = actionTarget(e.target);
    const next = target?.getAttribute("data-cursor") || (target ? "wand" : "arrow");
    if (!mode) document.body.classList.add("pointing");
    if (mode !== next) change(next);
    pointer.style.translate = `${Math.round(e.clientX) - 1}px ${Math.round(e.clientY) - 1}px`;
  });
  document.addEventListener("pointerleave", hide);
  document.addEventListener("pointercancel", hide);
  document.addEventListener("visibilitychange", hide);
  document.addEventListener("keydown", hide);
  window.addEventListener("blur", hide);
  window.addEventListener("scroll", hide);
  fine.addEventListener("change", hide);
  reduced.addEventListener("change", hide);
  forced.addEventListener("change", hide);

  return (contact, time, dt) => {
    const previous = heat;
    if (!mode || reduced.matches) heat = warmth = 0;
    else {
      // Carry the last flicker for up to 125 ms so a brief gap doesn't reverse the glow.
      warmth = Math.max(Math.sqrt(contact), warmth - dt * 8);
      heat = Math.max(0, Math.min(1, heat + dt * (warmth ? warmth * .9 : -.6)));
    }
    const phase = Math.floor(time * 12);
    if (current === arrow && (previous !== heat || (heat === 1 && tick !== phase))) {
      heatArrow(pointer, heat, phase);
    }
    tick = phase;
  };
}
