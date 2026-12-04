import type { TwinId } from '../../shared/schema.ts';

export const twinArchetypes = {
  dawnArchitect: [0.05, 0.9, 0.65, 0],
  midnightArchitect: [0.95, 0.9, 0.65, 0],
  fireFighter: [0.25, 0.05, 0.9, 0],
  nightFixer: [0.9, 0.1, 0.95, 0],
  deskDetective: [0.1, 0.55, 0.05, 0],
  nightLibrarian: [0.9, 0.7, 0.05, 0],
  launchCaptain: [0.1, 0.5, 0.9, 1],
  midnightCaptain: [0.9, 0.5, 0.9, 1],
  crewCartographer: [0.15, 0.85, 0.1, 1],
  nightDispatcher: [0.9, 0.15, 0.25, 1],
  benchTinkerer: [0.45, 0.4, 0.55, 0],
  sprintConductor: [0.1, 0.1, 0.55, 1],
} as const satisfies Record<TwinId, readonly [number, number, number, number]>;
