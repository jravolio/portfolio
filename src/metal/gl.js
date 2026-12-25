/* global metalShaders */
const pause = () => new Promise(resolve => window.setTimeout(resolve, 4));
const enough = new Error("One new program at a time");

/** @typedef {{texture: WebGLTexture, frame: WebGLFramebuffer, width: number, height: number}} Target */

/** The few WebGL 2 calls the metal needs. Returns null where float targets are missing. @param {HTMLCanvasElement} canvas */
function openMetal(canvas) {
  const gl = /** @type {WebGL2RenderingContext} */ (canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "high-performance" }));
  if (!gl || !gl.getExtension("EXT_color_buffer_float")) return null;
  const empty = gl.createVertexArray();
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  /** @typedef {(values: Record<string, any>) => void} Program */
  /** @type {{id: WebGLProgram, use: Program, finish: () => void}[]} */
  let programs = [];
  /** @type {Set<Program>} */
  const drawn = new Set();
  let fresh = Infinity;

  function program(fragment, vertex = metalShaders.screen) {
    const id = /** @type {WebGLProgram} */ (gl.createProgram());
    const stages = [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].map(([type, source]) => {
      const shader = /** @type {WebGLShader} */ (gl.createShader(Number(type)));
      gl.shaderSource(shader, "#version 300 es\nprecision highp float;\nprecision highp sampler2D;\n" + source);
      gl.compileShader(shader);
      gl.attachShader(id, shader);
      return shader;
    });
    gl.linkProgram(id);
    /** @type {Map<string, {type: number, at: WebGLUniformLocation | null}>} */
    const uniforms = new Map();
    const finish = () => {
      if (!gl.getProgramParameter(id, gl.LINK_STATUS)) {
        throw new Error(stages.map(shader => gl.getShaderInfoLog(shader)).join("\n") || gl.getProgramInfoLog(id) || "Shader failed");
      }
      for (let i = 0; i < gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS); i++) {
        const info = gl.getActiveUniform(id, i);
        if (info) uniforms.set(info.name, { type: info.type, at: gl.getUniformLocation(id, info.name) });
      }
      gl.useProgram(id);
      gl.uniform1i(uniforms.get("one")?.at ?? null, 1);
    };
    /** Bind the program and its values. Textures take units in the order given. @type {Program} */
    const use = values => {
      if (!drawn.has(use)) {
        if (!fresh) throw enough;
        fresh--;
        drawn.add(use);
      }
      gl.useProgram(id);
      let unit = 0;
      for (const [name, value] of Object.entries(values)) {
        const uniform = uniforms.get(name);
        if (!uniform) continue;
        if (uniform.type === gl.SAMPLER_2D) {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, value);
          gl.uniform1i(uniform.at, unit++);
        } else if (uniform.type === gl.INT) gl.uniform1i(uniform.at, value);
        else if (uniform.type === gl.INT_VEC2) gl.uniform2iv(uniform.at, value);
        else if (uniform.type === gl.FLOAT) gl.uniform1f(uniform.at, value);
        else if (uniform.type === gl.FLOAT_VEC2) gl.uniform2fv(uniform.at, value);
        else if (uniform.type === gl.FLOAT_VEC3) gl.uniform3fv(uniform.at, value);
        else gl.uniform4fv(uniform.at, value);
      }
    };
    programs.push({ id, use, finish });
    return use;
  }

  function texture(smooth = true, mips = false) {
    const id = /** @type {WebGLTexture} */ (gl.createTexture());
    gl.bindTexture(gl.TEXTURE_2D, id);
    const filter = smooth ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return id;
  }

  /** @param {number} width @param {number} height @param {number} [format] @returns {Target} */
  function target(width, height, format = gl.RGBA16F, mips = false) {
    const id = texture(format !== gl.R32F && format !== gl.RGBA32F, mips);
    gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(width, height))) + 1 : 1, format, width, height);
    const frame = /** @type {WebGLFramebuffer} */ (gl.createFramebuffer());
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, id, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { texture: id, frame, width, height };
  }

  /** A multisampled frame with depth, and the texture it resolves to. @param {number} width @param {number} height */
  function stage(width, height) {
    const flat = target(width, height);
    const samples = Math.max(0, ...[...gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)].filter(n => n <= 4));
    const frame = /** @type {WebGLFramebuffer} */ (gl.createFramebuffer());
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    const layers = [[gl.RGBA16F, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].map(([format, slot]) => {
      const layer = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, layer);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, width, height);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, slot, gl.RENDERBUFFER, layer);
      return layer;
    });
    return {
      flat, frame, width, height,
      resolve() {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, frame);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, flat.frame);
        gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      },
      drop() {
        for (const layer of layers) gl.deleteRenderbuffer(layer);
        gl.deleteFramebuffer(frame);
        drop(flat);
      },
    };
  }

  /** @param {{frame: WebGLFramebuffer, width: number, height: number} | null} place */
  function into(place) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, place && place.frame);
    gl.viewport(0, 0, place ? place.width : canvas.width, place ? place.height : canvas.height);
  }

  /** Draw one screen-filling triangle, or a quad placed by the vertex shader. */
  function draw(count = 3, copies = 1) {
    gl.bindVertexArray(empty);
    gl.drawArraysInstanced(count === 3 ? gl.TRIANGLES : gl.TRIANGLE_STRIP, 0, count, copies);
  }

  /** @param {(Target | null | undefined)[]} targets */
  function drop(...targets) {
    for (const old of targets) {
      if (!old) continue;
      gl.deleteTexture(old.texture);
      gl.deleteFramebuffer(old.frame);
    }
  }
  /** Draw something with one program that never drew before, and stop at the next. @param {() => void} work @returns {boolean} Whether it got to the end. */
  function taste(work) {
    fresh = 1;
    try {
      work();
      return true;
    } catch (error) {
      if (error !== enough) throw error;
      return false;
    } finally {
      fresh = Infinity;
    }
  }
  async function idle() {
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    while (fence && !gl.isContextLost() && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) await pause();
    gl.deleteSync(fence);
  }
  /** @param {Program[]} [wanted] All that are left, if none are named. @param {() => Promise<void>} [rest] */
  async function link(wanted, rest) {
    const batch = programs.filter(({ use }) => !wanted || wanted.includes(use));
    while (parallel && !gl.isContextLost() && !batch.every(({ id }) => gl.getProgramParameter(id, parallel.COMPLETION_STATUS_KHR))) await pause();
    for (const { finish } of batch) {
      if (!parallel && rest) {
        await pause();
        await rest();
      }
      finish();
    }
    programs = programs.filter(one => !batch.includes(one));
  }
  return { gl, link, taste, idle, program, texture, target, stage, into, draw, drop };
}
