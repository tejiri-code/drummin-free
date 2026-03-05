export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  async init(): Promise<void> {
    this.ctx = new AudioContext();

    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.ratio.value = 4;
    comp.connect(this.ctx.destination);

    this.master = this.ctx.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(comp);

    this.noiseBuffer = this._buildNoiseBuffer(2);
  }

  async resume(): Promise<void> {
    if (this.ctx?.state === 'suspended') await this.ctx.resume();
  }

  play(sound: string, velocity = 1): void {
    if (!this.ctx || !this.master) return;
    this.ctx.state === 'suspended' && this.ctx.resume();

    const t = this.ctx.currentTime;
    const v = Math.min(1, Math.max(0.25, velocity * 4));

    switch (sound) {
      case 'kick':       this._kick(t, v);           break;
      case 'snare':      this._snare(t, v);          break;
      case 'hihat':      this._hihat(t, v, false);   break;
      case 'hihat-open': this._hihat(t, v, true);    break;
      case 'crash':      this._cymbal(t, v, 'crash'); break;
      case 'ride':       this._cymbal(t, v, 'ride');  break;
      case 'tom1':       this._tom(t, v, 140);        break;
      case 'tom2':       this._tom(t, v, 110);        break;
      case 'tom3':       this._tom(t, v, 80);         break;
    }
  }

  private _buildNoiseBuffer(duration: number): AudioBuffer {
    const ctx = this.ctx!;
    const size = Math.floor(ctx.sampleRate * duration);
    const buf = ctx.createBuffer(1, size, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  private _noise(duration: number, start: number): AudioBufferSourceNode {
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.start(start);
    src.stop(start + duration);
    return src;
  }

  private _kick(t: number, v: number): void {
    const ctx = this.ctx!;
    const out = this.master!;

    const g = ctx.createGain();
    g.gain.setValueAtTime(v * 1.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    g.connect(out);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.08);
    osc.connect(g);
    osc.start(t); osc.stop(t + 0.5);

    // Transient click
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(v * 0.9, t);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.018);
    cg.connect(out);
    this._noise(0.018, t).connect(cg);
  }

  private _snare(t: number, v: number): void {
    const ctx = this.ctx!;
    const out = this.master!;

    // Noise (wires)
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(v * 0.9, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 3000;
    nf.Q.value = 0.5;
    this._noise(0.22, t).connect(nf);
    nf.connect(ng);
    ng.connect(out);

    // Body tone
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(v * 0.55, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    bg.connect(out);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(200, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.05);
    osc.connect(bg);
    osc.start(t); osc.stop(t + 0.09);
  }

  private _hihat(t: number, v: number, open: boolean): void {
    const ctx = this.ctx!;
    const duration = open ? 0.38 : 0.07;

    const g = ctx.createGain();
    g.gain.setValueAtTime(v * 0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    g.connect(this.master!);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 8000;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 10000;
    bp.Q.value = 0.6;

    this._noise(duration, t).connect(hp);
    hp.connect(bp);
    bp.connect(g);
  }

  private _cymbal(t: number, v: number, type: 'crash' | 'ride'): void {
    const ctx = this.ctx!;
    const duration = type === 'crash' ? 2.0 : 1.5;
    const baseFreq = type === 'crash' ? 380 : 520;

    const cg = ctx.createGain();
    cg.gain.setValueAtTime(v * 0.65, t);
    cg.gain.exponentialRampToValueAtTime(0.001, t + duration);
    cg.connect(this.master!);

    // Metallic oscillator stack
    const ratios = [1, 1.483, 1.932, 2.546, 2.630, 3.175];
    ratios.forEach((r) => {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = baseFreq * r;
      const og = ctx.createGain();
      og.gain.value = v / ratios.length;
      osc.connect(og);
      og.connect(cg);
      osc.start(t); osc.stop(t + duration);
    });

    // Noise shimmer
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(v * 0.28, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + duration * 0.6);
    const nf = ctx.createBiquadFilter();
    nf.type = 'highpass';
    nf.frequency.value = 5000;
    this._noise(duration, t).connect(nf);
    nf.connect(ng);
    ng.connect(this.master!);
  }

  private _tom(t: number, v: number, freq: number): void {
    const ctx = this.ctx!;
    const duration = 0.38;

    const g = ctx.createGain();
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    g.connect(this.master!);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.6, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.06);
    osc.connect(g);
    osc.start(t); osc.stop(t + duration);

    const cg = ctx.createGain();
    cg.gain.setValueAtTime(v * 0.5, t);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.02);
    cg.connect(this.master!);
    this._noise(0.02, t).connect(cg);
  }

  destroy(): void {
    this.ctx?.close();
    this.ctx = null;
    this.master = null;
  }
}
