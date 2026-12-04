export function note(
  output: AudioNode,
  when: number,
  length: number,
  frequency: number,
  target: number,
  volume: number,
  type: OscillatorType = 'sine',
) {
  const oscillator = output.context.createOscillator();
  const envelope = output.context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, when);
  oscillator.frequency.exponentialRampToValueAtTime(target, when + length);
  envelope.gain.setValueAtTime(0.0001, when);
  envelope.gain.exponentialRampToValueAtTime(
    volume,
    when + Math.min(0.025, length / 4),
  );
  envelope.gain.exponentialRampToValueAtTime(0.0001, when + length);
  oscillator.connect(envelope).connect(output);
  oscillator.start(when);
  oscillator.stop(when + length);
  oscillator.onended = () => {
    oscillator.disconnect();
    envelope.disconnect();
  };
}

export function scheduleCue(
  output: AudioNode,
  cue: 'impact' | 'riser' | undefined,
  when: number,
  speed: number,
) {
  if (cue === 'impact') {
    note(output, when, 0.62 / speed, 128, 34, 0.48);
    note(output, when, 0.48 / speed, 740, 215, 0.16, 'triangle');
  } else if (cue === 'riser') {
    note(output, when, 0.9 / speed, 150, 920, 0.13, 'triangle');
  }
}
