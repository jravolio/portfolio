/* global brushes, layer, noise, etch */

function makeDesk() {
  const c = layer(300, 202);
  const { path, line, oval, ramp, box, glow } = brushes(c);
  const black = "#160e21", wood = "#552637", light = "#e99453";
  c.lineJoin = "round";

  // Oak boards and the stool behind the apprentice.
  path("M121 135L286 144L283 159L217 192L117 167Z", ramp(135, 155, 248, 168, "#281428", "#813731", "#321627"), black, 2);
  path("M205 176L220 180L217 200L203 198ZM253 159L266 156L266 184L252 190Z", "#35172a", black);
  path("M268 113L294 139L212 182L85 145L152 112Z", ramp(188, 118, 179, 177, "#602434", "#ab6241", "#622b39"), black, 2);
  path("M92 144L212 178L294 139L292 150L212 189L91 151Z", "#733331", black);
  line("M94 144L212 179L292 140M119 153L208 180M216 181L256 160", light, 1);
  line("M146 170L184 181M212 180V188M147 126L258 155M128 137L236 166M164 151L223 169", wood);
  for (let i = 0; i < 75; i++) {
    const x = 170 + noise(i) * 90, y = 124 + noise(i + 3) * 43;
    if (y + (x - 209) / 2 > 174) continue;
    line(`M${x} ${y}l${4 + noise(i) * 5} 2`, i % 2 ? "#1c0c234d" : "#ffd67454", .7);
  }
  path("M52 150L57 196H68L70 157M92 151L93 195H104L110 149", "#502434", black, 2);
  line("M59 161L63 190M100 166V186", "#99472e", 2);
  oval(82, 158, 44, 13, "#411c2b", black, 2);
  oval(82, 153, 44, 13, ramp(42, 153, 110, 160, "#a25737", "#532434", "#c97546"), black, 2);
  oval(85, 151, 38, 10, "#25142c");

  // A deep case, inset glass and the sloped lip below it.
  path("M152 114L155 43Q156 38 163 38L201 32L252 40L257 103L241 123L214 133L165 128Z",
    ramp(189, 30, 207, 123, "#fdd593", "#9d7261", "#584054", "#402139"), black, 2);
  path("M160 40L196 33L250 40L229 47Z", "#d8ac87");
  line("M162 39L197 33L249 40", "#ffe4a3");
  for (let x = 182; x < 220; x += 3) line(`M${x} ${37 + (x-182)*.1}l10 -2`, "#8f6557");
  for (let j = 0; j < 8; j++) line(`M237 ${57 + 3*j}l13 -5`, "#493046", 1.5);
  path("M153 43Q153 37 162 38L228 45Q234 45 234 53L239 121Q239 128 233 131L163 123Q156 121 156 116Z",
    ramp(155, 41, 211, 125, "#efd8a7", "#bfa781", "#a38a77", "#73525a"), "#6e4852", 1.5);
  line("M156 104L154 44L157 40L227 47", "#fcf3bd", 2);
  path("M162 50L226 55L230 115L164 109Z", "#724954", "#fff4b1");
  path("M167 54L224 58L228 112L166 107Z", "#192e2a", "#483044", 2);
  path("M171 54L219 59Q223 60 223 65L226 106Q226 110 221 110L172 105Q169 104 169 99L167 59Z",
    ramp(167, 64, 225, 86, "#125034", "#296942", "#103e2f"));
  glow(185, 87, 54, "#80ff584d");
  line("M157 111L233 118M163 119L215 125", "#e7c491");
  for (let i = 0; i < 12; i++) box(166 + 3 * i, 114 + i * .33, 1, 4, "#684855");
  box(219, 120, 10, 5, "#48304e");
  box(220, 120, 8, 3, "#b18f78");
  box(211, 120, 4, 2, "#a6f743");
  glow(212, 121, 6, "#c5ff5596");

  // The keyboard recedes along the same axis as the table.
  line("M198 134Q226 126 186 125Q168 120 161 136", black, 2);
  path("M121 137L154 123L222 137L220 144L192 160L121 144Z", "#775160", black, 2);
  path("M121 137L154 122L222 137L192 154Z", "#eac294", "#ffe6b4");
  path("M130 137L155 125L215 138L190 151Z", "#523247");
  for (let r = 0; r < 4; r++) {
    for (let i = 0; i < 11; i++) {
      const x = 154 - 5.2 * r + 5.27 * i;
      const y = 126 + 3 * r + i * 1.18;
      path(`M${x} ${y}l4 1 -3 2 -4 -1Z`, i === 10 && r === 2 ? "#e8624a" : "#efd19d");
    }
  }
  line("M148 139L170 144", "#ffe7b6", 2);

  for (let i = 0; i < 3; i++) {
    const x = [239, 234, 238][i], y = 125 - 11 * i;
    c.save();
    c.translate(x, y);
    c.rotate(.09 - .04 * i);
    const cover = ["#514170","#81374a","#54406c"][i];
    path("M0 0L42 1L53 -5L52 7L42 12L0 11Z", cover, black, 1.5);
    path("M1 0L13 -5H53L42 1Z", "#946551", black);
    path("M42 3L52 -3V5L42 10Z", "#db9861");
    line("M2 2H40M4 3V10M37 3V10", "#e89f5b");
    for (let j = 0; j < 11; j++) {
      box(9 + j * 2.2, 5, 1, 1 + Math.round(noise(i * 16 + j) * 3), "#ffc577");
    }
    c.restore();
  }
  oval(188, 168, 13, 3, "#3a1c29");
  etch(c);

  const die = layer(24, 24);
  const face = brushes(die);
  die.lineJoin = "round";
  face.path("M4 6L12 2L22 9L20 18L10 21L2 14Z", "#a22234", black, 2);
  face.path("M5 7L16 8L11 18ZM12 3L16 8L20 9Z", "#ef4e2e", "#ffba56");
  face.line("M3 14L6 7L12 3L20 9L19 16L11 19L3 14L16 8L19 16L5 7", "#ff8e47");
  etch(die);
  return { board: c.canvas, die: die.canvas };
}

function drawDesk(c, desk, t, prompt, roll) {
  const { glow, box } = brushes(c);
  const age = t - roll.start;
  const rolling = age < .45;
  c.drawImage(desk.board, 0, 0);
  c.save();
  c.translate(188, 162);
  if (rolling) {
    // The rebound has half the flight time and a quarter of the height.
    const u = age < .3 ? age / .3 : (age - .3) / .15;
    const height = age < .3 ? 22 : 5.5;
    c.translate(0, -Math.round(4 * height * u * (1 - u)));
    c.rotate(2 * Math.PI * (1 - (1 - age / .45) ** 2));
  }
  c.drawImage(desk.die, -12, -12);
  c.restore();
  if (roll.value === 20 && age >= .45 && age < 1.65) {
    const y = Math.round(25 - (age - .45) * 13);
    box(129, y, 4, 2, "#ff8b67");
    box(135, y, 4, 2, "#ff8b67");
    for (let i = 0; i < 6; i++) box(128 + i, y + 2 + i * 2, 12 - i * 2, 2, i < 4 ? "#fa4960" : "#b51f4c");
    box(130, y + 2, 2, 2, "#fff3dc");
  }
  c.save();
  c.transform(1, .1, .055, 1, 170, 56);
  for (let j = 0; j < 50; j += 2) box(0, j, 52, 1, "#07252f36");
  const typed = Math.floor(t * 5) + 77;
  const row = Math.floor(typed / 14);
  for (let i = 0; i < 10; i++) {
    const n = row + i;
    const indent = n % 5 === 0 ? 2 : 5 + n % 3 * 3;
    const cols = i === 9 ? typed % 14 : 4 + Math.floor(noise(n) * 9);
    for (let j = 0; j < cols; j++) {
      const k = n * 31 + j;
      const color = j < 3 ? "#b6ff74" : noise(k) > .82 ? "#ffdf7b" : "#7fdb74";
      const x = indent + j * 3, y = 4 + 4 * i;
      box(x, y, 1, 2, color);
      box(x + 1, y + (k % 2), 1, noise(k + 1) > .7 ? 2 : 1, color);
    }
    if (i === 9 && typed % 8 < 6) box(indent + 3 * cols, 4 + 4 * i, 2, 3, "#e4ffb1");
  }
  if (age < 2.8 && (!prompt || prompt === "ROLL D20")) {
    box(1, 4, 51, 42, "#002d26");
    c.textAlign = "center";
    c.fillStyle = "#bfff82";
    c.font = "12px VT323, monospace";
    c.fillText(rolling ? "ROLLING" : roll.value === 20 ? "CRIT!" : roll.value === 1 ? "OOPS!" : "D20", 26, 16);
    c.font = "30px VT323, monospace";
    c.fillStyle = roll.value === 20 ? "#ffdf7b" : "#e4ffb1";
    c.fillText(rolling ? "..." : String(roll.value), 26, 39);
  } else if (prompt) {
    box(1, 14, 51, 22, "#002d26");
    c.font = "bold 10px monospace";
    c.textAlign = "center";
    c.fillStyle = "#bfff82";
    c.fillText(prompt, 26, 28, 49);
  }
  c.restore();
  glow(169, 91, 48, "#aeff5333");
}
