/** @param {number} width @param {number} height */
function layer(width, height) {
  const surface = document.createElement("canvas");
  surface.width = width;
  surface.height = height;
  const ctx = surface.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw Error("Canvas unavailable");
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

/** @param {CanvasRenderingContext2D} c */
function brushes(c) {
  function paint(shape, fill, line, width) {
    if (fill) {
      c.fillStyle = fill;
      c.fill(shape, "evenodd");
    }
    if (line) {
      c.lineWidth = width;
      c.strokeStyle = line;
      c.stroke(shape);
    }
  }

  function path(d, fill, line = "", width = 1) {
    paint(new Path2D(d), fill, line, width);
  }
  function line(d, color, width = 1) {
    paint(new Path2D(d), null, color, width);
  }
  function oval(x, y, rx, ry, fill, edge = "", width = 1) {
    const disk = new Path2D();
    disk.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    paint(disk, fill, edge, width);
  }
  function box(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function ramp(x, y, endX, endY, ...colors) {
    const g = c.createLinearGradient(x, y, endX, endY);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  }
  function glow(x, y, radius, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + "00");
    oval(x, y, radius, radius, g);
  }
  return { path, line, oval, box, ramp, glow };
}

function noise(n) {
  const s = Math.sin(n * 235.7 + 34.51) * 9504.86;
  return s - Math.floor(s);
}

// Quantize the painted gradients on a fixed grid. The grain stays put as light moves.
function etch(c) {
  const { width, height } = c.canvas;
  const image = c.getImageData(0, 0, width, height);
  const pixels = image.data;
  for (let i = 0; i < pixels.length; i += 4) {
    if (!pixels[i + 3]) continue;
    const k = i / 4;
    const offset = ((k ^ Math.floor(k / width)) & 1) ? 10 : 2;
    for (let channel = i; channel < i + 3; channel++) {
      pixels[channel] = Math.floor((pixels[channel] + offset) / 13) * 13;
    }
  }
  c.putImageData(image, 0, 0);
}
