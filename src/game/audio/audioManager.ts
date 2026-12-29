let context: AudioContext | null = null;

function getContext() {
  if (typeof window === 'undefined') return null;
  const AudioContextClass = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;
  context ??= new AudioContextClass();
  if (context.state === 'suspended') void context.resume();
  return context;
}

export function playInterfaceTone(kind: 'select' | 'confirm' | 'warning' = 'select', enabled = true, volume = 0.5) {
  if (!enabled || volume <= 0) return;
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const frequencies = kind === 'confirm' ? [440, 660] : kind === 'warning' ? [190, 145] : [520];
  frequencies.forEach((frequency, index) => {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, now + index * 0.075);
    gain.gain.setValueAtTime(0.0001, now + index * 0.075);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume * 0.045), now + index * 0.075 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.075 + 0.16);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(now + index * 0.075);
    oscillator.stop(now + index * 0.075 + 0.18);
  });
}

let ambientOscillators: OscillatorNode[] = [];
let ambientGain: GainNode | null = null;

export function setAmbientEnabled(enabled: boolean, volume = 0.35) {
  const ctx = getContext();
  if (!ctx) return;
  if (!enabled) {
    if (ambientGain) {
      ambientGain.gain.cancelScheduledValues(ctx.currentTime);
      ambientGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.25);
    }
    const oldOscillators = [...ambientOscillators];
    ambientOscillators = [];
    window.setTimeout(() => oldOscillators.forEach((oscillator) => { try { oscillator.stop(); } catch { /* already stopped */ } }), 1000);
    return;
  }
  if (ambientOscillators.length) {
    setAmbientVolume(volume);
    return;
  }
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, ctx.currentTime);
  master.gain.setTargetAtTime(Math.max(0.0001, volume * 0.018), ctx.currentTime, 1.2);
  master.connect(ctx.destination);
  ambientGain = master;
  [48.99, 73.42, 98].forEach((frequency, index) => {
    const oscillator = ctx.createOscillator();
    const layer = ctx.createGain();
    oscillator.type = index === 2 ? 'triangle' : 'sine';
    oscillator.frequency.value = frequency;
    layer.gain.value = index === 2 ? 0.17 : 0.38;
    oscillator.connect(layer);
    layer.connect(master);
    oscillator.start();
    ambientOscillators.push(oscillator);
  });
}

export function setAmbientVolume(volume: number) {
  const ctx = getContext();
  if (!ctx || !ambientGain) return;
  ambientGain.gain.setTargetAtTime(Math.max(0.0001, volume * 0.018), ctx.currentTime, 0.2);
}
