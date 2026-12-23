/* global metalShaders */
/** @typedef {{texture: WebGLTexture, frame: WebGLFramebuffer, width: number, height: number}} Shape */

/** Cast text or a drawing into a texture of tube normals. @param {NonNullable<ReturnType<typeof openMetal>>} metal */
function makeFoundry({ gl, program, texture, target, into, draw, drop }) {
  const solve = program(metalShaders.solve);
  const pack = program(metalShaders.pack);

  /**
   * @param {number} width @param {number} height In CSS pixels.
   * @param {number} em The size that sets the depth of the metal.
   * @param {(ink: CanvasRenderingContext2D) => void} paint White on black.
   */
  return function cast(width, height, em, density, paint) {
    const plate = document.createElement("canvas");
    plate.width = Math.ceil(width * density);
    plate.height = Math.ceil(height * density);
    const ink = /** @type {CanvasRenderingContext2D} */ (plate.getContext("2d"));
    ink.fillRect(0, 0, plate.width, plate.height);
    ink.scale(density, density);
    ink.fillStyle = ink.strokeStyle = "white";
    paint(ink);

    const mask = texture(true, true);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, plate);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.disable(gl.BLEND);
    const top = Math.max(0, Math.min(6, Math.round(Math.log2(em * density / 24))));
    let last = target(1, 1, gl.R32F);
    for (let level = top; level >= 0; level--) {
      const w = Math.max(1, plate.width >> level), h = Math.max(1, plate.height >> level);
      let a = target(w, h, gl.R32F), b = target(w, h, gl.R32F);
      const run = (from, first) => {
        into(b);
        solve({ mask, last: from, level, first });
        draw();
        [a, b] = [b, a];
      };
      if (level < top) run(last.texture, 1);
      for (let i = level === top ? 60 : 14 + level * 6; i > 0; i--) run(a.texture, 0);
      drop(last, b);
      last = a;
    }
    const shape = target(plate.width, plate.height, gl.RGBA16F, true);
    into(shape);
    pack({ mask, last: last.texture, em: em * density });
    draw();
    gl.bindTexture(gl.TEXTURE_2D, shape.texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    drop(last);
    gl.deleteTexture(mask);
    return shape;
  };
}
