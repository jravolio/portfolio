/* global brushes, layer, etch, noise */

const outline = "#141329";
const throat = "#eaf291";
const mint = "#a9e967";

function tailorHat() {
  const c = layer(180, 118);
  const { path, line, oval, ramp, box } = brushes(c);
  c.lineJoin = "round";
  const seam = "#9475b9";
  const cloth = ramp(57, 78, 101, 9, "#251d4a", "#493273", "#745298", "#3f306e");
  // The turned-up far edge of the brim catches light from the phosphor.
  path("M18 98Q20 88 57 73L114 45Q149 28 166 38Q178 48 137 70L82 95Q25 123 18 98Z",
    ramp(68, 96, 143, 43, "#281837", "#130e29", "#382453", "#56734e"), outline, 2);
  path("M14 68Q22 31 69 12Q83 5 98 15L133 42L66 82Q58 63 58 38Q31 41 14 68Z", cloth, outline, 2);
  path("M16 65Q25 38 60 32Q53 28 50 20Q62 31 79 32L59 38Q31 41 16 65Z", "#271d4c");
  path("M68 13Q85 4 100 18L127 39L104 44Q94 29 68 13Z", "#654583");
  path("M58 34Q66 39 69 68L61 70ZM72 57Q81 47 94 48L78 43Z", "#382256");
  line("M22 48Q40 22 75 13L86 12L96 16", "#b799c4");
  line("M52 24L61 30L66 30M19 54L26 48M73 33L77 38L83 38", seam);
  path("M55 59Q84 54 113 29L125 36Q95 42 57 74Z",
    ramp(82, 45, 93, 64, "#90354f", "#983752", "#54203b"), outline);
  line("M57 60Q86 53 114 30", "#ffae58", 1.4);
  line("M59 71Q82 51 119 35", "#e78044");
  path("M83 47L91 41L98 50L89 57ZM87 47L91 45L94 50L90 53Z", "#ffca62", "#652944");
  path("M18 99Q19 89 44 79Q86 43 135 36Q164 30 168 41Q153 37 128 53Q105 67 83 86Q51 113 23 105Z",
    ramp(81, 57, 97, 82, "#7b5899", "#544083", "#2f2456"), outline, 2);
  path("M22 98Q38 101 66 82L95 58L114 51Q87 76 72 88Q37 109 22 98Z", "#392757");
  line("M21 94Q54 69 68 61Q101 42 142 36L159 36", "#9472be", 1.5);
  line("M30 105Q55 105 85 81Q144 32 166 41", "#c597d7", 1.5);
  line("M105 64Q149 33 166 41", "#dbec8a", 2);
  line("M32 89L41 87L53 79M59 76L71 67M147 38L160 37", "#ae85bd");
  const star = (x, y, scale, angle) => {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(scale, scale);
    path("M0 -8L2 -2L8 -2L3 1L5 7L0 3L-6 7L-3 1L-8 -3L-2 -2Z",
      ramp(-3, -6, 3, 5, "#ffeb8a", "#ed9039", "#bd4532"), "#622e44");
    line("M-5 -2L-1 -2L0 -6", "#ffe394");
    c.restore();
  };
  star(48, 31, .75, .3);
  star(76, 24, .93, -.28);
  star(49, 88, .75, -.15);
  path("M92 16Q88 29 105 26Q102 34 92 31Q81 26 92 16Z", "#ffbd4f", "#683355");
  line("M90 19Q86 26 95 30", "#fff19b");
  path("M72 66Q71 74 82 71Q70 81 67 72Z", "#ffad4a");
  line("M15 66L13 73", "#ffbe5e");
  oval(13, 74, 2.5, 3, "#e88042", outline);
  box(12, 72, 1, 2, "#ffef99");
  etch(c);
  return c.canvas;
}

function makeFrog() {
  const c = layer(180, 202);
  const { path, line, oval, ramp, box } = brushes(c);
  c.lineJoin = "round";
  const skin = ramp(49, 134, 119, 115, "#20404d", "#28604c", "#438549", "#81b940");
  path("M64 87Q89 71 113 86Q137 105 115 147Q103 167 72 157Q38 148 53 113Z", skin, outline, 2);
  path("M92 102L118 96Q138 106 120 137L116 147L103 153Q113 139 98 124Z",
    ramp(125, 109, 96, 144, throat, "#bdbd56", "#48713c"), "#335539");
  path("M49 138Q44 120 63 101L73 97Q71 109 62 117L59 131Z", "#183c43");
  path("M65 119Q70 109 86 109L74 112Z", "#759a48");
  line("M49 133Q51 104 76 91", "#669675");
  for (let i = 0; i < 61; i++) {
    const x = 58 + 28 * noise(i + 70), y = 100 + 43 * noise(i + 190);
    const r = 1 + noise(457 + i) * 2;
    oval(x + (125 - y) * .19, y, r, r * .8, i % 4 === 0 ? "#689e45" : "#255b42");
  }

  // Folded hind leg, heel and the three toes resting over the stool.
  path("M56 148C54 127 77 115 89 124C104 136 101 153 94 161L115 175L99 179L68 163Q53 160 56 148Z",
    ramp(68, 119, 85, 167, "#86b849", "#43853e", "#215345", "#143540"), outline, 2);
  path("M58 145Q66 121 82 125Q92 126 95 141Q90 135 82 134Q75 134 72 140Z", "#579b40");
  line("M60 138Q79 110 94 136L96 144", "#a9d655", 1.6);
  line("M60 151Q68 161 89 149Q98 139 91 136M89 151L79 155L96 156", "#1a3840", 1.4);
  for (const [x, y, s] of [[77, 131, 3], [87, 136, 2], [70, 141, 2], [75, 145, 1], [67, 135, 1], [81, 141, 1]]) {
    oval(x, y, s, s * .75, "#326446");
    box(x, y - s, s, 1, "#9ac554");
  }
  path("M77 158Q81 154 92 155L110 163Q122 165 125 170Q124 173 121 172L111 169Q124 176 120 179Q117 181 114 178L105 172Q116 181 109 182L89 170Q73 167 77 158Z",
    ramp(104, 158, 95, 175, "#77ae4c", "#275544"), outline, 1.6);
  line("M83 157L103 164L117 166M98 167L118 176M93 170L109 180", "#88b952");
  etch(c);
  return c.canvas;
}

function frogFace(c, t) {
  const { path, line, oval, ramp, box, glow } = brushes(c);
  c.lineJoin = "round";
  // Far eye and crown of the muzzle.
  oval(132, 75, 10, 14, "#80ad3c", outline, 2);
  oval(134, 75, 7, 10, "#e0b13f", "#416b35");
  oval(138, 76, 3, 7, "#17152c");
  path("M65 95Q71 79 100 69Q120 64 132 78Q146 79 153 91Q157 99 142 105Q138 115 119 119L99 111L89 104L69 106Z",
    ramp(81, 115, 137, 78, "#24604b", "#46933e", "#90c641", "#cdf067"), outline, 1.7);
  path("M98 98Q112 105 134 100L152 95Q151 101 137 105Q133 116 118 117L102 110Z",
    ramp(117, 99, 114, 118, "#fffaab", "#e4e67e", "#9aa341"));
  line("M95 96Q103 108 126 102L153 95", "#2c2932", 1.6);
  line("M101 99Q108 105 124 101L149 94", "#d0f262", 1);
  line("M134 79Q148 83 153 93L151 97", "#eeffa3", 1.6);
  line("M137 88L140 86L142 87", "#3b562e", 1.4);
  box(145, 85, 2, 1, "#728e32");
  oval(92, 96, 9, 8, "#4e9642", "#2b6b46", 1.3);
  oval(94, 95, 4, 5, "#70b541");
  path("M92 101L95 98L104 105L97 106Z", "#42813e");
  for (const [x, y] of [[84, 89], [80, 94], [77, 102], [89, 107], [99, 87], [136, 92], [140, 90], [132, 91]]) {
    oval(x, y, 1.6, 1.2, "#377940");
  }
  oval(115, 77, 18, 19, "#396532", outline, 2);
  oval(116, 77, 17, 18, ramp(101, 67, 129, 85, "#58893c", "#b6dd4e", "#84bd3e"));
  line("M102 66Q112 53 124 63L131 70", "#dcf481", 2);
  const blink = Math.min(1, Math.abs(t % 4.7 - 3.2) * 10, Math.abs(t % 9.4 - 3.5) * 12);
  c.save();
  c.translate(118, 77);
  c.scale(1, .05 + blink * .95);
  oval(0, 0, 12.5, 14, "#221f20", "#496226", 2);
  oval(0, 0, 11, 12, ramp(-6, -7, 4, 12, "#ffd350", "#fff07c", "#d98a20"));
  const look = t % 4.7 < 3.2 ? 1 : -1;
  oval(3 + look, 0, 6.3, 9.4, "#191932");
  oval(4 + look, -.5, 5, 7, "#090d20");
  oval(6 + look, -5, 2.8, 3.1, "#ffffdc");
  box(1 + look, -2, 2, 2, "#fff5b3");
  box(-4, 9, 4, 1, "#fffbad");
  c.restore();
  glow(144, 95, 32, "#acff561c");
}

function typing(c, t, near) {
  const { path, line, oval, ramp } = brushes(c);
  const y = Math.round(1.65 * Math.sin(t * 10 + (near ? 0 : Math.PI)) * (Math.cos(t * 2) > -.65 ? 1 : .15));
  const limb = ramp(114, 118, 110, 142, mint, "#76ab36", "#388146", "#284d3e");
  c.save();
  if (near) {
    path(`M87 111Q93 105 100 113L112 131Q122 138 144 ${134 + y}L148 ${142 + y}Q119 151 105 145Q89 133 87 121Z`, limb, outline, 1.8);
    line(`M94 111Q100 111 112 131Q123 138 143 ${134 + y}`, "#c4eb5f", 1.5);
    line("M89 119Q92 116 96 116M94 127L98 127M110 140L115 141", "#417234", 2);
    c.translate(142, 135 + y);
  } else {
    path(`M125 110L146 ${122 + y}L162 ${124 + y}L163 ${130 + y}L144 ${132 + y}L118 122Z`, limb, outline, 1.8);
    line(`M129 113L145 ${123 + y}L161 ${124 + y}`, "#d8f56e", 1.5);
    c.translate(158, 125 + y);
  }
  path("M-3 0L6 -3L13 -1L14 5L5 8L-3 7Z", "#89bd46", outline, 1.4);
  for (let i = 0; i < 3; i++) {
    const x = 20 - i * 3, lift = Math.round(Math.sin(t * 10 + i) * 1.3);
    const v = i * 3 + lift;
    const d = `M${9 - i * 2} ${i * 3 - 1}Q${x - 3} ${v - 3} ${x} ${v + 3}`;
    line(d, outline, 4.5);
    line(d, near ? "#acd957" : "#c0db58", 2.4);
    oval(x, v + 3, 2, 1.6, "#b8e369", outline);
  }
  c.restore();
}

function drawFrog(c, frog, hat, t) {
  const breath = Math.round(1.35 * Math.sin(t * 1.8));
  typing(c, t, false);
  c.drawImage(frog, 0, 0);
  c.save();
  c.translate(0, breath);
  c.drawImage(hat, 0, Math.round(Math.sin(t * 1.8 - .6)));
  frogFace(c, t);
  c.restore();
  typing(c, t, true);
}
