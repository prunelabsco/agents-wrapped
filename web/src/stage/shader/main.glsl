uniform vec2 uGrid;
uniform vec2 uResolution;
uniform vec2 uGlyphSize;
uniform float uGlyphCount;
uniform float uFade;
uniform float uImpact;
uniform vec3 uPalette[5];
uniform sampler2D uField;
uniform sampler2D uAtlas;

vec3 ramp(float brightness) {
  vec3 color = mix(uPalette[0], uPalette[1], smoothstep(0.0, 0.28, brightness));
  color = mix(color, uPalette[2], smoothstep(0.28, 0.52, brightness));
  color = mix(color, uPalette[3], smoothstep(0.52, 0.76, brightness));
  return mix(color, uPalette[4], smoothstep(0.76, 1.0, brightness));
}

void main() {
  vec2 gridPosition = gl_FragCoord.xy / uResolution * uGrid;
  vec2 cellUV = (floor(gridPosition) + 0.5) / uGrid;
  vec2 field = READ_TEXTURE(uField, cellUV).rg;
  float brightness = field.r * (1.2 + uImpact * 0.45);
  float glyph = min(floor(field.g * uGlyphCount), uGlyphCount - 1.0);
  vec2 tilePixel = mix(vec2(0.5), uGlyphSize - 0.5, fract(gridPosition));
  vec2 uv = (vec2(glyph * uGlyphSize.x, 0.0) + tilePixel) / (uGlyphSize * vec2(uGlyphCount, 1.0));
  float ink = READ_TEXTURE(uAtlas, uv).r;
  vec2 p = (cellUV - 0.5) * vec2(uResolution.x / uResolution.y, 1.0);
  vec3 base = uPalette[0] + uPalette[1] * smoothstep(0.15, 0.75, length(p * vec2(1.6, 1.0))) * 0.12;
  vec3 glow = ramp(brightness) * ink * 1.7 + ramp(brightness * 0.7) * brightness * 0.38;
  WRITE_COLOR = vec4(base + glow * uFade, 1.0);
}
