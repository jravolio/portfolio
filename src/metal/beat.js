/* global pieceAt, stray */
/** @typedef {{context: AudioContext, out: AudioNode}} Desk */

const sixteenth = 60 / 142 / 4;

/** The uvula's bell line, in sixteenths over four bars. */
const melody = new Map([
  [0, -3], [3, 0], [6, 4], [10, 3], [14, 0], [19, -3], [22, 0], [26, -4],
  [32, -7], [35, -3], [38, 0], [42, 3], [46, 0], [48, -2], [51, 2], [54, 5], [58, 4], [62, -1],
]);

/** Glass, hammer and whatever the teeth say, all synthesized. @param {Desk} desk @param {{metal: number}[]} teeth @param {string} track */
function makeBooth({ context, out }, teeth, track) {
  const rate = context.sampleRate;
  const noise = context.createBuffer(1, rate * 2, rate);
  const grain = noise.getChannelData(0);
  for (let i = 0; i < grain.length; i++) grain[i] = Math.random() * 2 - 1;

  const room = context.createConvolver();
  const tail = context.createBuffer(2, rate * 2.6, rate);
  for (let side = 0; side < 2; side++) {
    const wall = tail.getChannelData(side);
    for (let i = 0; i < wall.length; i++) wall[i] = (Math.random() * 2 - 1) * (1 - i / wall.length) ** 3.2;
  }
  room.buffer = tail;
  const wet = new window.GainNode(context, { gain: .32 });
  const glue = new window.DynamicsCompressorNode(context, { threshold: -14, ratio: 5, attack: .003, release: .16 });
  // The mouth itself: shut, it mumbles.
  const lips = new window.BiquadFilterNode(context, { type: "lowpass", frequency: 2e4, Q: .5 });
  const master = new window.GainNode(context, { gain: .4 });
  room.connect(wet).connect(glue).connect(lips).connect(master).connect(out);
  // Stopping fades the 808 and the reverb too, not only the notes to come.
  const level = to => { master.gain.cancelScheduledValues(0); master.gain.setTargetAtTime(to, context.currentTime, .02); };

  const drive = new window.WaveShaperNode(context, {
    curve: Float32Array.from({ length: 1024 }, (_, i) => Math.tanh((i / 511.5 - 1) * 3.2) * .82), oversample: "2x",
  });
  const low = new window.BiquadFilterNode(context, { type: "lowpass", frequency: 2600 });
  drive.connect(low).connect(glue);

  /** @type {AudioBuffer | undefined} */
  let song;
  let lead = 0, mix = 0, wrong = 1;
  const strip = new window.GainNode(context, { gain: 0 });
  strip.connect(lips);
  context.decodeAudioData(Uint8Array.from(window.atob(track.split(",")[1]), c => c.charCodeAt(0)).buffer).then(buffer => {
    lead = buffer.getChannelData(0).findIndex(level => Math.abs(level) > .1) / buffer.sampleRate - .0008;
    song = buffer;
  });

  /** @param {number} piece */
  function chop(piece, at = context.currentTime + .004) {
    if (!song || !mix) return;
    const length = 4 * sixteenth, seam = .003;
    const source = new window.AudioBufferSourceNode(context, { buffer: song, playbackRate: 1 + stray(piece)[0] * .03 * wrong });
    const gate = new window.GainNode(context, { gain: 0 });
    gate.gain.setValueAtTime(0, at);
    gate.gain.linearRampToValueAtTime(1, at + seam);
    gate.gain.setValueAtTime(1, at + length);
    gate.gain.linearRampToValueAtTime(0, at + length + seam);
    source.connect(gate).connect(strip);
    source.start(at, lead + piece * length);
    source.stop(at + length + seam);
  }

  /** An envelope that falls to silence, wired to the dry and wet buses. */
  function fade(at, level, length, send = 0, bus = /** @type {AudioNode} */ (glue)) {
    const gain = new window.GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + .002);
    gain.gain.exponentialRampToValueAtTime(.0001, at + length);
    gain.connect(bus);
    if (send) gain.connect(new window.GainNode(context, { gain: send })).connect(room);
    return gain;
  }
  /** @param {AudioNode | AudioParam} bus */
  function tone(at, frequency, length, bus, type = /** @type {OscillatorType} */ ("sine")) {
    const osc = new window.OscillatorNode(context, { type, frequency });
    osc.connect(/** @type {AudioNode} */ (bus));
    osc.start(at);
    osc.stop(at + length + .05);
    return osc;
  }
  function hiss(at, length, type, frequency, q, bus) {
    const source = new window.AudioBufferSourceNode(context, { buffer: noise });
    source.connect(new window.BiquadFilterNode(context, { type, frequency, Q: q })).connect(bus);
    source.start(at, Math.random());
    source.stop(at + length);
  }

  /** @param {number} force 1 for a crack, 3 for the whole pane */
  function smash(force) {
    level(.4);
    const at = context.currentTime + .004;
    const thud = tone(at, 210, .2, fade(at, .5, .2));
    thud.frequency.exponentialRampToValueAtTime(48, at + .12);
    hiss(at, .09, "bandpass", 2800, .6, fade(at, .5, .09, .3));
    hiss(at, .05 + force * .22, "highpass", 4200, .4, fade(at, .11 * force, .05 + force * .2, .4));
    for (let i = 0; i < 7 * force ** 1.5; i++) {
      const wait = Math.random() ** 2 * .34 * force;
      const length = .06 + Math.random() * .16 * force;
      tone(at + wait, 1900 + Math.random() ** 1.4 * 7600, length, fade(at + wait, .05 + Math.random() * .05, length, .5));
    }
    if (force > 2) {
      const drop = tone(at, 74, 2.2, fade(at, .6, 2.2, 0, drive));
      drop.frequency.exponentialRampToValueAtTime(30, at + 1.6);
    }
  }

  /** The hammer on a tooth. Each one rings its own note. @param {number} i @param {number} metal */
  function clank(i, metal) {
    const at = context.currentTime + .004;
    const root = 220 * 2 ** ([0, 3, 5, 7, 10][i % 5] / 12 + (i >> 3) * .5);
    const ring = metal ? 1 : .3;
    hiss(at, .03, "bandpass", 3600, .8, fade(at, .4, .03, .2));
    [1, 2.76, 5.4, 8.93].forEach((partial, k) => {
      const length = .9 * ring / (1 + k * .6);
      tone(at, root * partial, length, fade(at, .2 / (1 + k * .5), length, .5));
    });
  }

  const note = semitones => 440 * 2 ** (semitones / 12);
  // The bass follows four bars. The last 808 of a bar can slide to a second note.
  const roots = [[-39, -36], [-39, -31], [-43, -40], [-38, -26]];
  const songRoots = [[-37, -30], [-41, -34]];

  let step = 0, next = 0, timer = 0, origin = Infinity;

  function hat(at, level) {
    hiss(at, .045, "highpass", 8200, .9, fade(at, level, .04));
  }
  function bass(at, index) {
    const [root, slide] = mix > .5 ? songRoots[(pieceAt((index >> 2) % 32, wrong) >> 2) % 2] : roots[(index >> 4) % 4];
    let length = 1;
    while (length < 5 && ![0, 16].some(row => teeth[(index + length) % 16 + row].metal === 3)) length++;
    const hold = length * sixteenth + .16;
    const osc = tone(at, note(root) * 3.4, hold, fade(at, .62 - .22 * mix, hold, 0, drive));
    osc.frequency.exponentialRampToValueAtTime(note(root), at + .035);
    if (index % 16 > 9) {
      osc.frequency.setValueAtTime(note(root), at + hold * .42);
      osc.frequency.exponentialRampToValueAtTime(note(slide), at + hold * .7);
    }
    hiss(at, .02, "lowpass", 1800, .5, fade(at, .3, .02));
  }
  function clap(at) {
    hiss(at, .2, "bandpass", 1700, .7, fade(at, .6, .19, .35));
    hiss(at + .012, .14, "highpass", 3200, .5, fade(at + .012, .34, .13, .25));
    tone(at, 196, .1, fade(at, .3, .1), "triangle");
  }

  function play(index, at) {
    const tooth = index % 16;
    if (index % 4 === 0) chop(pieceAt((index >> 2) % 32, wrong), at);
    // The same metal above and below sounds once.
    for (const metal of new Set([teeth[tooth].metal, teeth[tooth + 16].metal])) {
      if (metal === 1) hat(at, tooth % 4 ? .2 : .3);
      if (metal === 2) for (let i = 0; i < 4; i++) hat(at + sixteenth * i / 2, .14 + .04 * i);
      if (metal === 3) bass(at, index);
      if (metal === 4) clap(at);
    }
    const pitch = melody.get(index % 64);
    if (pitch !== undefined && index >= 16 && mix < .9) {
      const ring = fade(at, .17 * (1 - mix), 1.1, .9);
      tone(at, note(pitch), 1.1, ring);
      tone(at, note(pitch) * 2.756, .3, fade(at, .07 * (1 - mix), .3, .7));
      tone(at, note(pitch) * 1.004, 1.1, ring, "triangle");
    }
  }

  function schedule() {
    while (next < context.currentTime + .14) {
      play(step++, next);
      next += sixteenth;
    }
  }
  /** @param {number} open 0 for shut, 1 for wide open */
  function muffle(open) {
    lips.frequency.setTargetAtTime(open === 1 ? 2e4 : 170 * 45 ** open, context.currentTime, .03);
    lips.Q.setTargetAtTime(open === 1 ? .5 : 2.5 - 2 * open, context.currentTime, .03);
  }
  return {
    smash, clank, chop, muffle,
    /** @param {{loose: number, scramble: number, wrong: number}} way */
    follow(way) {
      ({ loose: mix, wrong } = way);
      strip.gain.setTargetAtTime(mix, context.currentTime, .05);
      muffle(1 - .45 * way.scramble);
    },
    start(delay = 0) {
      window.clearInterval(timer);
      level(.4);
      step = 0;
      next = origin = context.currentTime + delay;
      timer = window.setInterval(schedule, 40);
      schedule();
    },
    stop() { window.clearInterval(timer); level(0); origin = Infinity; },
    /** Sixteenths since the beat began, as heard. Null while it rests. */
    position() { return origin === Infinity ? null : (context.currentTime - (context.outputLatency || 0) - origin) / sixteenth; },
  };
}
