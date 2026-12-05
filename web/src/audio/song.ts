// "Neon Commit": the generative synthwave song behind every story.
// One continuous track in A minor (Am - F - C - G). Slides never restart it;
// a slide only decides how many layers play through its `energy`:
//   0 intro   pad, slow arpeggio, warm bass swell
//   1 verse   + four-on-the-floor kick, gated snare, pulsing bass, 16th arp
//   2 build   + hats, lead hook
//   3 chorus  + open hats, brighter pad, crash on phrase starts
//   4 peak    + lead doubled an octave up

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

interface Chord {
  bass: number;
  pad: number[];
  arp: number[];
}

const progression: Chord[] = [
  { bass: 33, pad: [57, 60, 64, 67], arp: [69, 72, 76, 79] }, // Am7
  { bass: 29, pad: [53, 57, 60, 64], arp: [65, 69, 72, 76] }, // Fmaj7
  { bass: 36, pad: [55, 60, 64, 67], arp: [67, 72, 76, 79] }, // C/G
  { bass: 31, pad: [55, 59, 62, 67], arp: [67, 71, 74, 79] }, // G
];

// [sixteenth step in bar, midi, length in sixteenths]
type Phrase = [number, number, number][];
const hookA: Phrase[] = [
  [
    [0, 76, 3],
    [3, 74, 3],
    [6, 72, 2],
    [8, 69, 4],
    [12, 72, 2],
    [14, 74, 2],
  ],
  [
    [0, 69, 3],
    [3, 72, 3],
    [6, 77, 4],
    [10, 76, 2],
    [12, 72, 4],
  ],
  [
    [0, 76, 3],
    [3, 79, 3],
    [6, 76, 2],
    [8, 74, 4],
    [12, 72, 4],
  ],
  [
    [0, 74, 3],
    [3, 71, 3],
    [6, 67, 2],
    [8, 71, 2],
    [10, 74, 2],
    [12, 79, 4],
  ],
];
const hookB: Phrase[] = [
  [
    [0, 81, 3],
    [3, 79, 3],
    [6, 76, 2],
    [8, 72, 4],
    [12, 76, 4],
  ],
  [
    [0, 77, 3],
    [3, 76, 3],
    [6, 72, 2],
    [8, 69, 6],
    [14, 72, 2],
  ],
  [
    [0, 72, 2],
    [2, 74, 2],
    [4, 76, 4],
    [8, 79, 4],
    [12, 76, 4],
  ],
  [
    [0, 74, 4],
    [4, 71, 4],
    [8, 79, 8],
  ],
];
const arpOrders = [
  [0, 1, 2, 3],
  [0, 2, 1, 3],
  [3, 2, 1, 0],
  [0, 1, 3, 2],
];

interface Fx {
  dry: AudioNode;
  echo: AudioNode;
  space: AudioNode;
}

const effects = new WeakMap<AudioNode, Fx>();
const noises = new WeakMap<BaseAudioContext, AudioBuffer>();

function noise(context: BaseAudioContext) {
  let buffer = noises.get(context);
  if (!buffer) {
    buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 22222;
    for (let index = 0; index < data.length; index++) {
      seed = Math.imul(seed ^ (seed >>> 15), 2246822507) + 1;
      data[index] = ((seed >>> 0) / 4294967296) * 2 - 1;
    }
    noises.set(context, buffer);
  }
  return buffer;
}

function impulse(context: BaseAudioContext, seconds: number) {
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let seed = 1013 + channel * 7919;
    for (let index = 0; index < length; index++) {
      seed = Math.imul(seed ^ (seed >>> 13), 1597334677) + 1;
      const random = ((seed >>> 0) / 4294967296) * 2 - 1;
      data[index] = random * (1 - index / length) ** 2.6;
    }
  }
  return buffer;
}

/** Shared mix bus per output: glue compressor, dotted-8th echo, big room. */
function fx(output: AudioNode, beat: number): Fx {
  const existing = effects.get(output);
  if (existing) return existing;
  const context = output.context;
  const glue = context.createDynamicsCompressor();
  glue.threshold.value = -16;
  glue.ratio.value = 3;
  glue.attack.value = 0.01;
  glue.release.value = 0.2;
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -4;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.12;
  const trim = context.createGain();
  trim.gain.value = 0.8;
  glue.connect(limiter).connect(trim).connect(output);

  const echo = context.createGain();
  echo.gain.value = 0.32;
  const delay = context.createDelay(2);
  delay.delayTime.value = Math.min(1.9, beat * 0.75);
  const feedback = context.createGain();
  feedback.gain.value = 0.34;
  const tone = context.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 2600;
  echo.connect(delay).connect(tone).connect(feedback).connect(delay);
  tone.connect(glue);

  const space = context.createGain();
  space.gain.value = 0.3;
  const room = context.createConvolver();
  room.buffer = impulse(context, 2.4);
  space.connect(room).connect(glue);

  const created = { dry: glue, echo, space };
  effects.set(output, created);
  return created;
}

interface Tone {
  when: number;
  length: number;
  frequency: number;
  gain: number;
  type?: OscillatorType;
  detune?: number[];
  attack?: number;
  release?: number;
  cutoff?: number;
  cutoffEnd?: number;
  resonance?: number;
  glide?: number;
  sends?: [AudioNode, number][];
}

function tone(fx: Fx, voice: Tone) {
  const context = fx.dry.context;
  const {
    when,
    length,
    frequency,
    gain,
    type = 'sawtooth',
    detune = [0],
    attack = 0.008,
    release = 0.08,
    cutoff,
    cutoffEnd,
    resonance = 1,
    glide,
    sends = [],
  } = voice;
  const end = when + length + release;
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(0.0001, when);
  envelope.gain.exponentialRampToValueAtTime(gain, when + attack);
  envelope.gain.setValueAtTime(gain, Math.max(when + attack, when + length));
  envelope.gain.exponentialRampToValueAtTime(0.0001, end);
  let head: AudioNode = envelope;
  if (cutoff) {
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = resonance;
    filter.frequency.setValueAtTime(cutoff, when);
    if (cutoffEnd)
      filter.frequency.exponentialRampToValueAtTime(cutoffEnd, end);
    filter.connect(envelope);
    head = filter;
  }
  envelope.connect(fx.dry);
  for (const [target, amount] of sends) {
    const send = context.createGain();
    send.gain.value = amount;
    envelope.connect(send).connect(target);
  }
  for (const cents of detune) {
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.detune.value = cents;
    oscillator.frequency.setValueAtTime(frequency, when);
    if (glide)
      oscillator.frequency.exponentialRampToValueAtTime(glide, when + length);
    oscillator.connect(head);
    oscillator.start(when);
    oscillator.stop(end + 0.02);
    oscillator.onended = () => oscillator.disconnect();
  }
}

function hiss(
  fx: Fx,
  when: number,
  length: number,
  gain: number,
  filterType: BiquadFilterType,
  from: number,
  to = from,
  sends: [AudioNode, number][] = [],
  rise = false,
) {
  const context = fx.dry.context;
  const source = context.createBufferSource();
  source.buffer = noise(context);
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = filterType;
  filter.Q.value = filterType === 'bandpass' ? 1.4 : 0.7;
  filter.frequency.setValueAtTime(from, when);
  filter.frequency.exponentialRampToValueAtTime(to, when + length);
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(0.0001, when);
  if (rise) {
    envelope.gain.exponentialRampToValueAtTime(gain, when + length);
    envelope.gain.exponentialRampToValueAtTime(0.0001, when + length + 0.04);
  } else {
    envelope.gain.exponentialRampToValueAtTime(gain, when + 0.003);
    envelope.gain.exponentialRampToValueAtTime(0.0001, when + length);
  }
  source.connect(filter).connect(envelope).connect(fx.dry);
  for (const [target, amount] of sends) {
    const send = context.createGain();
    send.gain.value = amount;
    envelope.connect(send).connect(target);
  }
  source.start(when, (when * 7.31) % 0.9);
  source.stop(when + length + 0.06);
  source.onended = () => source.disconnect();
}

function kick(fx: Fx, when: number, gain: number) {
  tone(fx, {
    when,
    length: 0.05,
    release: 0.32,
    frequency: 150,
    glide: 44,
    type: 'sine',
    gain,
    attack: 0.002,
  });
  tone(fx, {
    when,
    length: 0.004,
    release: 0.02,
    frequency: 1400,
    type: 'triangle',
    gain: gain * 0.25,
    attack: 0.001,
  });
}

function snare(fx: Fx, when: number, gain: number) {
  hiss(fx, when, 0.22, gain, 'bandpass', 2100, 1500, [[fx.space, 1.2]]);
  tone(fx, {
    when,
    length: 0.03,
    release: 0.1,
    frequency: 210,
    glide: 160,
    type: 'triangle',
    gain: gain * 0.6,
    attack: 0.002,
    sends: [[fx.space, 0.6]],
  });
}

function hat(fx: Fx, when: number, gain: number, open = false) {
  hiss(fx, when, open ? 0.22 : 0.045, gain, 'highpass', 7600);
}

/** Every beat in the song goes through here, on one global clock. */
export function scheduleSongBeat(
  output: AudioNode,
  energy: number,
  seed: number,
  beat: number,
  when: number,
  beatSeconds: number,
) {
  const effect = fx(output, beatSeconds);
  const sixteenth = beatSeconds / 4;
  const bar = Math.floor(beat / 4);
  const inBar = beat % 4;
  const chord = progression[bar % 4] ?? progression[0]!;
  const level = Math.max(0, Math.min(4, Math.round(energy)));
  const hookTurn = Math.floor(bar / 4) % 2 === 0 ? hookA : hookB;
  const hook = hookTurn[bar % 4] ?? [];

  // Pad: re-struck each beat with a slow attack, so it "breathes" with the
  // kick like sidechain pumping.
  const bright = level >= 3;
  for (const note of chord.pad)
    tone(effect, {
      when,
      length: beatSeconds * 0.82,
      release: beatSeconds * 0.3,
      attack: level ? beatSeconds * 0.32 : beatSeconds * 0.5,
      frequency: hz(note),
      detune: [-9, 9],
      gain: level ? 0.018 : 0.036,
      cutoff: bright ? 2600 : level ? 1500 : 1100,
      sends: [[effect.space, 0.9]],
    });

  // Arpeggio: 8ths in the intro, 16ths once the verse starts.
  const order = arpOrders[(seed + Math.floor(bar / 8)) % arpOrders.length]!;
  for (let step = 0; step < 4; step++) {
    if (!level && step % 2) continue;
    const index = (inBar * 4 + step) % 4;
    const note = (chord.arp[order[index]!] ?? 69) + (level >= 3 ? 12 : 0);
    tone(effect, {
      when: when + step * sixteenth,
      length: sixteenth * 0.5,
      release: sixteenth * 1.2,
      frequency: hz(note),
      type: 'square',
      gain: level ? 0.022 : 0.03,
      cutoff: level ? 2400 : 1400,
      cutoffEnd: 600,
      sends: [[effect.echo, 0.8]],
    });
  }

  // Bass: one warm swell per bar in the intro, octave 8ths afterwards.
  if (!level) {
    if (inBar === 0)
      tone(effect, {
        when,
        length: beatSeconds * 3.4,
        release: beatSeconds * 0.5,
        attack: beatSeconds * 0.8,
        frequency: hz(chord.bass + 12),
        type: 'triangle',
        gain: 0.12,
      });
  } else {
    for (let half = 0; half < 2; half++)
      tone(effect, {
        when: when + half * sixteenth * 2,
        length: sixteenth * 1.5,
        release: 0.05,
        frequency: hz(chord.bass + (half ? 12 : 0)),
        detune: [0, 7],
        gain: 0.07 + level * 0.006,
        cutoff: 700 + level * 180,
        cutoffEnd: 240,
        resonance: 5,
      });
  }

  if (level >= 1) {
    kick(effect, when, 0.5 + level * 0.06);
    if (inBar === 1 || inBar === 3) snare(effect, when, 0.16 + level * 0.02);
  }
  if (level >= 2) hat(effect, when + sixteenth * 2, 0.05 + level * 0.008);
  if (level >= 3) {
    hat(effect, when + sixteenth, 0.026);
    hat(effect, when + sixteenth * 3, 0.026);
    if (inBar === 0 && bar % 4 === 0)
      hiss(effect, when, 1.6, 0.11, 'highpass', 4200, 3000, [
        [effect.space, 1],
      ]);
  }

  // Lead hook.
  if (level >= 2)
    for (const [step, note, steps] of hook) {
      if (Math.floor(step / 4) !== inBar) continue;
      const start = when + (step % 4) * sixteenth;
      const length = steps * sixteenth * 0.92;
      const octaves = level >= 4 ? [0, 12] : [0];
      for (const octave of octaves)
        tone(effect, {
          when: start,
          length,
          release: 0.14,
          attack: 0.012,
          frequency: hz(note + octave),
          detune: [-11, 11],
          gain: octave ? 0.016 : 0.034,
          cutoff: 3400,
          cutoffEnd: 1800,
          sends: [
            [effect.echo, 0.7],
            [effect.space, 0.5],
          ],
        });
    }
}

export function scheduleSongCue(
  output: AudioNode,
  cue: 'impact' | 'riser' | undefined,
  when: number,
  beatSeconds: number,
) {
  if (!cue) return;
  const effect = fx(output, beatSeconds);
  if (cue === 'impact') {
    tone(effect, {
      when,
      length: 0.1,
      release: 1.1,
      frequency: 90,
      glide: 30,
      type: 'sine',
      gain: 0.5,
      attack: 0.003,
    });
    hiss(effect, when, 2, 0.16, 'highpass', 3600, 2400, [[effect.space, 1.2]]);
    hiss(effect, when, 1.2, 0.12, 'bandpass', 5000, 300, [[effect.space, 1]]);
  } else {
    const length = beatSeconds * 4;
    hiss(
      effect,
      when,
      length,
      0.12,
      'bandpass',
      400,
      7000,
      [[effect.space, 0.8]],
      true,
    );
    tone(effect, {
      when,
      length,
      release: 0.05,
      attack: length * 0.9,
      frequency: hz(57),
      glide: hz(81),
      detune: [-12, 12],
      gain: 0.03,
      cutoff: 600,
      cutoffEnd: 5000,
      sends: [[effect.space, 0.6]],
    });
  }
}
