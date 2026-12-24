/* global noiseGlsl, roomGlsl, glassGlsl */
const plateGlsl = `
vec3 plate(int which, vec3 n, vec3 v) {
  vec3 m = room(reflect(v, n), .0, 0.);
  m += room(normalize(reflect(v, n) + vec3(.04, .05, 0)), .12, 0.) * .18;
  float g = dot(m, vec3(.35, .4, .25));
  if (which == 2) return m * vec3(.70, .92, 1.3) + vec3(.03, .055, .10);
  if (which == 3) return vec3(1., .010, .03) * (.05 + pow(g, 1.35) * 1.3) + vec3(1., .82, .8) * smoothstep(.7, 1.3, g) * .8;
  if (which == 4) return mix(vec3(.10, .025, .0), vec3(1.25, .68, .16), smoothstep(.0, .55, g)) * (.10 + g * 1.15) + vec3(1., .95, .8) * smoothstep(.7, 1.3, g) * .7;
  return m * vec3(.98, .97, 1.) + vec3(.03, .028, .034);
}
`;

const vinylGlsl = roomGlsl + plateGlsl + `
uniform vec4 frozen, swell, tap; uniform float lower;
uniform vec4 steps[32];
uniform sampler2D label;
const float tau = 6.2831853;
vec3 vinyl(vec2 at, float edge, vec3 v, mat3 axes) {
  float r = length(at), fine = max(fwidth(r), 1e-4), set = frozen.x;
  vec2 e = at / max(r, 1e-4);
  vec3 away = axes * vec3(e, 0.), along = axes * vec3(-e.y, e.x, 0.), up = axes[2];

  float calm = 1. - set;
  float packet = (r - swell.z) / .24;
  float slope = swell.y * cos(r * 26. - swell.x) * exp(-r * 1.5) * calm;
  slope += swell.w * cos((r - swell.z) * 34.) * exp(-packet * packet) * calm;
  float rows = 0.;
  for (int i = 0; i < 4; i++) {
    float from = float(i) * .17, k = 40. * exp2(float(i) * 1.12);
    float here = smoothstep(from, from + .30, set) * (1. - .82 * smoothstep(from + .28, from + .60, set) * step(float(i), 2.5));
    rows += sin(r * k + .6 * noise(at * 3.) * calm) * here * smoothstep(2.6, .9, fine * k) * (i == 3 ? .7 : 1.);
  }
  float zone = smoothstep(.350, .362, r) * smoothstep(.985, .975, r);
  float band = abs(fract((r - .36) / .0775) - .5);
  float gap = smoothstep(.452, .478, band) * smoothstep(.6, .95, set);
  slope += rows * .30 * zone * (1. - gap);
  slope += smoothstep(edge * .93, edge, r) * mix(1.5, .7, set) - smoothstep(.022, .0, abs(r - .345)) * .5 * set;
  vec2 sway = vec2(noise(at * 2.2 + time * .22), noise(at * 2.2 + 7. - time * .19)) * .10 * calm;
  vec2 from = at - tap.xy;
  float ringed = length(from), touched = (ringed - tap.z * 1.1) / .13;
  sway += from / max(ringed, 1e-3) * cos((ringed - tap.z * 1.1) * 46.) * exp(-touched * touched) * tap.w * calm;
  vec3 base = normalize(up + axes * vec3(sway, 0.));

  float turned = atan(at.y, at.x) - frozen.y;
  vec2 mark = vec2(cos(turned), sin(turned));
  float cut = noise(mark * 13. + vec2(r * 70., -r * 41.)) * .5 + noise(mark * 31. + vec2(-r * 160., r * 93.)) * .35;
  float smear = zone * set * (1. - gap) * .36;
  vec3 c = vec3(0);
  for (int i = -2; i <= 2; i++) {
    float k = float(i);
    vec3 n = normalize(base + away * (slope + k * smear + cut * .10 * smear));
    c += room(reflect(v, n) - vec3(0, lower, 0), .015 + smear * .10, .8) * (3. - abs(k)) / 9.;
  }
  c *= mix(.95, .82 + cut * .7 * zone, set);
  for (int i = 0; i < 2; i++) {
    vec3 h = normalize((i == 0 ? normalize(vec3(-.62, .70, .85)) : normalize(vec3(.95, .05, .60))) - v);
    float across = dot(h, along), tall = max(0., dot(h, up));
    float wedge = pow(max(0., 1. - across * across), i == 0 ? 90. : 40.) * tall * tall;
    c += (i == 0 ? vec3(1., .90, .90) * .42 : vec3(.95, .012, .03) * .5) * wedge * (.55 + cut * 1.6) * zone * (1. - .7 * gap) * smoothstep(.0, .6, set);
  }
  c += vec3(.010, .0012, .0025);
  c += vec3(.16, .001, .004) * swell.w * exp(-packet * packet) * calm;

  float swirl = r + .16 * noise(mark * 1.4 + vec2(r * 7. - swell.x * .06, r * 3.)) * calm;
  float middle = mix(smoothstep(.52, .12, swirl) * .75, smoothstep(.335 + fine, .335 - fine, r), smoothstep(.35, .85, set)) * frozen.z;
  if (middle > 0.) {
    float q = -frozen.y;
    vec2 paper = vec2(at.x * cos(q) - at.y * sin(q), at.x * sin(q) + at.y * cos(q)) / .335;
    vec4 press = texture(label, vec2(paper.x, -paper.y) * .5 + .5) * smoothstep(.6, .95, set);
    float g = dot(c, vec3(.35, .4, .25));
    vec3 red = vec3(1., .010, .03) * (.10 + g * 2.6) + vec3(1., .8, .78) * smoothstep(.5, 1.1, g) * .5;
    vec3 card = vec3(.30, .003, .010) * (.55 + .45 * noise(paper * 2.2 + 4.)) + red * .22;
    float hub = length(paper);
    card += vec3(.8, .03, .05) * smoothstep(.02, .0, abs(hub - .93)) * .35;
    vec2 tilt = vec2(press.x * cos(q) - press.y * sin(q), -press.x * sin(q) - press.y * cos(q));
    vec3 foil = plate(1, normalize(up + axes * vec3(tilt.x, tilt.y, 0.) * 1.3), v);
    card = mix(card, foil, smoothstep(.35, .65, press.w));
    card *= 1. - .75 * smoothstep(.0, .3, press.w) * smoothstep(.75, .4, press.w);
    card = mix(card, vec3(0), smoothstep(.115, .100, hub));
    vec2 pin = paper / .075;
    if (dot(pin, pin) < 1.) card = plate(1, normalize(up * sqrt(1. - dot(pin, pin)) + axes * vec3(at / max(r, 1e-4) * length(pin), 0.)), v);
    c = mix(c, mix(red, card, smoothstep(.45, .9, set)), middle);
  }

  float risen = smoothstep(.55, .95, set);
  if (risen > 0.) for (int row = 0; row < 2; row++) {
    float ring = row == 0 ? .80 : .655, half2 = row == 0 ? .118 : .096;
    float slot = turned / tau * 16.;
    float id = floor(slot + .5);
    vec2 q = vec2((slot - id) * tau / 16. * r, r - ring) / vec2(half2, .062);
    q.x *= 1. + .13 * q.y * (row == 0 ? -1. : 1.);
    vec2 p4 = q * q; p4 *= p4;
    float d = pow(p4.x + p4.y, .25);
    float soft = fwidth(d);
    if (d > 1.45) continue;
    int index = int(mod(id, 16.)) + row * 16;
    vec4 press2 = steps[index];
    vec2 dome = (q * .34 + pow(abs(q), vec2(3.)) * sign(q) / max(pow(d, 3.), 1e-3) * smoothstep(.45, 1., d) * .8) * risen;
    vec3 n = normalize(up + (along * dome.x + away * dome.y) * .95);
    int which = int(press2.x + .5);
    vec3 m = which == 0 ? c * .30 + room(reflect(v, normalize(up - (along * dome.x + away * dome.y) * .9)), .06, 1.) * .10 : plate(which, n, v) * 1.05;
    vec3 tone = which == 2 ? vec3(.62, .86, 1.3) : which == 3 ? vec3(1.6, .04, .07) : which == 4 ? vec3(1.5, .82, .20) : which == 1 ? vec3(1.) : vec3(.5, .02, .03);
    m += tone * press2.y * (.35 + .9 * smoothstep(.3, 1., d));
    m = mix(m, vec3(2.6, .55, .16), press2.z * press2.z * .75);
    c *= 1. - .8 * smoothstep(1.32, 1.02, d) * risen;
    c += tone * press2.y * .16 * smoothstep(1.45, 1., d) * risen;
    c = mix(c, m, smoothstep(1. + soft, 1. - soft, d) * risen);
  }
  return c;
}
`;

const recordShaders = {
  ball: `
layout(location = 0) in vec4 place;
layout(location = 1) in vec2 more;
uniform vec4 frame;
out vec2 at; flat out vec4 shape; flat out float strength;
void main() {
  at = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.) * 2.45;
  float c = cos(more.x), s = sin(more.x);
  vec2 q = at * place.zw;
  shape = vec4(place.zw, c, s); strength = more.y;
  gl_Position = vec4((place.xy + vec2(c * q.x - s * q.y, s * q.x + c * q.y)) * frame.xy, 0, 1);
}`,
  drop: `
in vec2 at; flat in vec4 shape; flat in float strength; out vec4 color;
void main() {
  float f = (exp(-dot(at, at)) - .0025) * strength;
  if (f <= 0.) discard;
  vec2 g = -2. * at / shape.xy * f;
  color = vec4(f, shape.z * g.x - shape.w * g.y, shape.w * g.x + shape.z * g.y, f * min(shape.x, shape.y));
}`,
  liquid: roomGlsl + `
in vec2 uv; out vec4 color;
uniform sampler2D field; uniform vec4 frame; uniform float heat, twist;
void main() {
  vec4 f = texture(field, uv);
  if (f.x < .20) discard;
  float u = log(f.x) + 1., size = f.w / f.x;
  vec2 slope = f.yz / f.x;
  float cover = smoothstep(-.5, .5, u / max(fwidth(u), 1e-3));
  if (cover <= 0.) discard;
  vec2 p = (uv * 2. - 1.) / frame.xy;
  vec3 n = normalize(vec3(-slope * size * .5, sqrt(max(u, .0)) + .02));
  float around = asin(clamp(n.x, -.98, .98));
  float flute = sin(around * 3. + p.y * 24. + time * 5.);
  n = normalize(n + vec3(.0, flute * .34 * twist * n.z, 0));
  vec3 v = normalize(vec3(p * .18, -1.));
  float facing = max(0., -dot(n, v)), rim = pow(1. - facing, 3.);
  vec3 m = room(reflect(v, n), .0, .3);
  vec2 skin = vec2(p.x * 9. + n.x * .35 + twist * p.y * 3., p.y * 3.4 + time * 1.6);
  float slow = noise(skin * vec2(1., .7)), vein = noise(skin * 2.1 + slow * 2.4), hair = noise(skin * 5.3 - slow * 3.);
  float hot = exp(-abs(vein) * 9.) + .45 * exp(-abs(hair) * 11.) * smoothstep(-.3, .3, slow);
  hot = hot * (.55 + 1.3 * smoothstep(-.35, .45, slow)) + .10;
  vec3 molten = mix(vec3(1.5, .030, .012), vec3(3.4, .95, .24), smoothstep(.30, 1.25, hot)) * hot * 1.15;
  molten += vec3(2.4, 2.0, 1.5) * smoothstep(1.15, 1.9, hot) * .8;
  molten += vec3(1.3, .05, .02) * (rim * .9 + .10);
  vec3 h = normalize(vec3(-.36, .52, 1.)), h2 = normalize(vec3(.62, .10, 1.));
  float glint = pow(max(0., dot(n, h)), 130.) * 2.6 + pow(max(0., dot(n, h2)), 60.) * .5;
  vec3 shell = vec3(.7, .015, .025) * dot(m, vec3(.35, .4, .25)) + vec3(1., .88, .8) * glint;
  vec3 c = mix(m + vec3(.9, .03, .05) * rim * .5, molten + shell * .8, heat);
  color = vec4(c * cover, cover);
}`,

  pool: vinylGlsl + `
in vec2 uv; out vec4 color;
uniform vec4 frame, disc, puddle, mirrored; uniform vec2 needle; uniform float ember; uniform sampler2D field;
void main() {
  vec2 p = (uv * 2. - 1.) / frame.xy, q = p - disc.xy;
  float c = cos(disc.w), s = sin(disc.w), eye = 4.;
  float down = eye * c - q.y * s;
  if (down < .02) discard;
  float t = eye * c / down;
  vec3 hit = vec3(q * t, eye - eye * t);
  vec2 at = vec2(hit.x, dot(hit, vec3(0, c, -s))) / disc.z;
  float r = length(at); vec2 way = at / max(r, 1e-4);
  float edge = puddle.x * (1. + puddle.y * (.13 * noise(way * 1.2 + vec2(3., time * .1)) + .05 * noise(way * 3.2 + vec2(9. - time * .16, 1.))));
  float fine = max(fwidth(r), 1e-4), cover = smoothstep(fine, -fine, r - edge);
  float halo = exp(-max(0., r - edge) * 5.5) * puddle.x;
  vec3 light = vec3(.16, .002, .006) * halo * (1. - cover) * (1. + pulse * .8);
  if (cover <= 0.) { color = vec4(light * ember, 0); return; }
  mat3 axes = mat3(vec3(1, 0, 0), vec3(0, c, -s), vec3(0, s, c));
  vec3 v = normalize(vec3(q, -eye));
  vec3 body = vinyl(at, edge, v, axes);
  if (puddle.w > 0. && q.y < .06) {
    float shake = swell.y * cos(r * 26. - swell.x) + swell.w * cos((r - swell.z) * 34.) * exp(-pow((r - swell.z) / .24, 2.));
    vec2 there = vec2(p.x + (shake * .10 + .03 * noise(at * 6. + time * .4)) * at.x / max(r, .1), 2. * disc.y - p.y + shake * .12);
    vec4 f = texture(field, there * frame.xy * .5 + .5);
    float hot = smoothstep(.22, .75, f.x);
    body += mix(vec3(.30, .26, .28), vec3(1.7, .16, .05), frozen.w) * hot * puddle.w * smoothstep(.06, -.01, q.y);
    vec2 gold = (there - mirrored.xy) / mirrored.zw;
    body += vec3(1.1, .55, .10) * smoothstep(1.25, .55, length(gold)) * (.5 + .5 * smoothstep(-.6, .6, gold.x + gold.y)) * puddle.w * smoothstep(.35, .05, frozen.x) * smoothstep(.06, -.01, q.y);
  }
  float from = length(at - needle), close = exp(-from * 1.9), split = smoothstep(from * .4, from * .4 + .1, puddle.z);
  body = mix(body, mix(vec3(1.1, .015, .02), vec3(4.2, 1.3, .35), close) * (.8 + .7 * pulse), split);
  color = vec4(body * cover + light, cover) * ember;
}`,

  shard: noiseGlsl + `
layout(location = 0) in vec3 dir;
layout(location = 1) in vec4 spot;
layout(location = 2) in vec4 lean;
layout(location = 3) in vec4 rest;
layout(location = 4) in vec4 cap;
uniform vec4 frame, disc, drift; uniform vec4 seeds[32];
out vec3 normal; out vec3 view; out vec3 face; out vec2 at; flat out mat3 axes; flat out vec4 metal; flat out vec2 stray2;
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
void main() {
  vec3 box = dir / max(abs(dir.x), max(abs(dir.y), abs(dir.z)));
  float reach = max(abs(box.x), abs(box.y));
  vec2 way = reach > 1e-4 ? normalize(box.xy) : vec2(1, 0);
  float far = dot(rest.xy, way), poly = -far + sqrt(max(0., far * far + .999 - dot(rest.xy, rest.xy)));
  for (int i = 0; i < 32; i++) {
    vec2 gap = seeds[i].xy - rest.xy; float long2 = length(gap), k = dot(way, gap / max(long2, 1e-4));
    if (long2 > 1e-3 && k > 1e-3) poly = min(poly, (long2 * .5 - rest.z) / k);
  }
  at = rest.xy + way * poly * reach;
  vec2 broken = way * poly * reach * disc.z, tile = box.xy * spot.zw / frame.xy;
  float round2 = pow(pow(abs(box.x), 13.) + pow(abs(box.y), 13.), 1. / 13.);
  tile *= mix(reach / max(round2, 1e-4), 1., drift.w);
  float thick = mix(.016, .086, drift.z);
  vec3 body = vec3(mix(broken, tile, drift.y) * rest.w, box.z * thick);
  float lip = pow(reach, 5.) * mix(.10, .85, drift.z) * (1. - .75 * drift.w);
  vec3 n = abs(box.z) > .999 ? normalize(vec3(box.xy * lip, box.z)) : normalize(vec3(way, box.z * .6));
  mat3 m = mat3(1);
  mat2 yaw = turn(lean.x), pitch = turn(lean.y), roll = turn(lean.z);
  vec3 list[4] = vec3[4](vec3(1, 0, 0), vec3(0, 1, 0), vec3(0, 0, 1), body);
  for (int i = 0; i < 4; i++) {
    vec3 q = list[i];
    q.xy = roll * q.xy; q.xz = yaw * q.xz; q.yz = pitch * q.yz;
    list[i] = q;
  }
  axes = mat3(list[0], list[1], list[2]);
  normal = axes * n; face = vec3(box.xy, box.z); metal = cap;
  stray2 = vec2(hash(vec2(cap.w, 3.)), hash(vec2(7., cap.w))) * 2. - 1.;
  vec2 clip = spot.xy + list[3].xy * frame.xy;
  view = normalize(vec3(clip / frame.xy - disc.xy, -4.));
  gl_Position = vec4(clip, -.28 * (lean.w + list[3].z + .15), 1.);
}`,
  piece: vinylGlsl + glassGlsl + `
in vec3 normal; in vec3 view; in vec3 face; in vec2 at; flat in mat3 axes; flat in vec4 metal; flat in vec2 stray2; out vec4 color;
uniform vec4 drift; uniform vec3 loss;
void main() {
  vec3 n = normalize(normal), v = normalize(view);
  float rim = pow(1. - max(0., -dot(n, v)), 3.);
  float side = smoothstep(.999, .99, abs(face.z)), back = step(face.z, 0.);
  vec3 c = vec3(0);
  float glassy = smoothstep(.12, .80, drift.x + .28 * stray2.y * (1. - drift.x));
  if (glassy < 1.) {
    c = vinyl(at, 1.02, v, axes);
    vec3 wall = vec3(.010, .001, .002) + room(reflect(v, n), .03, .6) * (.35 + .25 * sin(face.z * 40.)) + vec3(1.5, .03, .03) * loss.z * (.12 + .9 * pow(min(1., abs(face.z)), 6.) + .5 * rim);
    c = mix(c, wall, max(side, back));
  }
  if (glassy > 0.) {
    float edge = max(max(abs(face.x), abs(face.y)), side);
    c = mix(c, ruby(n, v, face.xy, stray2, edge, metal.x, metal.y, loss, drift.w), glassy);
  }
  c = mix(c, vec3(2.6, .55, .16) * (.35 + .65 * rim), metal.z * metal.z * .6 * (1. - .7 * drift.w) * drift.z);
  color = vec4(c, 1);
}`,
};
