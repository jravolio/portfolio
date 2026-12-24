/* global noiseGlsl */
// Shared by every solid in the mouth. One unit is half the width of the bite, and y points up.
const lensGlsl = `
uniform vec4 frame; uniform vec3 look; uniform float time, fall, sink;
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
vec3 aim(vec3 p) { p.xz = turn(look.x) * p.xz; p.yz = turn(look.y) * p.yz; return p; }
vec4 lens(vec3 p) {
  p = aim(p);
  p.y += fall;
  float w = 1. - p.z / look.z;
  return vec4(p.xy * frame.xy + frame.zw * w, (sink - p.z * .28) * w, w);
}
`;

// The room the metal reflects: one hard softbox overhead, a black horizon, blood on the floor.
const roomGlsl = noiseGlsl + `
uniform float time, pulse, veil; uniform vec3 look; uniform vec2 torch;
vec3 room(vec3 r, float rough, float gore) {
  float y = r.y + .07 * noise(r.xz * 1.7 + time * .1);
  float x = r.x + .05 * noise(r.yz * 2.1 - time * .08);
  float s = .012 + rough;
  vec3 c = vec3(.006, .004, .008);
  // Overhead softbox with a bright near edge.
  float box = smoothstep(.36 - s, .36 + s, y) * smoothstep(.93 + s, .93 - s, y);
  c += box * mix(vec3(1.3, 1.24, 1.26), vec3(.36, .38, .48), smoothstep(.36, .9, y));
  // The dark gap that makes chrome read as chrome.
  c *= 1. - .92 * smoothstep(s * 2., 0., abs(y - .60) - .018);
  // Thin blood tube along the horizon.
  c += vec3(1.4, .015, .035) * smoothstep(.03 + s, .0, abs(y - .12)) * .7;
  // The floor: polished steel under the jewellery, blood under the skin.
  float ground = smoothstep(-.10, -.34, y) * smoothstep(-1.05, -.40, y);
  c += mix(vec3(.52, .50, .55) * smoothstep(-.80, -.22, y), vec3(.16, .0, .005), gore) * ground;
  c += vec3(.7, .0, .015) * smoothstep(.10 + s, .0, abs(y + .80)) * (1. + pulse) * .6;
  // Side strips.
  c += vec3(1.1, 1.05, 1.1) * smoothstep(.035 + s, .0, abs(x - .74)) * smoothstep(-.5, .1, y) * .8;
  c += vec3(1.5, .02, .05) * smoothstep(.07 + s, .0, abs(x + .8)) * .9;
  // The visitor holds a torch.
  vec3 t = normalize(vec3(torch, .8));
  c += vec3(1., .75, .7) * pow(max(0., dot(r, t)), mix(90., 14., min(1., rough * 6.))) * .9;
  return c;
}

// A polished surface shows a lamp with one hard edge and one long fade.
float gleam(float x, float tail) {
  float w = max(fwidth(x), .002);
  return smoothstep(w, -w, x) * exp(min(x, 0.) / tail);
}
// Oil-black metal. Six wavelengths leave each lamp at slightly different angles, which paints the thin bands.
vec3 oil(vec3 n, float near, float other) {
  vec3 c = vec3(.0022, .0016, .003);
  float key = dot(n.xy, vec2(.38, .92)), back = dot(n.xy, vec2(-.93, .22)), low = dot(n.xy, vec2(.30, -.95));
  for (int i = 0; i < 6; i++) {
    float w = float(i) / 5.;
    vec3 tint = blood(.15 + w * .5);
    c += tint * gleam(key - .50 - w * .055, .055) * (.10 + near) * .30;
    c += tint * gleam(.80 + w * .03 - key, .06) * near * .16;
    c += tint * gleam(back - .62 - w * .05, .05) * other * .34;
    c += tint * gleam(low - .55 - w * .06, .09) * (.12 + .6 * other) * .20 * (1. + pulse * 1.4);
  }
  c += vec3(1.7, 1.5, 1.5) * gleam(key - .795, .018) * near * near;
  c += vec3(1.1, .9, .92) * gleam(back - .90, .02) * other * other;
  return c;
}
`;

const glassGlsl = `
uniform vec4 sheet; uniform vec2 pixels; uniform sampler2D page;
vec3 ruby(vec3 n, vec3 v, vec2 face, vec2 stray, float edge, float which, float light, vec3 loss, float latch) {
  vec3 shine = room(reflect(v, n), .005, .5);
  float rim = pow(1. - max(0., -dot(n, v)), 3.);
  vec2 at = ((gl_FragCoord.xy / pixels * 2. - 1. - sheet.xy) / sheet.zw * vec2(1., -1.)) * .5 + .5;
  at += (n.xy * .045 - face * .019 + stray * .36) * loss.x;
  vec3 print = texture(page, 1. - abs(mod(at, 2.) - 1.)).rgb;
  float g = dot(pow(print, vec3(2.2)), vec3(.24, .67, .09));
  vec3 c = vec3(1.3, .012, .034) * sqrt(g) + smoothstep(.45, .9, g) * vec3(.74, .66, .6);
  vec3 plain = pow(print, vec3(1. / .88));
  plain /= 1.16 - .28 * max(plain.r, max(plain.g, plain.b));
  c = mix(c, plain, latch);
  float bevel = smoothstep(.78 + .17 * latch, .996, edge) * loss.y;
  vec3 tone = which < .5 ? vec3(.30, .08, .10) : which < 1.5 ? vec3(1.) : which < 2.5 ? vec3(.62, .86, 1.3) : which < 3.5 ? vec3(1.2, .03, .06) : vec3(1.5, .82, .20);
  float glint = pow(max(0., dot(n, normalize(vec3(-.22, .44, 1.)))), 45.);
  c += (mix(.21, .007, latch) * shine + glint * (1. - latch) * .32) * loss.y;
  c = mix(c, shine * tone * 1.3 + vec3(.96, .008, .022) * (.17 + rim), bevel * (1. - .52 * latch));
  return c + vec3(1.1, .05, .02) * light * bevel;
}
`;

const mouthShaders = {
  // Teeth start as a unit sphere and become rounded blocks.
  tooth: noiseGlsl + lensGlsl + `
layout(location = 0) in vec3 dir;
layout(location = 1) in vec4 seat;   // x, y of the gum line, z, yaw
layout(location = 2) in vec4 build;  // half width, height, depth, side (1 upper, -1 lower)
layout(location = 3) in vec4 cap;    // metal, how far it has poured, heat, playhead
layout(location = 4) in vec4 trait;  // point, seed, roll, which tooth
layout(location = 5) in vec4 spot;
layout(location = 6) in vec4 lean;
uniform vec2 drift;
out vec3 normal; out vec3 view; out vec3 local; flat out vec4 metal; flat out vec4 kind; flat out vec4 size; out float depth; out vec2 cell;
out vec3 face; flat out vec2 stray; flat out float solid;
vec3 mould(vec3 d) {
  float k = 5.4;
  vec3 a = pow(abs(d), vec3(k));
  vec3 p = d / pow(a.x + a.y + a.z, 1. / k);
  float t = p.y * .5 + .5;                                    // 0 at the gum, 1 at the biting edge
  float across = p.x;
  p.x *= mix(.86, 1.02, smoothstep(0., .55, t)) * (1. - .06 * trait.x * smoothstep(.45, 1., t));
  p.z *= mix(1.05, .46, smoothstep(.25, 1., t));
  p.z += .16 * (1. - across * across) * smoothstep(1., .1, t) + .1;
  p.y -= trait.x * .28 * (sqrt(across * across + .03) - .17) * smoothstep(.35, 1., t); // canines come to a point
  p.y -= .05 * across * across * smoothstep(.6, 1., t);
  return p;
}
vec3 stand(vec3 d) {
  vec3 p = mould(normalize(d));
  p.xy = turn(trait.z) * p.xy;
  return vec3(p.x * build.x, (p.y * .5 + .5) * build.y, p.z * build.z);
}
void main() {
  vec3 side = normalize(abs(dir.y) < .9 ? cross(dir, vec3(0, 1, 0)) : cross(dir, vec3(1, 0, 0)));
  vec3 other = cross(dir, side);
  const float e = .012;
  vec3 p = stand(dir);
  vec3 n = normalize(cross(stand(dir + side * e) - p, stand(dir + other * e) - p));
  if (dot(n, dir) < 0.) n = -n;
  local = vec3(p.x / build.x, p.y / build.y, p.z / build.z);
  vec3 q = p; vec3 m = n;
  q.y *= -build.w; m.y *= -build.w;
  q.xz = turn(seat.w) * q.xz; m.xz = turn(seat.w) * m.xz;
  q += seat.xyz;
  vec3 at = aim(q);
  normal = aim(m); view = normalize(vec3(at.xy * .16, at.z - look.z)); depth = at.z;
  metal = cap; kind = trait; size = build;
  // Letters keep their shape on every tooth: as tall as fits, never wider than the face.
  float tall = min(build.y * .60, build.x * 2.05);
  cell = vec2(p.x, (p.y - build.y * .53) * build.w) / tall;
  if (build.w < 0.) cell.y = (p.y - build.y * .50) / tall; else cell.y = -(p.y - build.y * .55) / tall;
  gl_Position = lens(q);
  face = local; stray = vec2(0); solid = lean.w;
  if (drift.x > 0.) {
    float up = -build.w;
    stray = vec2(hash(vec2(trait.w, 3.)), hash(vec2(7., trait.w))) * 2. - 1.;
    face = vec3(local.x, (local.y - .5) * 2. * up, local.z);
    vec3 body = vec3(face.xy * spot.zw / frame.xy, face.z * .086), out2 = vec3(n.x, up * n.y, n.z);
    body.xz = turn(lean.x) * body.xz; out2.xz = turn(lean.x) * out2.xz;
    body.xy = turn(lean.y) * body.xy; out2.xy = turn(lean.y) * out2.xy;
    vec2 clip = spot.xy + body.xy * frame.xy;
    normal = normalize(mix(normal, out2, drift.x));
    view = normalize(mix(view, vec3(clip * .18, -1.), drift.x));
    depth = mix(depth, .12 + lean.z, drift.x);
    cell = mix(cell, vec2(local.x * .53, (local.y - .5) * up * 2.26), drift.x);
    gl_Position = mix(gl_Position, vec4(clip, -.28 * (lean.z + body.z + .15), 1.), drift.x);
  }
}`,

  enamel: roomGlsl + glassGlsl + `
in vec3 normal; in vec3 view; in vec3 local; flat in vec4 metal; flat in vec4 kind; flat in vec4 size; in float depth; in vec2 cell;
out vec4 color;
uniform float party; uniform sampler2D engraving;
in vec3 face; flat in vec2 stray; flat in float solid;
uniform vec2 drift;
// Pavé: hexagonal stones, each with its own tilt and a flat table on top.
vec3 stones(vec2 p, out float edge, out float seed) {
  const vec2 s = vec2(1., 1.7320508);
  vec4 c = floor(vec4(p, p - vec2(.5, 1.)) / s.xyxy) + .5;
  vec4 h = vec4(p - c.xy * s, p - (c.zw + .5) * s);
  bool first = dot(h.xy, h.xy) < dot(h.zw, h.zw);
  vec2 q = first ? h.xy : h.zw; vec2 id = first ? c.xy : c.zw + 9.5;
  seed = hash(id + kind.y);
  float r = length(q) * 2.;
  float a = atan(q.y, q.x) + seed * 6.28;
  float facet = (floor(a / .7854) + .5) * .7854 - seed * 6.28;
  vec2 fold = vec2(cos(facet), sin(facet)) * smoothstep(.34, .42, r) * .62;
  float star = (floor(a / .7854 + .5)) * .7854 - seed * 6.28;
  fold = mix(fold, vec2(cos(star), sin(star)) * .95, smoothstep(.68, .74, r));
  edge = smoothstep(.84, 1., r);
  return normalize(vec3(fold + (vec2(hash(id + 3.1), hash(id + 7.7)) - .5) * .35, 1.));
}
void main() {
  vec3 n = normalize(normal), v = normalize(view);
  float t = local.y;
  // Metal runs from the gum to the edge, in fingers that lead and lag.
  float lag = .20 * noise(vec2(local.x * 1.6 + kind.y * 9., kind.y * 5.)) + .10 * noise(vec2(local.x * 4.3, kind.y * 7. + time * .25));
  float front = metal.y * 1.5 - .22 + lag * smoothstep(1., .7, metal.y) - t;
  float covered = smoothstep(-.012, .012, front);
  float lip = exp(-pow((front - .035) / .045, 2.)) * smoothstep(1.02, .9, metal.y);
  vec3 up = normalize(vec3(0, -sign(size.w), 0));
  vec3 thick = normalize(n - up * lip * 1.1 * sign(front - .035) * -1.);
  float rim = pow(1. - max(0., -dot(n, v)), 3.);

  // Bone underneath, wet and lit by the floor.
  vec3 r = reflect(v, n);
  // The engraving: xy leans with the letter's edge, z is its height and w its ink.
  vec4 cut = vec4(0);
  if (abs(cell.x) < .5 && abs(cell.y) < .5 && n.z > .1)
    cut = texture(engraving, (vec2(mod(kind.w, 16.), floor(kind.w / 16.)) + vec2(cell.x, -cell.y) + .5) / vec2(16., 2.));
  float ink = smoothstep(.35, .65, cut.a);
  float lit = .30 + .70 * smoothstep(-.6, .8, n.y * .6 + n.z * .55);
  vec3 bone = mix(vec3(.40, .15, .13), vec3(.70, .52, .46), smoothstep(.05, .7, t)) * lit * lit * .62;
  bone = mix(bone, vec3(.30, .015, .02), smoothstep(.24, .0, t) * .8);
  bone += room(r, .03, 1.) * (.07 + .5 * rim);
  bone = mix(bone, vec3(.10, .0, .004) + bone * .10 + vec3(.5, .02, .03) * smoothstep(.0, .8, cut.y) * .5, ink);

  vec3 c = bone;
  if (covered > 0.) {
    int which = int(metal.x + .5);
    vec3 m;
    vec3 relief = normalize(thick + vec3(cut.x, cut.y, 0) * 1.15 * ink);
    vec3 rr = reflect(v, relief);
    if (which == 2 && ink < .5) {
      float edge, seed;
      vec2 cloth = vec2(local.x * size.x, local.y * size.y) * 52.;
      vec3 f = stones(cloth, edge, seed);
      float sharp = smoothstep(.55, .16, fwidth(cloth.x)) * smoothstep(.15, .5, abs(n.z));
      vec3 tang = normalize(cross(vec3(0, 1, 0), thick)), bit = cross(thick, tang);
      vec3 g = normalize(tang * f.x + bit * f.y + thick * f.z);
      vec3 b = reflect(v, normalize(mix(thick, g, mix(.55, 1., sharp))));
      float fire = pow(max(0., noise(b.xy * 7. + seed * 40. + look.xy * 26. + torch * 3.) * 1.7), 3.);
      m = room(b, .02, .2) * vec3(.95, 1., 1.08) * .85 + vec3(.05, .055, .07);
      m += (vec3(1.) + .5 * cos(6.283 * (seed + vec3(0, .33, .67)))) * fire * (1.6 + 2.4 * metal.z);
      m = mix(m, room(rr, .05, .3) * .25, edge * .85 * sharp);
      m *= 1. - .9 * smoothstep(.02, .35, cut.a);
    } else {
      m = room(rr, .0, 0.);
      m += room(normalize(rr + vec3(.04, .05, 0)), .12, 0.) * .18;
      if (which == 3) {
        // Blood chrome keeps its highlights white and tints the rest.
        float g = dot(m, vec3(.35, .4, .25));
        m = vec3(1., .010, .03) * (.05 + pow(g, 1.35) * 1.3) + vec3(1., .82, .8) * smoothstep(.7, 1.3, g) * .8;
      } else if (which == 4) {
        float g = dot(m, vec3(.35, .4, .25));
        m = mix(vec3(.10, .025, .0), vec3(1.25, .68, .16), smoothstep(.0, .55, g)) * (.10 + g * 1.15) + vec3(1., .95, .8) * smoothstep(.7, 1.3, g) * .7;
      } else m = m * vec3(.98, .97, 1.) + vec3(.03, .028, .034);
      // A jeweller's line down each side.
      float groove = smoothstep(.035, .0, abs(abs(local.x) - .74)) * smoothstep(.14, .22, t) * smoothstep(.93, .85, t);
      m *= 1. - groove * .55;
      // A dark line where the letter leaves the face.
      m *= 1. - .85 * smoothstep(.02, .30, cut.a) * smoothstep(.75, .40, cut.a);
    }
    m += vec3(1., .25, .12) * lip * (.5 + metal.z);
    m += vec3(.9, .03, .05) * rim * .5;
    c = mix(c, m, covered);
  }
  float glass = 0., bevel = 0.;
  if (drift.x > 0.) {
    c = mix(c, room(r, .005, .5) * .45 + vec3(.025, .001, .004) + ink * vec3(.54, .0, .017), drift.x * (1. - covered));
    float edge = max(abs(face.x), abs(face.y));
    bevel = smoothstep(.78, .996, edge);
    glass = smoothstep(.18, .86, .62 * drift.y + .32 * stray.y) * (1. - solid);
    c = mix(c, ruby(n, v, face.xy, stray, edge, covered < .5 ? 0. : metal.x, 0., vec3(.92, 1, 0), 0.), glass);
  }
  // Molten straight after a blow.
  c = mix(c, vec3(2.6, .55, .16) * (.35 + .65 * rim + .4 * t), min(1.6, metal.z * metal.z * .75));
  // The playhead lights the tooth from inside.
  c += (covered > .5 ? vec3(1., .35, .3) : vec3(.9, .10, .09)) * metal.w * (.12 + .75 * rim + .16 * smoothstep(.3, 1., t) + 1.5 * ink);
  c += vec3(1.1, .05, .02) * metal.w * bevel * (1. - solid);
  c *= 1. + party * .35;
  // Shade under the lips and towards the back of the arch.
  float ao = smoothstep(-.02, .30, t) * .72 + .28;
  float back = smoothstep(-.95, .05, depth);
  c *= mix(ao * mix(.10, 1., back), 1., glass);
  color = vec4(c, 1);
}`,

  // A grid whose first axis runs around the mouth and whose second runs outwards from the opening.
  mould: noiseGlsl + lensGlsl + `
uniform vec4 shape;   // half width, upper edge, lower edge, corner height
uniform vec4 lipSize; // upper thickness, lower thickness, tremble, tension
uniform sampler2D waves; uniform ivec2 grid;
out vec4 color;
const float tau = 6.2831853;
vec3 sheet(vec2 q) {
  float a = q.x * tau, s = q.y;
  float c = cos(a), d = sin(a);
  float up = smoothstep(-.12, .12, d);
  float tall = d > 0. ? shape.y : shape.z;
  float open = pow(abs(d), .82) * sign(d);
  vec2 edge = vec2(shape.x * sign(c) * pow(abs(c), .86), open * tall + shape.w * c * c);
  // Cupid's bow, and a heavier middle on the lower lip.
  float mid = exp(-edge.x * edge.x * 26.), wide = exp(-edge.x * edge.x * 3.2);
  edge.y -= up * d * .055 * mid;
  vec2 out2 = normalize(vec2(c * (tall + .16), d * shape.x + d * .15));
  float thick = mix(lipSize.y * (.62 + .5 * wide), lipSize.x * (.66 + .42 * wide - .20 * mid + .24 * exp(-pow(abs(edge.x) - .17, 2.) * 60.)), up);
  thick *= mix(.42, 1., smoothstep(.0, .42, abs(d)));
  // Creases run across the lips and pull into the skin around them.
  vec2 ring = vec2(c, d);
  float roll = clamp(s / .30, 0., 1.), far = max(0., s - .30) / .70;
  float beyond = far * far * 3.4 + far * .55;
  vec2 spots[3] = vec2[3](ring * 9. + s * .5 + time * .04, ring * 2.1 + 2. + beyond * .5 - time * .05, ring * 4.3 - beyond * .7);
  float grain[3];
  for (int i = 0; i < 3 * one; i++) grain[i] = noise(spots[i]);
  thick *= 1. + .04 * grain[0] + lipSize.z * .06 * sin(a * 23. + time * 60.);
  float beta = roll * 1.5708;
  float r = thick * (1. - cos(beta)) + beyond;
  float z = thick * 1.25 * sin(beta) - .24 * (1. - smoothstep(0., .16, s));
  float fall = exp(-pow(beyond / (thick * 1.55), 2.));
  z = roll < 1. ? z : thick * 1.25 * fall;
  vec2 at = edge + out2 * r;
  // The skin: slow folds, tighter near the mouth, all dragged towards the corners.
  float loose = smoothstep(.0, .5, beyond);
  float pull = exp(-beyond * 1.6);
  vec2 f = at * vec2(.72, 1.15) + vec2(time * .02, -time * .015);
  vec2 g = f + 1.15 * vec2(noise(f * .9 + 3.1), noise(f * .9 + vec2(7.4, time * .04)));
  float ridge = noise(g * vec2(.7, 1.2) + 4.);
  float fold = noise(g * .95) * 1.1 - sqrt(ridge * ridge + .012) * .9;
  float rays = grain[1] + .25 * grain[2];
  z += loose * fold * .30 + (1. - fall) * pull * rays * (.16 + .14 * lipSize.w);
  z -= .20 * at.x * at.x * smoothstep(1.9, .3, abs(at.x)) + .30 * smoothstep(.3, 1.9, abs(at.x));
  vec4 clip = lens(vec3(at, z));
  z += clamp(textureLod(waves, clip.xy / clip.w * .5 + .5, 0.).r, -1., 1.) * .014 * smoothstep(.25, .5, s);
  return vec3(at, z);
}
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  int side = at.y / grid.y;
  vec2 q = vec2(at.x, at.y % grid.y) / vec2(grid - 1);
  float e = 1. / float(grid.x), k = q.y > .995 ? -1. : 1.;
  color = vec4(sheet(q + (side == 0 ? vec2(0) : side == 1 ? vec2(0, k * .004) : vec2(side == 2 ? e : -e, 0))), 1);
}`,
  flesh: lensGlsl + `
uniform sampler2D hide; uniform ivec2 grid;
out vec3 normal; out vec3 view; out vec2 skin; out vec3 spot; out float inside;
vec3 sheet(int side) { return texelFetch(hide, ivec2(gl_VertexID % grid.x, gl_VertexID / grid.x + side * grid.y), 0).xyz; }
void main() {
  vec2 q = vec2(gl_VertexID % grid.x, gl_VertexID / grid.x) / vec2(grid - 1);
  float k = q.y > .995 ? -1. : 1.;
  vec3 p = sheet(0);
  vec3 n = normalize(cross(sheet(1) - p, sheet(2) - sheet(3)) * k);
  vec3 at = aim(p);
  normal = aim(n); view = normalize(vec3(at.xy * .16, at.z - look.z)); skin = q; spot = p;
  inside = smoothstep(.16, .0, q.y);
  gl_Position = lens(p);
}`,

  latex: roomGlsl + `
in vec3 normal; in vec3 view; in vec2 skin; in vec3 spot; in float inside; out vec4 color;
uniform vec4 shape; uniform float glow;
void main() {
  vec3 n = normalize(normal), v = normalize(view);
  vec3 r = reflect(v, n);
  float facing = max(0., -dot(n, v));
  float rim = pow(1. - facing, 3.);
  float lips = smoothstep(.44, .30, skin.y);
  vec2 spots[4] = vec2[4](spot.xy * .9 + vec2(3.1, time * .03), spot.xy * .8 + vec2(-6.4, 2.2 - time * .035), spot.xy * 4., vec2(spot.x * 2.3 + time * .05, 1.));
  float grain[4];
  for (int i = 0; i < 4 * one; i++) grain[i] = noise(spots[i]);
  // The lamps' hard edges would cut across the wet inner rim.
  vec3 c = oil(n, smoothstep(-.10, .30, grain[0]), smoothstep(-.05, .32, grain[1])) * mix(1., .45 * smoothstep(.12, .30, skin.y), lips);
  // Lips are wetter: one hard light along the top and a red bounce from below.
  float over = r.y + .04 * grain[2];
  float softbox = gleam(.50 - over, mix(.045, .085, lips));
  float gather = .30 + .70 * smoothstep(-.25, .35, grain[3]);
  c += max(lips, .35 * smoothstep(.75, .40, skin.y)) * vec3(2.5, 2.3, 2.35) * softbox * gather * smoothstep(1.25, .35, abs(spot.x));
  c += lips * vec3(.62, .004, .016) * (gleam(r.y + .30, .16) * .55 + gleam(r.y + .62, .10) * .7) * (1. + pulse * .8);
  c += room(r, .02, 1.) * rim * .35;
  // Light spilling out of the mouth.
  vec2 middle = spot.xy - vec2(0, (shape.y - shape.z) * .5);
  float spill = max(0., dot(n.xy, -normalize(middle + 1e-4))) * exp(-length(middle * vec2(.55, 1.)) * 1.4);
  c += vec3(.8, .012, .025) * spill * spill * glow * .6;
  c *= 1. - inside * .9;
  color = vec4(c * veil, 1);
}`,

  // Gum: a wet ridge that rises between the teeth.
  gum: noiseGlsl + lensGlsl + `
uniform ivec2 grid; uniform vec4 arch; uniform vec4 ridge; uniform sampler2D plan;
out vec3 normal; out vec3 view; out vec2 skin; out vec3 spot; out float inside;
vec3 sheet(vec2 q) {
  // The plan holds each tooth's place along the arch: angle, gum line, gap.
  vec4 here = texture(plan, vec2(q.x, ridge.x > 0. ? .25 : .75));
  float a = here.x;
  float b = q.y * 3.1416;
  float swell = .075 + .022 * here.z;
  vec3 p = vec3(sin(a) * arch.x, here.y, cos(a) * arch.y - arch.y + arch.z);
  vec2 o = vec2(sin(a), cos(a));
  float outward = sin(b) * swell * 1.25 - .02;
  p.xz += o * outward;
  p.y += ridge.x * (-cos(b) * .13 + .10 - .055 * here.z);
  p.y += ridge.x * .008 * noise(vec2(a * 14., b * 2.));
  return p;
}
void main() {
  vec2 q = vec2(gl_VertexID % grid.x, gl_VertexID / grid.x) / vec2(grid - 1);
  q.x = mix(.002, .998, q.x); q.y = mix(.01, .99, q.y);
  vec2 e = vec2(.002, .01);
  vec3 p = sheet(q);
  vec3 n = normalize(cross(sheet(q + vec2(e.x, 0)) - sheet(q - vec2(e.x, 0)), sheet(q + vec2(0, e.y)) - sheet(q - vec2(0, e.y))));
  vec3 at = aim(p);
  normal = aim(n); view = normalize(vec3(at.xy * .16, at.z - look.z)); skin = q; spot = p; inside = smoothstep(.0, -.9, at.z);
  gl_Position = lens(p);
}`,
  meat: roomGlsl + `
in vec3 normal; in vec3 view; in vec2 skin; in vec3 spot; in float inside; out vec4 color;
void main() {
  vec3 n = normalize(normal), v = normalize(view);
  if (dot(n, v) > 0.) n = -n;
  vec3 r = reflect(v, n);
  float rim = pow(1. - max(0., -dot(n, v)), 3.);
  vec3 c = vec3(.10, .002, .008) * (.5 + .5 * n.y) + room(r, .05, 1.) * (.16 + .6 * rim) * vec3(1., .55, .55);
  color = vec4(c * mix(1., .08, inside) * veil, 1);
}`,

  // Tongue, stud, uvula and drips are all one sphere pushed into shape.
  blob: noiseGlsl + lensGlsl + `
layout(location = 0) in vec3 dir;
uniform vec4 place, bulk; uniform vec4 pose; uniform int which;
out vec3 normal; out vec3 view; out vec2 skin; out vec3 spot; out float inside;
vec3 sheet(vec3 d) {
  d = normalize(d);
  if (which == 0) {
    // Tongue. z runs from the root to the tip.
    float along = d.z * .5 + .5;
    vec3 p = d * bulk.xyz;
    p.x *= mix(1., .74, smoothstep(.55, 1., along)) * (1. + .03 * sin(along * 9. - time * 3.));
    float groove = exp(-pow(d.x * 5.2, 2.)) * smoothstep(.0, .8, d.y);
    p.y -= groove * .055 * smoothstep(.98, .6, along);
    p.y += pose.x * along * along * .22 + .035 * sin(along * 5. - time * 2.2) * along;
    p.y += .05 * smoothstep(.2, .9, abs(d.x)) * smoothstep(0., .6, d.y);
    p.y += .012 * noise(p.xz * 9.) * smoothstep(0., .5, d.y);
    return p + place.xyz;
  }
  if (which == 2) {
    // A drip: a thread with a bead on the end. pose.x is its length, pose.y how far it has let go.
    float t = .5 - d.y * .5;
    float thread = mix(bulk.x * .55, bulk.x * .20, smoothstep(0., .35, t)) * (1. - pose.y);
    float bead = bulk.x * smoothstep(.62, .86, t);
    float round2 = sqrt(max(0., 1. - pow(max(0., t - .84) / .16, 2.))) * sqrt(max(0., 1. - pow(max(0., .04 - t) / .04, 2.)));
    vec2 ring = normalize(d.xz + 1e-5) * max(thread, bead) * round2;
    return place.xyz + vec3(ring.x, -t * pose.x, ring.y);
  }
  vec3 p = d * bulk.xyz;
  if (which == 3) { p.xz *= 1. - .62 * smoothstep(-.2, 1., d.y); p.x += pose.x * (1. - d.y) * .12; }
  return p + place.xyz;
}
void main() {
  vec3 side = normalize(abs(dir.y) < .9 ? cross(dir, vec3(0, 1, 0)) : cross(dir, vec3(1, 0, 0)));
  vec3 other = cross(dir, side);
  vec3 p = sheet(dir);
  vec3 n = normalize(cross(sheet(dir + side * .012) - p, sheet(dir + other * .012) - p) + 1e-9);
  if (dot(n, dir) < 0. && which != 2) n = -n;
  if (which == 2 && dot(n.xz, dir.xz) < 0.) n = -n;
  vec3 at = aim(p);
  normal = aim(n); view = normalize(vec3(at.xy * .16, at.z - look.z)); skin = dir.xy; spot = p; inside = smoothstep(-.25, -1.25, at.z);
  gl_Position = lens(p);
}`,
  mercury: roomGlsl + `
in vec3 normal; in vec3 view; in vec2 skin; in vec3 spot; in float inside; out vec4 color;
uniform vec3 tint; uniform float gloss;
void main() {
  vec3 n = normalize(normal), v = normalize(view);
  vec3 r = reflect(v, n);
  float rim = pow(1. - max(0., -dot(n, v)), 3.);
  vec3 m = room(r, .01, 1.);
  float g = dot(m, vec3(.35, .4, .25));
  vec3 c = mix(m, tint * (.08 + g * 1.2) + vec3(1., .85, .82) * smoothstep(.8, 1.5, g) * .7, gloss);
  c += tint * rim * .4;
  color = vec4(c * mix(1., .06, inside) * veil, 1);
}`,

  // The throat: rings of hot metal going down.
  throat: roomGlsl + `
in vec2 uv; out vec4 color; uniform vec4 frame; uniform vec4 shape; uniform float glow, fall;
void main() {
  vec2 p = (uv * 2. - 1. - frame.zw) / frame.xy;
  p.y -= fall;
  p -= vec2(look.x * -1.4, (shape.y - shape.z) * .5 + .06);
  p.y *= 1.5;
  float d = length(p);
  float depth = 1. / (d + .16);
  vec2 way = p / max(d, 1e-4);
  float wall = noise(way * 1.6 + depth * .7 + time * .4) + .5 * noise(way * 3.4 - depth * 1.3 - time * .6);
  float ring = .5 + .5 * sin(depth * 5. + time * 2.4 + wall * 3.);
  vec3 c = vec3(.42, .004, .016) * (.05 + pow(ring, 5.) * .55) * smoothstep(.0, .5, d) * (.35 + glow * 1.5);
  c += vec3(1.2, .10, .05) * pow(ring, 16.) * .16 * smoothstep(.05, .5, d) * glow;
  c *= smoothstep(1.25, .2, d);
  color = vec4(c * veil, 1);
}`,

  // Hammer sparks. Every spark flies from its number alone, so nothing is stored.
  spark: noiseGlsl + `
uniform vec4 blow; uniform vec2 view2; uniform float hotness;
out vec2 q; out float life;
void main() {
  float id = float(gl_InstanceID);
  float a = hash(vec2(id, blow.z)) * 6.2832, k = hash(vec2(id * 1.7, blow.z + 4.));
  float span = .22 + .5 * hash(vec2(id, 9.));
  float t = blow.w; life = 1. - t / span;
  vec2 speed = vec2(cos(a), sin(a) - .55) * (160. + 780. * k * k);
  float drag = (1. - exp(-t * 4.)) / 4.;
  vec2 at = blow.xy + speed * drag + vec2(0, 900. * t * t);
  vec2 go = normalize(speed * exp(-t * 4.) + vec2(0, 1800. * t));
  q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  float size = life > 0. ? 1. : 0.;
  vec2 spot = at + (go * q.x * (4. + 15. * k * life) + vec2(-go.y, go.x) * q.y * 1.5) * size;
  gl_Position = vec4(spot.x / view2.x * 2. - 1., 1. - spot.y / view2.y * 2., 0, 1);
}`,
  ember: `
in vec2 q; in float life; out vec4 color;
void main() {
  float c = max(0., 1. - q.x * q.x) * max(0., 1. - q.y * q.y) * max(0., life);
  color = vec4(mix(vec3(1.6, .12, .03), vec3(3., 2.2, 1.6), life * life) * c, 0);
}`,

  // Last pass: tone, lens and grain.
  print: noiseGlsl + `
in vec2 uv; out vec4 color; uniform sampler2D scene, haze; uniform float time, jolt, whole;
void main() {
  float worn = 1. - whole;
  vec2 d = uv - .5;
  vec2 off = d * (dot(d, d) * .008 + jolt * .012) * worn;
  vec3 c = vec3(texture(scene, uv + off).r, texture(scene, uv).g, texture(scene, uv - off).b);
  c += texture(haze, uv).rgb * .55 * worn;
  c = c / (1. + max(c.r, max(c.g, c.b)) * .28) * 1.16;
  c = pow(max(c, 0.), vec3(.88));
  c *= 1. - dot(d, d) * .62 * worn;
  c += (hash(gl_FragCoord.xy + fract(time) * 61.) - .5) * (.018 + .045 * dot(c, vec3(.33))) * worn;
  color = vec4(c, 1);
}`,
  lift: `
in vec2 uv; out vec4 color; uniform sampler2D source;
void main() {
  vec2 e = 1. / vec2(textureSize(source, 0)); vec3 c = vec3(0);
  for (int x = -1; x < 2; x += 2) for (int y = -1; y < 2; y += 2) {
    vec3 s = min(texture(source, uv + vec2(x, y) * e).rgb, 5.);
    c += s * smoothstep(.75, 1.7, max(s.r, max(s.g, s.b)));
  }
  color = vec4(c * .25, 1);
}`,
};
