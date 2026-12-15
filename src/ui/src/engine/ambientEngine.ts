import { getSharedAudioContext } from './soundEngine';
import { AmbientMix, AmbientSoundId, clampAmbientTone } from './types';

const FADE_IN_SEC = 0.85;
const FADE_OUT_SEC = 0.65;
const LAYER_RAMP_SEC = 0.22;

/**
 * Real-time infinite stereo noise generator running on the Web Audio rendering thread.
 * Produces decorrelated Left/Right true-spectrum White (0 dB/oct), Pink (-3 dB/oct,
 * Paul Kellet 7-pole), and Brown (-6 dB/oct, sample-rate-invariant 18 Hz leaky integrator)
 * with zero loop repetition and matched perceptual loudness.
 */
const NOISE_WORKLET_SOURCE = `
class GojehNoiseProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'brown', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'pink', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'white', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'speech', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' }
    ];
  }

  constructor() {
    super();
    this.channels = [this._newState(), this._newState()];
    this.speechChannels = [this._newState(), this._newState()];
    this.brownPole = Math.exp((-2 * Math.PI * 18) / sampleRate);
    this.brownOneMinusPole = 1 - this.brownPole;
    this.brownScale = 10.6 * Math.sqrt(sampleRate / 48000);
    this.pinkScale = 0.064;
    this.whiteScale = 0.135;

    // Warm up pink & brown filter states so playback begins in full steady-state spectrum
    for (let ch = 0; ch < 2; ch++) {
      const s = this.channels[ch];
      const sp = this.speechChannels[ch];
      for (let i = 0; i < 1024; i++) {
        const w = Math.random() * 2 - 1;
        s.b0 = 0.99886 * s.b0 + w * 0.0555179;
        s.b1 = 0.99332 * s.b1 + w * 0.0750759;
        s.b2 = 0.96900 * s.b2 + w * 0.1538520;
        s.b3 = 0.86650 * s.b3 + w * 0.3104856;
        s.b4 = 0.55000 * s.b4 + w * 0.5329522;
        s.b5 = -0.7616 * s.b5 - w * 0.0168980;
        s.b6 = w * 0.115926;
        s.brown = this.brownPole * s.brown + this.brownOneMinusPole * w;

        const ws = Math.random() * 2 - 1;
        sp.b0 = 0.99886 * sp.b0 + ws * 0.0555179;
        sp.b1 = 0.99332 * sp.b1 + ws * 0.0750759;
        sp.b2 = 0.96900 * sp.b2 + ws * 0.1538520;
        sp.b3 = 0.86650 * sp.b3 + ws * 0.3104856;
        sp.b4 = 0.55000 * sp.b4 + ws * 0.5329522;
        sp.b5 = -0.7616 * sp.b5 - ws * 0.0168980;
        sp.b6 = ws * 0.115926;
      }
    }
  }

  _newState() {
    return { b0: 0, b1: 0, b2: 0, b3: 0, b4: 0, b5: 0, b6: 0, brown: 0 };
  }

  process(_inputs, outputs, parameters) {
    const mainOut = outputs[0];
    const speechOut = outputs[1];
    if (!mainOut || mainOut.length === 0) return true;

    const gBrown = parameters.brown[0];
    const gPink = parameters.pink[0];
    const gWhite = parameters.white[0];
    const gSpeech = parameters.speech[0];

    const runBrown = gBrown > 0.0005;
    const runPink = gPink > 0.0005;
    const runWhite = gWhite > 0.0005;
    const runSpeech = gSpeech > 0.0005;

    for (let ch = 0; ch < mainOut.length; ch++) {
      const out = mainOut[ch];
      const s = this.channels[ch % 2];

      if (!runBrown && !runPink && !runWhite) {
        out.fill(0);
      } else {
        for (let i = 0; i < out.length; i++) {
          let sample = 0;

          if (runWhite) {
            const w = Math.random() * 2 - 1;
            sample += w * this.whiteScale * gWhite;
          }

          if (runPink) {
            const w = Math.random() * 2 - 1;
            s.b0 = 0.99886 * s.b0 + w * 0.0555179;
            s.b1 = 0.99332 * s.b1 + w * 0.0750759;
            s.b2 = 0.96900 * s.b2 + w * 0.1538520;
            s.b3 = 0.86650 * s.b3 + w * 0.3104856;
            s.b4 = 0.55000 * s.b4 + w * 0.5329522;
            s.b5 = -0.7616 * s.b5 - w * 0.0168980;
            const pink = s.b0 + s.b1 + s.b2 + s.b3 + s.b4 + s.b5 + s.b6 + w * 0.5362;
            s.b6 = w * 0.115926;
            sample += pink * this.pinkScale * gPink;
          }

          if (runBrown) {
            const w = Math.random() * 2 - 1;
            s.brown = this.brownPole * s.brown + this.brownOneMinusPole * w;
            sample += s.brown * this.brownScale * gBrown;
          }

          if (sample > 0.95) sample = 0.95 + Math.tanh((sample - 0.95) * 2) * 0.04;
          else if (sample < -0.95) sample = -0.95 + Math.tanh((sample + 0.95) * 2) * 0.04;

          out[i] = sample;
        }
      }

      if (speechOut && speechOut[ch]) {
        const sOut = speechOut[ch];
        if (!runSpeech) {
          sOut.fill(0);
        } else {
          const sp = this.speechChannels[ch % 2];
          for (let i = 0; i < sOut.length; i++) {
            const ws = Math.random() * 2 - 1;
            sp.b0 = 0.99886 * sp.b0 + ws * 0.0555179;
            sp.b1 = 0.99332 * sp.b1 + ws * 0.0750759;
            sp.b2 = 0.96900 * sp.b2 + ws * 0.1538520;
            sp.b3 = 0.86650 * sp.b3 + ws * 0.3104856;
            sp.b4 = 0.55000 * sp.b4 + ws * 0.5329522;
            sp.b5 = -0.7616 * sp.b5 - ws * 0.0168980;
            const pink = sp.b0 + sp.b1 + sp.b2 + sp.b3 + sp.b4 + sp.b5 + sp.b6 + ws * 0.5362;
            sp.b6 = ws * 0.115926;
            sOut[i] = pink * this.pinkScale * gSpeech;
          }
        }
      }
    }

    return true;
  }
}

registerProcessor('gojeh-noise-processor', GojehNoiseProcessor);
`;

const workletReadyMap = new WeakMap<AudioContext, Promise<boolean>>();

function ensureNoiseWorklet(ctx: AudioContext): Promise<boolean> {
  const existing = workletReadyMap.get(ctx);
  if (existing) return existing;

  if (!ctx.audioWorklet) {
    const failed = Promise.resolve(false);
    workletReadyMap.set(ctx, failed);
    return failed;
  }

  const blob = new Blob([NOISE_WORKLET_SOURCE], { type: 'application/javascript' });
  const url = URL.createObjectURL(blob);

  const promise = ctx.audioWorklet
    .addModule(url)
    .then(() => true)
    .catch(() => false)
    .finally(() => {
      URL.revokeObjectURL(url);
    });

  workletReadyMap.set(ctx, promise);
  return promise;
}

/** Fallback 24s decorrelated stereo buffer generator if AudioWorklet is unavailable. */
function createFallbackNoiseBuffer(ctx: AudioContext, id: AmbientSoundId): AudioBuffer {
  const sr = ctx.sampleRate;
  const length = sr * 24;
  const fadeSamples = Math.floor(sr * 0.4);
  const rawLength = length + fadeSamples;
  const buffer = ctx.createBuffer(2, length, sr);

  const brownPole = Math.exp((-2 * Math.PI * 18) / sr);
  const brownOneMinusPole = 1 - brownPole;
  const brownScale = 10.6 * Math.sqrt(sr / 48000);

  for (let ch = 0; ch < 2; ch++) {
    const raw = new Float32Array(rawLength);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    let brown = 0;

    for (let i = 0; i < 1024; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      b6 = w * 0.115926;
      brown = brownPole * brown + brownOneMinusPole * w;
    }

    for (let i = 0; i < rawLength; i++) {
      const w = Math.random() * 2 - 1;
      if (id === 'white') {
        raw[i] = w * 0.135;
      } else if (id === 'pink' || id === 'speech') {
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.016898;
        const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
        b6 = w * 0.115926;
        raw[i] = pink * 0.064;
      } else {
        brown = brownPole * brown + brownOneMinusPole * w;
        raw[i] = Math.max(-0.98, Math.min(0.98, brown * brownScale));
      }
    }

    const out = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) out[i] = raw[i];
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples;
      out[i] = raw[i] * Math.sin(t * Math.PI * 0.5) + raw[length + i] * Math.cos(t * Math.PI * 0.5);
    }
  }

  return buffer;
}

interface FallbackLayer {
  src: AudioBufferSourceNode;
  gain: GainNode;
}

/**
 * Infinite-stream stereo White, Pink, and Brown noise engine with Baxandall Tone EQ,
 * smooth fades, chime ducking, and zero idle CPU.
 */
export class AmbientEngine {
  private subSonicHp: BiquadFilterNode | null = null;
  private speechHp: BiquadFilterNode | null = null;
  private speechPeak: BiquadFilterNode | null = null;
  private speechConsonant: BiquadFilterNode | null = null;
  private speechLp: BiquadFilterNode | null = null;
  private speechTrim: GainNode | null = null;
  private lowShelf: BiquadFilterNode | null = null;
  private highShelf: BiquadFilterNode | null = null;
  private toneLp: BiquadFilterNode | null = null;
  private masterGain: GainNode | null = null;
  private duckGain: GainNode | null = null;

  private workletNode: AudioWorkletNode | null = null;
  private fallbackLayers = new Map<AmbientSoundId, FallbackLayer>();
  private fallbackBuffers = new Map<AmbientSoundId, AudioBuffer>();

  private active = false;
  private startingWorklet = false;
  private volume = 0.5;
  private tone = 0;
  private mix: AmbientMix = {};
  private teardownTimer: number | null = null;
  private duckRestoreTimer: number | null = null;

  public update(active: boolean, masterVolume: number, mix: AmbientMix, tone = 0): void {
    const nextVol = Math.min(1, Math.max(0, masterVolume));
    const nextTone = clampAmbientTone(tone);
    const hasAnyLayer = (['brown', 'pink', 'white', 'speech'] as AmbientSoundId[]).some(
      (id) => (mix[id] ?? 0) > 0.001,
    );
    const shouldPlay = active && hasAnyLayer && nextVol > 0.001;

    this.volume = nextVol;
    this.tone = nextTone;
    this.mix = { ...mix };

    if (shouldPlay) {
      if (this.teardownTimer !== null) {
        window.clearTimeout(this.teardownTimer);
        this.teardownTimer = null;
      }

      const ctx = this.ensureBus();
      if (!ctx || !this.masterGain) return;

      this.applyTone(ctx, nextTone);

      const wasActive = this.active;
      this.active = true;

      if (this.workletNode) {
        this.applyWorkletMix(ctx, this.mix);
        this.rampMasterGain(ctx, this.scaledMasterGain(nextVol), wasActive ? 0.14 : FADE_IN_SEC);
      } else if (this.fallbackLayers.size > 0) {
        this.syncFallbackLayers(ctx, this.mix);
        this.rampMasterGain(ctx, this.scaledMasterGain(nextVol), wasActive ? 0.14 : FADE_IN_SEC);
      } else if (!this.startingWorklet) {
        this.startingWorklet = true;
        void ensureNoiseWorklet(ctx).then((ok) => {
          this.startingWorklet = false;
          if (!this.active || !this.subSonicHp || !this.speechHp || !this.masterGain) return;

          if (ok) {
            const node = new AudioWorkletNode(ctx, 'gojeh-noise-processor', {
              numberOfInputs: 0,
              numberOfOutputs: 2,
              outputChannelCount: [2, 2],
            });
            node.connect(this.subSonicHp, 0);
            node.connect(this.speechHp, 1);
            this.workletNode = node;
            this.applyWorkletMix(ctx, this.mix, true);
          } else {
            this.syncFallbackLayers(ctx, this.mix);
          }

          this.applyTone(ctx, this.tone);
          this.rampMasterGain(ctx, this.scaledMasterGain(this.volume), FADE_IN_SEC);
        });
      }
    } else if (this.active || this.workletNode || this.fallbackLayers.size > 0) {
      this.active = false;
      this.fadeOutAndTeardown();
    }
  }

  /** Briefly softens ambient audio while the completion chime rings. */
  public duckForChime(holdMs = 1900): void {
    if (!this.active || !this.duckGain) return;
    const ctx = getSharedAudioContext();
    if (!ctx) return;

    if (this.duckRestoreTimer !== null) {
      window.clearTimeout(this.duckRestoreTimer);
      this.duckRestoreTimer = null;
    }

    const now = ctx.currentTime;
    this.duckGain.gain.cancelScheduledValues(now);
    this.duckGain.gain.setValueAtTime(this.duckGain.gain.value, now);
    this.duckGain.gain.linearRampToValueAtTime(0.32, now + 0.12);

    this.duckRestoreTimer = window.setTimeout(() => {
      this.duckRestoreTimer = null;
      if (!this.duckGain) return;
      const t = ctx.currentTime;
      this.duckGain.gain.cancelScheduledValues(t);
      this.duckGain.gain.setValueAtTime(this.duckGain.gain.value, t);
      this.duckGain.gain.linearRampToValueAtTime(1.0, t + 0.75);
    }, holdMs);
  }

  public destroy(): void {
    if (this.teardownTimer !== null) {
      window.clearTimeout(this.teardownTimer);
      this.teardownTimer = null;
    }
    if (this.duckRestoreTimer !== null) {
      window.clearTimeout(this.duckRestoreTimer);
      this.duckRestoreTimer = null;
    }
    this.active = false;
    this.stopSourcesImmediately();
    this.subSonicHp?.disconnect();
    this.speechHp?.disconnect();
    this.speechPeak?.disconnect();
    this.speechConsonant?.disconnect();
    this.speechLp?.disconnect();
    this.speechTrim?.disconnect();
    this.lowShelf?.disconnect();
    this.highShelf?.disconnect();
    this.toneLp?.disconnect();
    this.masterGain?.disconnect();
    this.duckGain?.disconnect();
    this.subSonicHp = null;
    this.speechHp = null;
    this.speechPeak = null;
    this.speechConsonant = null;
    this.speechLp = null;
    this.speechTrim = null;
    this.lowShelf = null;
    this.highShelf = null;
    this.toneLp = null;
    this.masterGain = null;
    this.duckGain = null;
  }

  private scaledMasterGain(volume: number): number {
    return Math.pow(Math.min(1, Math.max(0, volume)), 1.4) * 0.58;
  }

  private ensureBus(): AudioContext | null {
    const ctx = getSharedAudioContext();
    if (!ctx) return null;

    if (!this.masterGain) {
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 24;
      hp.Q.value = 0.707;

      // Dedicated LTASS / Speech-Shaped masking filter chain (250 Hz - 4 kHz vocal arch)
      const speechHp = ctx.createBiquadFilter();
      speechHp.type = 'highpass';
      speechHp.frequency.value = 175;
      speechHp.Q.value = 0.65;

      const speechPeak = ctx.createBiquadFilter();
      speechPeak.type = 'peaking';
      speechPeak.frequency.value = 900;
      speechPeak.Q.value = 0.72;
      speechPeak.gain.value = 4.5;

      const speechConsonant = ctx.createBiquadFilter();
      speechConsonant.type = 'peaking';
      speechConsonant.frequency.value = 2200;
      speechConsonant.Q.value = 0.95;
      speechConsonant.gain.value = 2.5;

      const speechLp = ctx.createBiquadFilter();
      speechLp.type = 'lowpass';
      speechLp.frequency.value = 4100;
      speechLp.Q.value = 0.62;

      const speechTrim = ctx.createGain();
      speechTrim.gain.value = 0.62;

      speechHp.connect(speechPeak);
      speechPeak.connect(speechConsonant);
      speechConsonant.connect(speechLp);
      speechLp.connect(speechTrim);
      speechTrim.connect(hp);

      const lowShelf = ctx.createBiquadFilter();
      lowShelf.type = 'lowshelf';
      lowShelf.frequency.value = 320;
      lowShelf.gain.value = 0;

      const highShelf = ctx.createBiquadFilter();
      highShelf.type = 'highshelf';
      highShelf.frequency.value = 2400;
      highShelf.gain.value = 0;

      const toneLp = ctx.createBiquadFilter();
      toneLp.type = 'lowpass';
      toneLp.frequency.value = 17500;
      toneLp.Q.value = 0.55;

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);

      const duck = ctx.createGain();
      duck.gain.setValueAtTime(1.0, ctx.currentTime);

      hp.connect(lowShelf);
      lowShelf.connect(highShelf);
      highShelf.connect(toneLp);
      toneLp.connect(master);
      master.connect(duck);
      duck.connect(ctx.destination);

      this.subSonicHp = hp;
      this.speechHp = speechHp;
      this.speechPeak = speechPeak;
      this.speechConsonant = speechConsonant;
      this.speechLp = speechLp;
      this.speechTrim = speechTrim;
      this.lowShelf = lowShelf;
      this.highShelf = highShelf;
      this.toneLp = toneLp;
      this.masterGain = master;
      this.duckGain = duck;
    }

    return ctx;
  }

  private applyTone(ctx: AudioContext, tone: number): void {
    if (!this.lowShelf || !this.highShelf || !this.toneLp) return;
    const now = ctx.currentTime;
    const t = clampAmbientTone(tone);

    // At Neutral (0): 0 dB shelves & open 17.5 kHz lowpass -> pure uncolored spectrum
    const lowDb = -t * 6.0;
    const highDb = t * 6.5;
    const lpFreq = t < 0 ? 17500 * Math.pow(2400 / 17500, -t) : 17500;

    this.lowShelf.gain.setTargetAtTime(lowDb, now, 0.04);
    this.highShelf.gain.setTargetAtTime(highDb, now, 0.04);
    this.toneLp.frequency.setTargetAtTime(lpFreq, now, 0.04);
  }

  private applyWorkletMix(ctx: AudioContext, mix: AmbientMix, immediate = false): void {
    if (!this.workletNode) return;
    const now = ctx.currentTime;
    for (const id of ['brown', 'pink', 'white', 'speech'] as AmbientSoundId[]) {
      const param = this.workletNode.parameters.get(id);
      if (!param) continue;
      const target = Math.min(1, Math.max(0, mix[id] ?? 0));
      param.cancelScheduledValues(now);
      if (immediate) {
        param.setValueAtTime(target, now);
      } else {
        param.setValueAtTime(param.value, now);
        param.linearRampToValueAtTime(target, now + LAYER_RAMP_SEC);
      }
    }
  }

  private syncFallbackLayers(ctx: AudioContext, mix: AmbientMix): void {
    if (!this.subSonicHp) return;
    const now = ctx.currentTime;

    for (const [id, layer] of this.fallbackLayers.entries()) {
      const target = mix[id] ?? 0;
      if (target <= 0.001) {
        this.fallbackLayers.delete(id);
        layer.gain.gain.cancelScheduledValues(now);
        layer.gain.gain.setValueAtTime(layer.gain.gain.value, now);
        layer.gain.gain.linearRampToValueAtTime(0.0001, now + LAYER_RAMP_SEC);
        window.setTimeout(() => {
          try {
            layer.src.stop();
          } catch {
            // ignore
          }
          layer.src.disconnect();
          layer.gain.disconnect();
        }, (LAYER_RAMP_SEC + 0.08) * 1000);
      }
    }

    for (const id of ['brown', 'pink', 'white', 'speech'] as AmbientSoundId[]) {
      const target = mix[id] ?? 0;
      if (target <= 0.001) continue;
      const existing = this.fallbackLayers.get(id);
      if (existing) {
        existing.gain.gain.cancelScheduledValues(now);
        existing.gain.gain.setValueAtTime(existing.gain.gain.value, now);
        existing.gain.gain.linearRampToValueAtTime(target, now + 0.14);
      } else {
        let buf = this.fallbackBuffers.get(id);
        if (!buf || buf.sampleRate !== ctx.sampleRate) {
          buf = createFallbackNoiseBuffer(ctx, id);
          this.fallbackBuffers.set(id, buf);
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(target, now + LAYER_RAMP_SEC);
        src.connect(gain);
        gain.connect(id === 'speech' && this.speechHp ? this.speechHp : this.subSonicHp);
        src.start();
        this.fallbackLayers.set(id, { src, gain });
      }
    }
  }

  private rampMasterGain(ctx: AudioContext, target: number, rampSec: number): void {
    if (!this.masterGain) return;
    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(Math.max(0.0001, target), now + rampSec);
  }

  private fadeOutAndTeardown(): void {
    const ctx = getSharedAudioContext();
    if (!ctx || !this.masterGain) {
      this.stopSourcesImmediately();
      return;
    }

    this.rampMasterGain(ctx, 0.0001, FADE_OUT_SEC);

    if (this.teardownTimer !== null) {
      window.clearTimeout(this.teardownTimer);
    }
    this.teardownTimer = window.setTimeout(() => {
      this.teardownTimer = null;
      if (!this.active) {
        this.stopSourcesImmediately();
      }
    }, (FADE_OUT_SEC + 0.08) * 1000);
  }

  private stopSourcesImmediately(): void {
    if (this.workletNode) {
      this.workletNode.disconnect();
      this.workletNode = null;
    }
    for (const layer of this.fallbackLayers.values()) {
      try {
        layer.src.stop();
      } catch {
        // ignore
      }
      layer.src.disconnect();
      layer.gain.disconnect();
    }
    this.fallbackLayers.clear();
  }
}
