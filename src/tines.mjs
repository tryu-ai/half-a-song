import { RATE, TICK, LEAD, PART } from "./score.mjs";

// Offline additive synthesis. Each tine has a short strike, a wooden attack and
// several partials that decay separately. No clock callbacks drive the music.
const sampleBank = new Map();
function bell(kind, midi) {
  const id = kind * 128 + midi;
  if (sampleBank.has(id)) return sampleBank.get(id);
  const f = 440 * Math.pow(2, (midi - 69) / 12);
  const tick = (2 * Math.PI * f) / RATE;
  const len = [2.7, 2.55, 2.95, 2.25][kind];
  const tap = [0.003, 0.002, 0.032, 0.085][kind];
  const modes = [
    [
      [1, 0.83, 2.7],
      [2, 0.265, 4.4],
      [2.995, 0.095, 7],
      [4.015, 0.06, 10],
      [5.994, 0.055, 18],
      [7.19, 0.065, 24],
    ],
    [
      [1, 0.8, 2.1],
      [2.003, 0.185, 5],
      [2.99, 0.081, 7],
      [4.22, 0.04, 13],
      [6.27, 0.03, 25],
    ],
    [
      [1, 0.86, 2.3],
      [2, 0.34, 4.4],
      [3, 0.12, 6],
      [3.992, 0.038, 9],
    ],
    [
      [1, 0.82, 2.4],
      [1.004, 0.34, 3.8],
      [2.001, 0.1, 4.5],
      [2.995, 0.024, 6],
    ],
  ][kind];
  const n = Math.round(RATE * len);
  const x = new Float32Array(n);
  for (const [mult, level, loss] of modes) {
    const decay = Math.exp(-loss / RATE),
      w = tick * mult;
    let a = level;
    for (let j = 0; j < n; j++) {
      x[j] += a * Math.sin(w * j);
      a *= decay;
    }
  }
  // A tiny deterministic strike. The same score always exports the same waveform.
  let state = 4346 + midi,
    prev = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    if (kind < 2 && i < RATE * 0.08) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      prev = 0.68 * prev + 0.32 * (state / 2147483648 - 1);
      x[i] += prev * 0.34 * Math.exp(-95 * t);
    }
    x[i] *= (1 - Math.exp(-t / tap)) * Math.min(1, (n - i) / (RATE * 0.2));
  }
  sampleBank.set(id, x);
  return x;
}
function mix(channels, wave, when, gain, pan) {
  const start = Math.round(when * RATE);
  const n = Math.min(wave.length, channels[0].length - start);
  const l = gain * Math.sqrt((1 - pan) * 0.5);
  const r = gain * Math.sqrt((1 + pan) * 0.5);
  for (let j = 0; j < n; j++) {
    channels[0][start + j] += wave[j] * l;
    channels[1][start + j] += wave[j] * r;
  }
}
export function touchTone(hand, pitch) {
  const x = bell(hand, pitch);
  const ch = new Float32Array(RATE);
  for (let k = 0; k < ch.length; k++)
    ch[k] = 0.31 * x[k] * Math.min(1, (RATE - k) / (RATE * 0.26));
  return [ch];
}
// Root and two quiet supporting notes. Octaves leave the five melody lanes clear.
const chords = [
  [36, 43, 52],
  [33, 40, 48],
  [29, 41, 48],
  [31, 38, 50],
  [33, 45, 52],
  [40, 47, 55],
  [29, 41, 48],
  [31, 43, 50],
  [36, 43, 52],
  [40, 47, 55],
  [29, 36, 45],
  [33, 40, 52],
  [29, 41, 48],
  [31, 38, 50],
  [36, 43, 52],
  [36, 48, 55],
];
export function render(sheet, backing = true) {
  const n = Math.round(sheet.seconds * RATE);
  const ch = [new Float32Array(n), new Float32Array(n)];
  if (backing) {
    const start = (sheet.steps[0].mask - 1) * 4;
    for (let j = 0; j < sheet.steps.length / 2; j++) {
      const idx = (start + j) % chords.length;
      const [root, fifth, tint] = chords[idx];
      const at = LEAD + 2 * j * TICK;
      const grow = idx < 4 ? 0.7 : idx < 8 ? 0.8 : idx < 12 ? 0.91 : 1;
      const end = idx === 15;
      mix(ch, bell(2, root), at + 0.01, 0.32 * grow, 0);
      mix(ch, bell(3, fifth), at + 0.046, 0.098 * grow, 0.36);
      mix(ch, bell(3, tint), at + 0.25 * TICK, 0.08 * grow, -0.31);
      if (idx >= 8 && !end)
        mix(ch, bell(0, fifth + 12), at + 1.5 * TICK, 0.066, 0.18);
      if (idx >= 12 && !end)
        mix(ch, bell(0, tint), at + 0.5 * TICK, 0.075, -0.26);
    }
  }
  for (const v of sheet.voices) {
    const level = (v.hand ? 0.324 : 0.39) * (v.beat % 4 === 0 ? 1.08 : 1);
    mix(ch, bell(v.hand, v.pitch), v.at, level, v.hand ? 0.29 : -0.29);
  }
  // Reflections are stereo, but both parts remain audible on one phone speaker.
  const early = Math.round(0.067 * RATE),
    late = Math.round(TICK * 0.75 * RATE);
  for (let i = early; i < n; i++) {
    const [a, b] = ch;
    a[i] += 0.1 * b[i - early] + (i >= late ? 0.128 * b[i - late] : 0);
    b[i] += 0.1 * a[i - early] + (i >= late ? 0.128 * a[i - late] : 0);
  }
  for (const a of ch)
    for (let j = 0; j < n; j++) {
      a[j] =
        0.926 * Math.tanh(a[j] * 1.42) * Math.min(1, (n - j) / (RATE * 0.44));
    }
  return ch;
}
export function wav(ch) {
  const size = ch[0].length * ch.length * 2;
  const view = new DataView(new ArrayBuffer(44 + size));
  let o = 0;
  function label(s) {
    for (const c of s) view.setUint8(o++, c.charCodeAt(0));
  }
  function u32(v) {
    view.setUint32(o, v, true);
    o += 4;
  }
  function u16(v) {
    view.setUint16(o, v, true);
    o += 2;
  }
  label("RIFF");
  u32(36 + size);
  label("WAVE");
  label("fmt ");
  u32(16);
  u16(1);
  u16(ch.length);
  u32(RATE);
  u32(RATE * 2 * ch.length);
  u16(2 * ch.length);
  u16(16);
  label("data");
  u32(size);
  for (let i = 0; i < ch[0].length; i++)
    for (const a of ch) {
      view.setInt16(
        o,
        Math.round(32767 * Math.max(-1, Math.min(1, a[i]))),
        true,
      );
      o += 2;
    }
  return new Uint8Array(view.buffer);
}
