/**
 * User-gesture-unlocked Web Audio API tactile sound synthesizer.
 * Zero external audio assets required; silent-mode & iOS Safari safe.
 */
let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctx();
  }
  if (sharedCtx.state === "suspended") {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function unlockAudioOnGesture(): void {
  getAudioContext();
}

/**
 * Plays a crisp, tactile thermal-printer paper feed & subtle paper tear SFX (~1.1s).
 */
export function playThermalPrintSfx(muted = false): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    // 1. Thermal stepper motor ticks (14 soft micro-pulses)
    for (let i = 0; i < 14; i++) {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520 + (i % 3) * 45, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.024, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.036);
    }

    // 2. Subtle paper-tear filtered noise at t + 0.82s
    const tearStart = now + 0.82;
    const bufferSize = Math.floor(ctx.sampleRate * 0.16);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(2400, tearStart);
    filter.Q.setValueAtTime(1.4, tearStart);

    const tearGain = ctx.createGain();
    tearGain.gain.setValueAtTime(0.001, tearStart);
    tearGain.gain.exponentialRampToValueAtTime(0.055, tearStart + 0.025);
    tearGain.gain.exponentialRampToValueAtTime(0.0001, tearStart + 0.155);

    noise.connect(filter);
    filter.connect(tearGain);
    tearGain.connect(ctx.destination);
    noise.start(tearStart);
    noise.stop(tearStart + 0.16);
  } catch {
    // Silent fallback on restricted browsers
  }
}

/**
 * Warm acoustic-piano-like two-note chime when 3/3 Keepsake unlocks.
 */
export function playKeepsakeUnlockSfx(muted = false): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const freqs = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5
    freqs.forEach((f, idx) => {
      const t = now + idx * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.045, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  } catch {
    // Silent fallback
  }
}
