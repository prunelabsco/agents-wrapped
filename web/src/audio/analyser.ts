import { beatMs, type MusicSlide } from './music';

export function createEnergyReader(analyser: AnalyserNode) {
  const spectrum = new Uint8Array(analyser.frequencyBinCount);
  return () => {
    analyser.getByteFrequencyData(spectrum);
    return Math.min(
      1,
      spectrum.subarray(0, 5).reduce((sum, bin) => sum + bin, 0) / 1050,
    );
  };
}

export function timedReaction(
  slide: MusicSlide,
  elapsed: number,
  reducedMotion: boolean,
  audioEnergy?: number,
) {
  const beat = (elapsed % beatMs) / beatMs;
  const energy = audioEnergy ?? (Math.exp(-beat * 7) * slide.energy) / 4;
  const impact =
    !reducedMotion && slide.cue === 'impact'
      ? Math.max(0, 1 - elapsed / 300) ** 2
      : 0;
  return { energy: reducedMotion ? energy / 4 : energy, impact };
}
