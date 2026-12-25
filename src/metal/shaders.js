const noiseGlsl = `
uniform highp int one;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 spoke(vec2 p) { float a = hash(p) * 6.2832; return vec2(cos(a), sin(a)); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(dot(spoke(i), f), dot(spoke(i + vec2(1, 0)), f - vec2(1, 0)), u.x),
             mix(dot(spoke(i + vec2(0, 1)), f - vec2(0, 1)), dot(spoke(i + 1.), f - 1.), u.x), u.y);
}
// Heat: black through blood to a pale, hot edge.
vec3 blood(float x) {
  x = clamp(x, 0., 1.);
  return mix(mix(vec3(.1, 0., .01), vec3(.95, .01, .03), smoothstep(0., .55, x)), vec3(1., .42, .3), smoothstep(.6, 1., x));
}
`;


const metalShaders = {
  screen: `
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.);
  gl_Position = vec4(uv * 2. - 1., 0, 1);
}`,

  // A small pool of water under everything: pointer strokes and beats make waves in it.
  ripple: `
in vec2 uv; out vec4 color;
uniform sampler2D last; uniform vec2 cell; uniform vec4 stroke; uniform vec4 drop; uniform float aspect;
float dent(vec2 at, float size) { vec2 d = (uv - at) * vec2(aspect, 1); return exp(-dot(d, d) / (size * size)); }
void main() {
  vec2 now = texture(last, uv).rg;
  float around = texture(last, uv + vec2(cell.x, 0)).r + texture(last, uv - vec2(cell.x, 0)).r
               + texture(last, uv + vec2(0, cell.y)).r + texture(last, uv - vec2(0, cell.y)).r;
  float next = (around * .5 - now.g) * .982;
  next += stroke.w * dent(stroke.xy, stroke.z) + drop.w * dent(drop.xy, drop.z);
  color = vec4(clamp(next, -4., 4.), now.r, 0, 1);
}`,

  // Lettering volume: solve a stretched membrane over the glyphs, coarse grids first.
  solve: `
out vec4 color;
uniform sampler2D mask, last; uniform float level, first;
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  ivec2 size = textureSize(last, 0);
  float around;
  if (first > 0.) {
    vec2 spot = gl_FragCoord.xy * .5 - .5;
    ivec2 i = ivec2(floor(spot)); vec2 f = fract(spot);
    #define prior(o) texelFetch(last, clamp(i + o, ivec2(0), size - 1), 0).r
    color = vec4(mix(mix(prior(ivec2(0)), prior(ivec2(1, 0)), f.x), mix(prior(ivec2(0, 1)), prior(ivec2(1)), f.x), f.y));
    return;
  }
  #define near(o) texelFetch(last, clamp(at + o, ivec2(0), size - 1), 0).r
  around = near(ivec2(1, 0)) + near(ivec2(-1, 0)) + near(ivec2(0, 1)) + near(ivec2(0, -1));
  float cover = texelFetch(mask, min(at, textureSize(mask, int(level)) - 1), int(level)).r;
  float h = exp2(level);
  color = vec4(cover * (around + h * h) * .25);
}`,

  // The membrane's slope and height are already the normal of a round tube.
  pack: `
out vec4 color;
uniform sampler2D mask, last; uniform float em;
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy), size = textureSize(last, 0) - 1;
  #define u(o) texelFetch(last, clamp(at + o, ivec2(0), size), 0).r
  vec2 slope = vec2(u(ivec2(1, 0)) - u(ivec2(-1, 0)), u(ivec2(0, 1)) - u(ivec2(0, -1))) * .5;
  float h = sqrt(max(0., 2. * u(ivec2(0))));
  float cover = texelFetch(mask, at, 0).r;
  vec2 n = slope / max(length(vec3(slope, h)), 1e-4);
  color = vec4(-n * cover, h / em * cover, cover);
}`,

  // Pixel-exact at z = 0. A backwards clock puts every piece back.
  shard: `
layout(location = 0) in vec3 place;
layout(location = 1) in vec3 face;
layout(location = 2) in vec4 body;
layout(location = 3) in vec3 speed;
layout(location = 4) in vec3 spin;
layout(location = 5) in vec2 start;
uniform vec2 view; uniform float clock, strain;
out vec2 rest; out vec3 normal; out float inset; out float flight; out float chance;
mat3 turn(vec3 v) {
  float a = length(v); if (a < 1e-4) return mat3(1);
  vec3 k = v / a; float c = cos(a), s = sin(a), d = 1. - c;
  return mat3(c + k.x * k.x * d, k.y * k.x * d + k.z * s, k.z * k.x * d - k.y * s,
              k.x * k.y * d - k.z * s, c + k.y * k.y * d, k.z * k.y * d + k.x * s,
              k.x * k.z * d + k.y * s, k.y * k.z * d - k.x * s, c + k.z * k.z * d);
}
void main() {
  float t = max(0., clock - start.x);
  // Hang for a moment, then go.
  t = t * t / (t + .22);
  vec3 centre = vec3(body.yz, 0);
  vec3 arm = place - centre;
  arm.xy *= 1. - min(.5, 1.3 / body.w) * strain;
  mat3 m = turn(spin * t + spin * .011 * strain);
  vec3 p = centre + m * arm + speed * t + vec3(0, 900. * t * t, 0) + vec3(0, 0, (start.y - .7) * 9. * strain);
  normal = m * face; rest = place.xy; inset = body.x; flight = t; chance = start.y;
  float w = 1. - p.z / 1150.;
  gl_Position = vec4(p.x / view.x * 2. - 1., 1. - p.y / view.y * 2., -p.z / 6000. * w, w);
}`,

  glass: noiseGlsl + `
in vec2 rest; in vec3 normal; in float inset, flight, chance; out vec4 color;
uniform sampler2D photo, world; uniform vec2 paper, pixels; uniform float pulse, strain;
void main() {
  vec3 n = normalize(normal);
  vec2 here = gl_FragCoord.xy / pixels;
  float go = smoothstep(0., .12, flight);
  vec3 page = texture(photo, rest / paper).rgb;
  vec3 behind = texture(world, clamp(here + n.xy * .12, 0., 1.)).rgb;
  float side = 1. - smoothstep(.2, .5, abs(n.z));
  float lit = pow(max(0., dot(n, normalize(vec3(.35, -.55, .75)))), 24.) * go;
  float turned = 1. - abs(n.z);
  vec3 c = n.z > 0. ? page : behind * .9 + page * .12;
  c += blood(fract(turned * 1.6 + chance)) * (turned * .5 + lit * .8) * go;
  c += lit * .35;
  float bevel = 1. - smoothstep(.0, 2.4, inset);
  float leak = exp(-inset / 9.) * strain * (1. - go);
  c += bevel * (vec3(.55, .62, .8) * .7 + blood(chance) * .5) + blood(fract(chance + rest.x * .004)) * leak * .32;
  c = mix(c, blood(fract(chance * 3. + rest.y * .01)) * .8 + .22 + behind, side);
  color = vec4(c * (1. + pulse * .2), 1);
}`,

  blur: `
in vec2 uv; out vec4 color;
uniform sampler2D source; uniform vec2 hop;
void main() {
  vec3 c = texture(source, uv).rgb * .227;
  c += (texture(source, uv + hop * 1.385).rgb + texture(source, uv - hop * 1.385).rgb) * .316;
  c += (texture(source, uv + hop * 3.231).rgb + texture(source, uv - hop * 3.231).rgb) * .0703;
  color = vec4(c, 1);
}`,

  // What the cracks look through to.
  gap: `
out vec4 color;
uniform sampler2D world; uniform vec2 pixels;
void main() { color = vec4(texture(world, gl_FragCoord.xy / pixels).rgb * 2.2, 1); }`,
};
