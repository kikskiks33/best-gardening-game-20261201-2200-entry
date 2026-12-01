// All the sounds are made, not loaded: a few oscillators through a gain
// envelope, so the game ships no audio files and stays silent until the
// player has clicked something (browsers insist on that anyway).

let ctx = null;
let muted = false;

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

// One note: a triangle wave that slides a little and fades out.
function blip(freq, dur, type = 'triangle', vol = 0.12, slideTo = null) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

// A little noise burst for water — a buffer of static through a lowpass.
function splash() {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const len = Math.floor(ac.sampleRate * 0.18);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.14, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.18);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start();
}

export const sfx = {
  plant() { blip(320, 0.09, 'triangle', 0.1, 180); },
  water() { splash(); },
  harvest() { blip(660, 0.08, 'sine', 0.12); setTimeout(() => blip(880, 0.12, 'sine', 0.12), 70); },
  coin() { blip(990, 0.07, 'square', 0.05); setTimeout(() => blip(1320, 0.14, 'square', 0.05), 60); },
  weed() { blip(200, 0.12, 'sawtooth', 0.06, 120); },
  error() { blip(140, 0.16, 'square', 0.06, 110); },
  bee() { blip(520, 0.3, 'sine', 0.04, 760); },
  dawn() {
    [523, 659, 784].forEach((f, i) => setTimeout(() => blip(f, 0.22, 'sine', 0.09), i * 110));
  },
  festival() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.25, 'triangle', 0.1), i * 130));
  },
};
