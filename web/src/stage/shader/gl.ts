/// <reference types="vite/client" />

import type { Palette } from '../../theme/palettes.js';
import { glyphHeight, glyphWidth, glyphs, makeGlyphAtlas } from './atlas.js';
import fieldSource from './field.glsl?raw';
import glyphSource from './main.glsl?raw';

export type ShaderMode = 0 | 1 | 2 | 3 | 4;

export interface ShaderFrame {
  mode: ShaderMode;
  fromMode?: ShaderMode;
  time?: number;
  energy?: number;
  impact?: number;
  reducedMotion?: boolean;
}

type GL = WebGLRenderingContext | WebGL2RenderingContext;
type ShaderCanvas = HTMLCanvasElement | OffscreenCanvas;

const columns = 60;
const rows = 68;

function compile(gl: GL, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

function buildProgram(gl: GL, version: 'webgl2' | 'webgl', source: string) {
  const modern = version === 'webgl2';
  const versionLine = modern ? '#version 300 es\n' : '';
  const precision =
    '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
  const vertex = compile(
    gl,
    gl.VERTEX_SHADER,
    `${versionLine}
${modern ? 'in' : 'attribute'} vec2 aPosition;
void main() { gl_Position = vec4(aPosition, 0.0, 1.0); }`,
  );
  const fragment = compile(
    gl,
    gl.FRAGMENT_SHADER,
    `${versionLine}${precision}
${modern ? 'out vec4 outputColor;\n#define WRITE_COLOR outputColor\n#define READ_TEXTURE texture' : '#define WRITE_COLOR gl_FragColor\n#define READ_TEXTURE texture2D'}
${source}`,
  );
  const program = vertex && fragment ? gl.createProgram() : null;
  if (program && vertex && fragment) {
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.bindAttribLocation(program, 0, 'aPosition');
    gl.linkProgram(program);
  }
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (program && gl.getProgramParameter(program, gl.LINK_STATUS))
    return program;
  gl.deleteProgram(program);
  return null;
}

function uniformLookup(gl: GL, program: WebGLProgram, names: string[]) {
  const locations = new Map(
    names.map((name) => [name, gl.getUniformLocation(program, name)]),
  );
  return (name: string) => locations.get(name) ?? null;
}

function textureParameters(gl: GL, filter: number) {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

function initialize(
  gl: GL,
  version: 'webgl2' | 'webgl',
  createCanvas: () => ShaderCanvas,
) {
  const fieldProgram = buildProgram(gl, version, fieldSource);
  const glyphProgram = buildProgram(gl, version, glyphSource);
  const triangle = gl.createBuffer();
  const atlas = gl.createTexture();
  const field = gl.createTexture();
  const framebuffer = gl.createFramebuffer();

  function dispose() {
    gl.deleteProgram(fieldProgram);
    gl.deleteProgram(glyphProgram);
    gl.deleteBuffer(triangle);
    gl.deleteTexture(atlas);
    gl.deleteTexture(field);
    gl.deleteFramebuffer(framebuffer);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  function refreshAtlas() {
    if (gl.isContextLost()) return false;
    const source = makeGlyphAtlas(createCanvas);
    if (!source) return false;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, atlas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    textureParameters(gl, gl.LINEAR);
    return true;
  }

  if (
    !fieldProgram ||
    !glyphProgram ||
    !triangle ||
    !atlas ||
    !field ||
    !framebuffer ||
    !refreshAtlas()
  ) {
    dispose();
    return;
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, field);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    columns,
    rows,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null,
  );
  textureParameters(gl, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    field,
    0,
  );
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
    dispose();
    return;
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const fieldUniform = uniformLookup(gl, fieldProgram, [
    'uGrid',
    'uResolution',
    'uTime',
    'uFrom',
    'uTo',
    'uMorph',
    'uEnergy',
  ]);
  const glyphUniform = uniformLookup(gl, glyphProgram, [
    'uGrid',
    'uResolution',
    'uGlyphSize',
    'uGlyphCount',
    'uFade',
    'uImpact',
    'uPalette[0]',
    'uField',
    'uAtlas',
  ]);
  gl.useProgram(glyphProgram);
  gl.uniform2f(glyphUniform('uGrid'), columns, rows);
  gl.uniform2f(glyphUniform('uGlyphSize'), glyphWidth, glyphHeight);
  gl.uniform1f(glyphUniform('uGlyphCount'), glyphs.length);
  gl.uniform1i(glyphUniform('uField'), 0);
  gl.uniform1i(glyphUniform('uAtlas'), 1);
  gl.useProgram(fieldProgram);
  gl.uniform2f(fieldUniform('uGrid'), columns, rows);
  let uploadedColors: Palette['colors'] | undefined;

  const draw = (
    width: number,
    height: number,
    elapsed: number,
    frame: ShaderFrame,
    colors: Palette['colors'],
  ) => {
    if (gl.isContextLost()) return false;
    const duration = frame.reducedMotion ? 200 : 600;
    const from = frame.fromMode ?? frame.mode;
    const phase =
      from === frame.mode ? 1 : Math.min(1, Math.max(0, elapsed / duration));
    const mode = frame.reducedMotion && phase < 0.5 ? from : frame.mode;
    const morph = frame.reducedMotion ? 1 : phase * phase * (3 - 2 * phase);
    const fade = frame.reducedMotion ? Math.abs(phase * 2 - 1) : 1;
    const time = (frame.time ?? elapsed) / (frame.reducedMotion ? 4000 : 1000);

    gl.useProgram(fieldProgram);
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.viewport(0, 0, columns, rows);
    gl.uniform2f(fieldUniform('uResolution'), width, height);
    gl.uniform1f(fieldUniform('uTime'), time);
    gl.uniform1f(fieldUniform('uFrom'), from);
    gl.uniform1f(fieldUniform('uTo'), mode);
    gl.uniform1f(fieldUniform('uMorph'), morph);
    gl.uniform1f(fieldUniform('uEnergy'), frame.energy ?? 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(glyphProgram);
    if (uploadedColors !== colors) {
      const rgb = colors.flatMap((color) => {
        const value = Number.parseInt(color.slice(1), 16);
        return [
          (value >> 16) / 255,
          ((value >> 8) & 255) / 255,
          (value & 255) / 255,
        ];
      });
      gl.uniform3fv(glyphUniform('uPalette[0]'), rgb);
      uploadedColors = colors;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.uniform2f(glyphUniform('uResolution'), width, height);
    gl.uniform1f(glyphUniform('uFade'), fade);
    gl.uniform1f(
      glyphUniform('uImpact'),
      frame.reducedMotion ? 0 : (frame.impact ?? 0),
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  };

  return { draw, refreshAtlas, dispose };
}

export function createAsciiShader(createCanvas: () => ShaderCanvas) {
  for (const version of ['webgl2', 'webgl'] as const) {
    const canvas = createCanvas();
    const context = canvas.getContext(version, {
      alpha: false,
      antialias: false,
    });
    if (!context || !('clearColor' in context)) continue;
    const shader = initialize(context, version, createCanvas);
    if (shader) return { canvas, ...shader };
  }
}
