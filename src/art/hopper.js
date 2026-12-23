/* global brushes, layer, etch, outline */
// The intern at travelling size, in the palette of the frog at the desk.

/** @param {"sit" | "low" | "air"} pose */
function drawHopper(pose) {
  const air = pose === "air";
  const ink = outline;
  const c = layer(108, 92);
  const { path, line, oval, ramp, box } = brushes(c);
  c.lineJoin = "round";
  c.lineCap = "round";
  c.translate(8, 8);
  const skin = ramp(26, 70, 62, 40, "#20404d", "#28604c", "#438549", "#81b940");
  const limb = ramp(30, 78, 40, 54, "#215345", "#43853e", "#86b849");
  const drop = pose === "low" ? 5 : 0;

  // Far legs sit a shade darker so the near pair reads first.
  if (air) {
    line("M34 60L18 70L6 67", ink, 7); line("M34 60L18 70L6 67", "#275544", 4);
    line("M58 60L70 70L78 67", ink, 6); line("M58 60L70 70L78 67", "#275544", 3);
  } else {
    line(`M60 62L63 77L70 78`, ink, 7); line(`M60 62L63 77L70 78`, "#275544", 4);
  }

  c.save();
  c.translate(0, drop);
  path("M20 66Q16 50 32 43Q50 38 62 47Q70 56 62 68Q50 76 32 74Q22 73 20 66Z", skin, ink, 2);
  path("M60 50Q69 57 61 68Q55 73 46 74Q58 62 54 52Z", ramp(64, 50, 48, 72, "#eaf291", "#bdbd56", "#48713c"), "#335539");
  line("M24 56Q28 46 42 44", "#669675", 1.4);
  for (const [x, y, r] of [[31, 52, 2], [38, 49, 1.5], [28, 59, 1.5], [36, 57, 1.2]]) oval(x, y, r, r * .8, "#255b42");
  // Muzzle and jaw.
  path("M40 44Q44 33 58 32Q66 33 70 38Q80 39 82 45Q82 50 76 52Q72 58 60 57Q46 56 40 50Z",
    ramp(44, 56, 74, 34, "#24604b", "#46933e", "#90c641", "#cdf067"), ink, 1.8);
  path("M56 51Q68 52 81 47Q80 52 75 53Q71 58 61 57Z", ramp(66, 50, 64, 58, "#fffaab", "#e4e67e", "#9aa341"));
  line("M52 49Q62 53 81 46.5", "#2c2932", 1.4);
  line("M70 39Q78 40 81 45", "#eeffa3", 1.3);
  box(76, 42, 2, 1, "#728e32");
  // Eyes.
  oval(69, 35, 5, 7, "#80ad3c", ink, 1.6);
  oval(59, 35, 9, 10, ramp(52, 30, 66, 40, "#58893c", "#b6dd4e", "#84bd3e"), ink, 1.8);
  oval(70, 35, 3.5, 5.5, "#e0b13f");
  oval(71.5, 35, 1.8, 4, "#17152c");
  oval(60, 35, 6.5, 7.5, ramp(56, 30, 63, 42, "#ffd350", "#fff07c", "#d98a20"), "#496226", 1.2);
  oval(62, 35, 3.4, 5, "#0d0d25");
  oval(63.5, 32, 1.6, 1.8, "#ffffdc");
  // The hat rides low over the brow and trails behind him.
  c.save();
  c.translate(0, { sit: 0, low: -2, air: -4 }[pose]);
  const cloth = ramp(34, 34, 58, 8, "#251d4a", "#493273", "#745298", "#3f306e");
  path("M41 28Q38 14 46 7Q34 6 25 15Q28 1 46 1Q58 2 66 22L64 28Z", cloth, ink, 1.8);
  path("M46 7Q36 6 27 13Q31 4 45 3Z", "#271d4c");
  line("M31 7Q38 2 48 3Q57 6 62 18", "#b799c4", 1.3);
  path("M41 28Q54 28 65 20L67 25Q55 34 42 33Z", ramp(42, 30, 66, 22, "#90354f", "#983752", "#54203b"), ink, 1);
  line("M42 29Q54 29 65 21.5", "#ffae58", 1.2);
  path("M22 36Q24 28 42 29Q58 28 72 18Q82 16 80 22Q70 32 52 35Q34 42 25 40Q21 39 22 36Z",
    ramp(44, 26, 52, 40, "#7b5899", "#544083", "#2f2456"), ink, 1.8);
  line("M25 35Q36 31 48 31Q62 28 76 19", "#c597d7", 1.3);
  path("M49 11l1.5 3 3.5 .3-2.6 2.3 .8 3.4-3.2-1.8-3.2 1.8 .8-3.4-2.6-2.3 3.5-.3z", "#ffeb8a", "#a5502f", .8);
  path("M55 21l1 2 2.3 .2-1.7 1.5 .5 2.3-2.1-1.2", "#ed9039");
  oval(25, 16, 2, 2.2, "#e88042", ink, 1);
  c.restore();
  c.restore();

  // Near hind leg, the part that does the work.
  if (air) {
    path("M22 62Q26 50 38 56Q42 64 32 68L16 74L20 66Z", limb, ink, 1.8);
    line("M20 71L6 78L-2 75M8 78L2 82", ink, 6.5);
    line("M20 71L6 78L-2 75M8 78L2 82", "#77ae4c", 3.5);
    line("M54 62L66 74L76 74", ink, 6.5);
    line("M54 62L66 74L76 74M70 74L75 79", "#89bd46", 3.5);
  } else {
    path(`M18 ${70 + drop * .4}Q16 ${54 + drop} 30 ${54 + drop}Q43 ${56 + drop} 41 ${68 + drop * .5}Q38 76 28 77Q19 77 18 70Z`, limb, ink, 1.8);
    line(`M21 ${66 + drop * .5}Q23 ${57 + drop} 32 ${57 + drop}`, "#a9d655", 1.5);
    path("M24 74Q34 72 46 77Q50 80 46 81L22 81Q17 79 24 74Z", ramp(30, 73, 32, 82, "#77ae4c", "#275544"), ink, 1.5);
    line("M36 78L45 79", "#a9d655", 1);
    line(`M54 ${64 + drop * .4}L57 78L66 80`, ink, 7);
    line(`M54 ${64 + drop * .4}L57 78L66 80M58 79L63 82`, "#89bd46", 4);
    line(`M54 ${65 + drop * .4}L57 76`, "#c4eb5f", 1.2);
  }
  etch(c);
  return c.canvas;
}

// Six interns cross the page nose to tail, each a beat behind the one in front.
function makeParade() {
  const sit = drawHopper("sit"), low = drawHopper("low"), air = drawHopper("air");
  /** @param {CanvasRenderingContext2D} view @param {{x:number,y:number,w:number,h:number}} path @param {number} time */
  return (view, path, time) => {
    const gap = 116, stride = 68;
    const ground = path.y + path.h - 4;
    const lap = Math.max(path.w + sit.width, 6 * gap);
    view.save();
    view.beginPath();
    view.rect(path.x, path.y, path.w, path.h);
    view.clip();
    for (let i = 0; i < 6; i++) {
      const beat = time * 1.15 + 9 - i * .16;
      const hop = Math.floor(beat), phase = beat - hop;
      const flight = Math.max(0, (phase - .4) / .6);
      const x = ((hop + flight) * stride - i * gap + 6 * lap) % lap - sit.width;
      const pose = flight ? air : phase < .1 || phase > .3 ? low : sit;
      view.drawImage(pose, Math.round(path.x + x), Math.round(ground - pose.height - 28 * Math.sin(Math.PI * flight)));
    }
    view.restore();
  };
}
