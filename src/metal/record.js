/* global recordShaders, metalShaders, ballMesh, shardSeeds */
/** @param {NonNullable<ReturnType<typeof openMetal>>} metal @param {ReturnType<typeof makeFoundry>} cast */
function makeRecord(metal, cast) {
  const { gl, program, target, into, draw, drop } = metal;
  const drops = program(recordShaders.drop, recordShaders.ball);
  const liquid = program(recordShaders.liquid), pool = program(recordShaders.pool);
  const pieces = program(recordShaders.piece, recordShaders.shard);

  /** @param {number} copies @param {number[]} sizes @param {ReturnType<typeof ballMesh>} [mesh] */
  function crowd(copies, sizes, mesh) {
    const array = gl.createVertexArray(), rows = gl.createBuffer(), wide = sizes.reduce((sum, size) => sum + size);
    gl.bindVertexArray(array);
    if (mesh) {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, mesh.points, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.faces, gl.STATIC_DRAW);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, rows);
    gl.bufferData(gl.ARRAY_BUFFER, copies * wide * 4, gl.DYNAMIC_DRAW);
    let offset = 0;
    sizes.forEach((size, i) => {
      const slot = i + (mesh ? 1 : 0);
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, size, gl.FLOAT, false, wide * 4, offset * 4);
      gl.vertexAttribDivisor(slot, 1);
      offset += size;
    });
    return {
      /** @param {number[][]} list */
      fill(list) {
        gl.bindVertexArray(array);
        gl.bindBuffer(gl.ARRAY_BUFFER, rows);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(list.flat()));
      },
    };
  }
  const most = 192;
  const cloud = crowd(most, [4, 2]);
  const mesh = ballMesh(18), wreck = crowd(32, [4, 4, 4, 4], mesh);
  let field = target(1, 1), label = target(1, 1), seeds = shardSeeds(8), laid = 8;

  return {
    /** @param {number} width @param {number} height */
    resize(width, height) {
      drop(field);
      field = target(Math.max(1, width >> 1), Math.max(1, height >> 1));
    },
    press() {
      const size = 768;
      label = cast(size, size, 90, 1, ink => {
        ink.translate(size / 2, size / 2);
        ink.textAlign = "center";
        for (const [text, y, em, most] of /** @type {[string, number, number, number][]} */ ([
          ["RUN YOUR", -196, 128, 520], ["MOUTH", -84, 150, 610], ["SIDE B", 176, 124, 560], ["142 BPM", 262, 66, 330],
        ])) {
          ink.font = `italic 700 ${em}px 'Archivo Poster'`;
          ink.fillText(text, 0, y, most);
        }
      });
    },
    /** @param {number} across */
    seeds(across) {
      if (across !== laid) seeds = shardSeeds(laid = across);
      return seeds;
    },
    /** @param {number[][]} balls @param {number[]} frame */
    pour(balls, frame) {
      into(field);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!balls.length) return;
      cloud.fill(balls.slice(0, most));
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      drops({ frame });
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(most, balls.length));
      gl.disable(gl.BLEND);
    },
    /** @param {Record<string, any>} light */
    pool(light) {
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      pool({ ...light, field: field.texture, label: label.texture });
      draw();
      gl.disable(gl.BLEND);
    },
    /** @param {Record<string, any>} light @param {number[][]} list */
    shatter(light, list) {
      gl.enable(gl.DEPTH_TEST);
      wreck.fill(list);
      pieces({ ...light, label: label.texture, "seeds[0]": seeds.flatMap(([x, y]) => [x, y, 0, 0]) });
      gl.drawElementsInstanced(gl.TRIANGLES, mesh.faces.length, gl.UNSIGNED_SHORT, 0, 32);
    },
    /** @param {Record<string, any>} light */
    flow(light) {
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      liquid({ ...light, field: field.texture });
      draw();
      gl.disable(gl.BLEND);
    },
  };
}
