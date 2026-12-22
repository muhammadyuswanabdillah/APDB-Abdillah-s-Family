export type AmbientChannelId = 'rain' | 'waves' | 'fire' | 'wind' | 'cafe' | 'whitenoise';

interface ChannelNodes {
  source: AudioBufferSourceNode;
  gain: GainNode;
  lfo?: OscillatorNode;
}

class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private channels = new Map<AmbientChannelId, ChannelNodes>();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // ignore autoplay resume block
      });
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, color: 'white' | 'pink' | 'brown'): AudioBuffer {
    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (color === 'white') {
      for (let i = 0; i < length; i += 1) {
        data[i] = (Math.random() * 2 - 1) * 0.45;
      }
      return buffer;
    }

    if (color === 'pink') {
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
        b6 = white * 0.115926;
      }
      return buffer;
    }

    // brown noise
    let lastOut = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 1.8;
    }
    return buffer;
  }

  public setChannelVolume(id: AmbientChannelId, volume0to100: number): void {
    const normalized = Math.max(0, Math.min(1, volume0to100 / 100));
    if (normalized <= 0.005) {
      this.stopChannel(id);
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    const existing = this.channels.get(id);
    if (existing) {
      existing.gain.gain.setTargetAtTime(normalized * 0.7, ctx.currentTime, 0.08);
      return;
    }

    const bufferColor =
      id === 'waves' || id === 'fire'
        ? 'brown'
        : id === 'rain' || id === 'wind' || id === 'cafe'
          ? 'pink'
          : 'white';

    const source = ctx.createBufferSource();
    source.buffer = this.createNoiseBuffer(ctx, bufferColor);
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(normalized * 0.7, ctx.currentTime);

    let lfo: OscillatorNode | undefined;

    if (id === 'rain') {
      filter.type = 'highpass';
      filter.frequency.value = 650;
    } else if (id === 'waves') {
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.14;
      lfoGain.gain.value = 240;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
    } else if (id === 'fire') {
      filter.type = 'bandpass';
      filter.frequency.value = 260;
      filter.Q.value = 0.7;
      lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 2.4;
      lfoGain.gain.value = 80;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
    } else if (id === 'wind') {
      filter.type = 'bandpass';
      filter.frequency.value = 520;
      filter.Q.value = 1.6;
      lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.22;
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
    } else if (id === 'cafe') {
      filter.type = 'bandpass';
      filter.frequency.value = 880;
      filter.Q.value = 0.5;
    } else {
      filter.type = 'lowpass';
      filter.frequency.value = 2400;
    }

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();

    this.channels.set(id, { source, gain, lfo });
  }

  public stopChannel(id: AmbientChannelId): void {
    const nodes = this.channels.get(id);
    if (!nodes) return;
    try {
      nodes.source.stop();
      nodes.source.disconnect();
      nodes.lfo?.stop();
      nodes.lfo?.disconnect();
      nodes.gain.disconnect();
    } catch {
      // ignore already stopped
    }
    this.channels.delete(id);
  }

  public stopAll(): void {
    for (const id of Array.from(this.channels.keys())) {
      this.stopChannel(id);
    }
  }

  public playShortChime(kind: 'tick' | 'win' = 'win'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      if (kind === 'tick') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(580, now);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.05);
        return;
      }

      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.09);
        gain.gain.setValueAtTime(0.08, now + i * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.09);
        osc.stop(now + i * 0.09 + 0.36);
      });
    } catch {
      // ignore audio failures
    }
  }
}

export const ambientSoundEngine = new AmbientSoundEngine();
