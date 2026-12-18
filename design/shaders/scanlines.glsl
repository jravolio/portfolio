precision highp float;

/** @resolution */
uniform vec2 u_resolution;

/** @content */
uniform sampler2D u_content;

/**
 * @label Line Height
 * @default 3
 * @range 2, 12
 */
uniform float u_line;

/**
 * @label Strength
 * @default 0.25
 * @range 0, 1
 */
uniform float u_strength;

/**
 * @label Glow
 * @default 0.3
 * @range 0, 1
 */
uniform float u_glow;

/**
 * @label Colour Split
 * @default 1
 * @range 0, 6
 */
uniform float u_split;

void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution;
  vec2 shift = vec2(u_split / u_resolution.x, 0.0);
  vec4 mid = texture2D(u_content, uv);
  float r = texture2D(u_content, uv + shift).r;
  float b = texture2D(u_content, uv - shift).b;
  vec3 color = vec3(r, mid.g, b);
  float line = 0.5 + 0.5 * sin(gl_FragCoord.y / u_line * 6.28318);
  color *= 1.0 - u_strength * (1.0 - line);
  color += color * u_glow * 0.25 * line;
  gl_FragColor = vec4(color, mid.a);
}
