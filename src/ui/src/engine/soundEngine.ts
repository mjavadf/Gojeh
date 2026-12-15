import { ChimePreset, Phase } from './types';

let sharedCtx: AudioContext | null = null;
let activeCustomAudio: HTMLAudioElement | null = null;

export function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function getAudioContext(): AudioContext | null {
  return getSharedAudioContext();
}

/**
 * Plays the configured completion chime (4 synthesized Web Audio presets or a user-chosen audio file).
 */
export function playCompletionChime(
  completedPhase: Phase,
  volume: number,
  preset: ChimePreset = 'triad',
  customDataUrl?: string | null,
): void {
  const clampedVol = Math.min(1, Math.max(0, volume));
  if (clampedVol <= 0) return;

  if (preset === 'custom' && customDataUrl) {
    try {
      if (activeCustomAudio) {
        activeCustomAudio.pause();
        activeCustomAudio.currentTime = 0;
      }
      const audio = new Audio(customDataUrl);
      audio.volume = clampedVol;
      activeCustomAudio = audio;
      audio.play().catch(() => {
        playTriad(completedPhase, clampedVol);
      });
      return;
    } catch {
      // Fallback to acoustic triad if audio decoding fails
    }
  }

  switch (preset) {
    case 'bell':
      playWarmBell(completedPhase, clampedVol);
      break;
    case 'marimba':
      playSoftMarimba(completedPhase, clampedVol);
      break;
    case 'minimal':
      playMinimalTick(completedPhase, clampedVol);
      break;
    case 'triad':
    default:
      playTriad(completedPhase, clampedVol);
      break;
  }
}

function playTriad(completedPhase: Phase, volume: number): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes =
    completedPhase === 'focus'
      ? [
          { freq: 523.25, delay: 0.0, dur: 0.55 },
          { freq: 659.25, delay: 0.14, dur: 0.65 },
          { freq: 783.99, delay: 0.28, dur: 0.9 },
        ]
      : [
          { freq: 587.33, delay: 0.0, dur: 0.45 },
          { freq: 880.0, delay: 0.16, dur: 0.75 },
        ];

  const master = ctx.createGain();
  master.gain.setValueAtTime(Math.max(0.05, volume) * 0.28, now);
  master.connect(ctx.destination);

  for (const note of notes) {
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(note.freq, now + note.delay);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(note.freq * 2, now + note.delay);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.12, now + note.delay);

    gain.gain.setValueAtTime(0.0001, now + note.delay);
    gain.gain.exponentialRampToValueAtTime(1.0, now + note.delay + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + note.dur);

    osc.connect(gain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(master);

    osc.start(now + note.delay);
    overtone.start(now + note.delay);
    osc.stop(now + note.delay + note.dur + 0.05);
    overtone.stop(now + note.delay + note.dur + 0.05);
  }
}

function playWarmBell(completedPhase: Phase, volume: number): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const baseFreq = completedPhase === 'focus' ? 432 : 528;
  // Singing bowl / meditation bell harmonic ratios
  const partials = [
    { ratio: 1.0, amp: 1.0, dur: 2.2 },
    { ratio: 2.004, amp: 0.36, dur: 1.6 },
    { ratio: 2.756, amp: 0.18, dur: 1.15 },
    { ratio: 4.07, amp: 0.08, dur: 0.75 },
  ];

  const master = ctx.createGain();
  master.gain.setValueAtTime(Math.max(0.05, volume) * 0.25, now);
  master.connect(ctx.destination);

  for (const p of partials) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * p.ratio, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(p.amp, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + p.dur);

    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + p.dur + 0.06);
  }
}

function playSoftMarimba(completedPhase: Phase, volume: number): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes =
    completedPhase === 'focus'
      ? [
          { freq: 392.0, delay: 0.0 },
          { freq: 523.25, delay: 0.11 },
          { freq: 659.25, delay: 0.22 },
          { freq: 783.99, delay: 0.33 },
        ]
      : [
          { freq: 659.25, delay: 0.0 },
          { freq: 523.25, delay: 0.13 },
        ];

  const master = ctx.createGain();
  master.gain.setValueAtTime(Math.max(0.05, volume) * 0.3, now);
  master.connect(ctx.destination);

  for (const note of notes) {
    const t = now + note.delay;
    const body = ctx.createOscillator();
    const knock = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    const knockGain = ctx.createGain();

    body.type = 'sine';
    body.frequency.setValueAtTime(note.freq, t);
    bodyGain.gain.setValueAtTime(0.0001, t);
    bodyGain.gain.exponentialRampToValueAtTime(1.0, t + 0.008);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);

    // Wooden mallet 4th-harmonic transient
    knock.type = 'triangle';
    knock.frequency.setValueAtTime(note.freq * 4, t);
    knockGain.gain.setValueAtTime(0.0001, t);
    knockGain.gain.exponentialRampToValueAtTime(0.24, t + 0.004);
    knockGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);

    body.connect(bodyGain);
    knock.connect(knockGain);
    bodyGain.connect(master);
    knockGain.connect(master);

    body.start(t);
    knock.start(t);
    body.stop(t + 0.42);
    knock.stop(t + 0.08);
  }
}

function playMinimalTick(completedPhase: Phase, volume: number): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const freqs = completedPhase === 'focus' ? [880, 1174.66] : [987.77, 783.99];

  const master = ctx.createGain();
  master.gain.setValueAtTime(Math.max(0.05, volume) * 0.22, now);
  master.connect(ctx.destination);

  freqs.forEach((freq, idx) => {
    const t = now + idx * 0.13;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(1.0, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);

    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + 0.22);
  });
}

export function playSoftClick(volume: number): void {
  const ctx = getAudioContext();
  if (!ctx || volume <= 0) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(420, now);
  osc.frequency.exponentialRampToValueAtTime(220, now + 0.045);

  gain.gain.setValueAtTime(Math.min(1, volume) * 0.06, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.06);
}
