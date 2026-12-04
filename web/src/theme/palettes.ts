import type { AgentId } from '../../../src/shared/schema.js';

export type PaletteVariant = 0 | 1 | 2;

export interface Palette {
  readonly colors: readonly [string, string, string, string, string];
  readonly text: string;
  readonly glow: string;
}

const palettes: Record<AgentId, readonly [Palette, Palette, Palette]> = {
  claude: [
    {
      colors: ['#0d0705', '#6b2c17', '#c15f3c', '#e8916d', '#f6e7d4'],
      text: '#f0a07f',
      glow: '#c15f3c',
    },
    {
      colors: ['#120906', '#8a3a1e', '#d97757', '#f2b38f', '#fff4e6'],
      text: '#f4b08f',
      glow: '#d97757',
    },
    {
      colors: ['#0a0605', '#3d1a10', '#a14a2c', '#d97757', '#f0e2cc'],
      text: '#e8916d',
      glow: '#7a3418',
    },
  ],
  codex: [
    {
      colors: ['#050505', '#26272c', '#6a6d78', '#c3c6cf', '#ffffff'],
      text: '#e9e9ec',
      glow: '#55575f',
    },
    {
      colors: ['#060607', '#1c1d22', '#4b4e58', '#9ea2ad', '#f2f3f5'],
      text: '#d4d6dc',
      glow: '#3a3c44',
    },
    {
      colors: ['#040404', '#303238', '#80838e', '#dadce2', '#ffffff'],
      text: '#ffffff',
      glow: '#6a6d78',
    },
  ],
  gemini: [
    {
      colors: ['#04050f', '#1b2a7a', '#3d7bff', '#a66cff', '#ffb3c4'],
      text: '#8fb4ff',
      glow: '#3d7bff',
    },
    {
      colors: ['#06040f', '#2e1a7a', '#8f5cff', '#ff7fa6', '#d8e4ff'],
      text: '#b79bff',
      glow: '#8f5cff',
    },
    {
      colors: ['#03060e', '#0f3a7a', '#2f9bff', '#7a8cff', '#e6d9ff'],
      text: '#7fc1ff',
      glow: '#2f9bff',
    },
  ],
};

export function getPalette(
  agent: AgentId = 'claude',
  variant: PaletteVariant = 0,
): Palette {
  return palettes[agent][variant];
}
