uniform vec2 uGrid;
uniform vec2 uResolution;
uniform float uTime;
uniform float uFrom;
uniform float uTo;
uniform float uMorph;
uniform float uEnergy;

float hash(float n) {
  return fract(sin(n * 127.1) * 43758.5453);
}

float hashCell(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hashCell(i), hashCell(i + vec2(1, 0)), f.x),
    mix(hashCell(i + vec2(0, 1)), hashCell(i + 1.0), f.x), f.y
  );
}

float field(vec2 p, vec2 warp, float mode) {
  float t = uTime;
  float energy = uEnergy;
  if (mode < 0.5) {
    vec2 q = p + warp * 0.03;
    q.x *= 1.25;
    float d = min(length(q - vec2(0.0, 0.78)), length(q + vec2(0.0, 0.78)));
    d *= 1.0 - 0.035 * energy;
    return pow(0.5 + 0.5 * cos(d * 58.0 - t * 1.8 - energy * 1.4), 1.8) * (1.0 - smoothstep(0.26, 0.7, d));
  }
  if (mode < 1.5) {
    float y = abs(p.y) + 0.035 * sin(p.x * 6.0 + t * 1.1) + 0.02 * sin(p.x * 11.0 - t * 1.7) + warp.y * 0.05;
    return pow(0.5 + 0.5 * cos(y * 48.0 - t * 2.2 - energy), 1.3) * smoothstep(0.17, 0.44, y);
  }
  if (mode < 2.5) {
    vec2 q = p - vec2(0.0, 0.12);
    q.y *= 1.9;
    q += warp * 0.06;
    float r = length(q);
    float a = atan(q.y, q.x);
    float spiral = 0.5 + 0.5 * cos(r * 22.0 - a + sin(a * 2.0 + t * 0.7) * 0.8 - t * 1.4 - energy * 0.8);
    float y = abs(p.y) + 0.03 * sin(p.x * 5.0 + t);
    return max(pow(spiral, 1.4) * (1.0 - smoothstep(0.14, 0.42, r)) * smoothstep(0.0, 0.07, r),
               smoothstep(0.3, 0.5, y) * (0.5 + 0.5 * cos(y * 40.0 - t * 2.0)) * 0.8);
  }
  if (mode < 3.5) {
    vec2 q = p + warp * 0.12;
    float d = min(length((q - vec2(-0.34, 0.5)) * vec2(1.0, 1.25)), length((q - vec2(0.36, -0.55)) * vec2(1.0, 1.2)));
    d = min(d, length(q - vec2(-0.4, -0.62)));
    return pow(0.5 + 0.5 * cos(d * 30.0 - t * 0.9), 1.1) * (1.0 - smoothstep(0.1, 0.5, d));
  }
  float r = length(p);
  float ray = (atan(p.y, p.x) / 6.2831853 + 0.5) * 70.0;
  float seed = hash(floor(ray));
  float z = fract(seed * 7.3 + t * (0.25 + seed * 0.5) * (1.0 + energy * 0.6));
  float head = z * 0.85;
  float tail = 0.06 + 0.3 * z * z;
  float line = abs(fract(ray) - 0.5) / (0.2 + r * 1.2);
  return smoothstep(head - tail, head, r) * (1.0 - smoothstep(head, head + 0.004, r))
    * (1.0 - smoothstep(0.0, 0.45, line)) * step(0.15, seed) * smoothstep(0.04, 0.18, r) * (0.6 + 0.6 * seed);
}

void main() {
  vec2 p = (gl_FragCoord.xy / uGrid - 0.5) * vec2(uResolution.x / uResolution.y, 1.0);
  vec2 warp = vec2(noise(p * 3.0 + uTime * 0.15), noise(p * 3.0 - uTime * 0.12 + 9.0)) - 0.5;
  float brightness = field(p, warp, uTo);
  if (uMorph < 1.0) brightness = mix(field(p, warp, uFrom), brightness, uMorph);
  vec2 cell = floor(gl_FragCoord.xy);
  float flicker = hashCell(cell + floor(uTime * 6.0) * 0.37);
  float glyph = clamp(brightness * 1.35 + (flicker - 0.5) * 0.12, 0.0, 0.999);
  if (flicker > 0.985 && brightness > 0.08) glyph = hashCell(cell + uTime);
  WRITE_COLOR = vec4(clamp(brightness / 1.2, 0.0, 1.0), glyph, 0.0, 1.0);
}
