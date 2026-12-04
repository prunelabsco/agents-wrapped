import type { AgentAdapter } from '../shared/schema.ts';
import { claudeAdapter } from './claude/index.ts';

import { codexAdapter } from './codex/index.ts';

import { geminiAdapter } from './gemini/index.ts';

export const adapters: readonly AgentAdapter[] = [
  claudeAdapter,
  codexAdapter,
  geminiAdapter,
];
