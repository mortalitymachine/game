class ImmersiveAudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambient: GainNode | null = null;
  private oscillatorA: OscillatorNode | null = null;
  private oscillatorB: OscillatorNode | null = null;
  private muted = false;
  private voiceAudio: HTMLAudioElement | null = null;

  start() {
    if (typeof window === 'undefined') return;
    const AudioContextConstructor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextConstructor) return;
    if (!this.context) {
      this.context = new AudioContextConstructor();
      this.master = this.context.createGain(); this.master.gain.value = this.muted ? 0 : 0.42; this.master.connect(this.context.destination);
      this.ambient = this.context.createGain(); this.ambient.gain.value = 0.12; this.ambient.connect(this.master);
      this.oscillatorA = this.context.createOscillator(); this.oscillatorA.type = 'sine'; this.oscillatorA.frequency.value = 54; this.oscillatorA.connect(this.ambient); this.oscillatorA.start();
      this.oscillatorB = this.context.createOscillator(); this.oscillatorB.type = 'triangle'; this.oscillatorB.frequency.value = 81.2; const filter = this.context.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 170; this.oscillatorB.connect(filter); filter.connect(this.ambient); this.oscillatorB.start();
    }
    if (this.context.state === 'suspended') void this.context.resume();
  }

  setMuted(muted: boolean) { this.muted = muted; if (this.master && this.context) this.master.gain.setTargetAtTime(muted ? 0 : 0.42, this.context.currentTime, 0.08); if (this.voiceAudio) this.voiceAudio.muted = muted; }

  stop() {
    this.voiceAudio?.pause(); this.voiceAudio = null;
    try { this.oscillatorA?.stop(); this.oscillatorB?.stop(); } catch { /* Oscillators may already be stopped. */ }
    if (this.context) void this.context.close();
    this.context = null; this.master = null; this.ambient = null; this.oscillatorA = null; this.oscillatorB = null;
  }

  playVoice(path: string) {
    if (this.muted || typeof Audio === 'undefined') return;
    this.voiceAudio?.pause();
    const voice = new Audio(path); voice.volume = 0.82; voice.preload = 'auto';
    this.voiceAudio = voice; void voice.play().catch(() => { /* Some browsers defer media until a user gesture. */ });
  }

  private tone(frequency: number, duration: number, type: OscillatorType, volume: number) {
    if (!this.context || !this.master || this.muted) return;
    const now = this.context.currentTime; const osc = this.context.createOscillator(); const gain = this.context.createGain();
    osc.type = type; osc.frequency.setValueAtTime(frequency, now); gain.gain.setValueAtTime(0.0001, now); gain.gain.exponentialRampToValueAtTime(volume, now + 0.018); gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain); gain.connect(this.master); osc.start(now); osc.stop(now + duration + 0.03);
  }

  ui() { this.tone(520, 0.12, 'sine', 0.12); window.setTimeout(() => this.tone(780, 0.14, 'sine', 0.07), 55); }
  confirm() { this.tone(420, 0.24, 'triangle', 0.18); window.setTimeout(() => this.tone(630, 0.32, 'sine', 0.13), 90); }
  warning() { this.tone(310, 0.18, 'sawtooth', 0.13); window.setTimeout(() => this.tone(220, 0.28, 'triangle', 0.11), 110); }
  step(running = false) { this.tone(running ? 88 : 62, 0.055, 'triangle', 0.035); }

}

export const ImmersiveAudio = new ImmersiveAudioEngine();
