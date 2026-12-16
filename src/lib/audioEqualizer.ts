import { AudioEqualizerPresetId, AudioEqualizerSettings } from '../types/finance';

const EQ_STORAGE_KEY = 'kas_keluarga_audio_eq_v1';

export interface EqBandDefinition {
  index: number;
  frequency: number;
  label: string;
  subLabel: string;
}

export const EQ_BAND_DEFINITIONS: EqBandDefinition[] = [
  { index: 0, frequency: 60, label: '60 Hz', subLabel: 'Sub Bass' },
  { index: 1, frequency: 230, label: '230 Hz', subLabel: 'Low Mid' },
  { index: 2, frequency: 910, label: '910 Hz', subLabel: 'Midrange' },
  { index: 3, frequency: 3600, label: '3.6 kHz', subLabel: 'Presence' },
  { index: 4, frequency: 14000, label: '14 kHz', subLabel: 'Brilliance' },
];

export interface EqPresetDefinition {
  id: Exclude<AudioEqualizerPresetId, 'custom'>;
  label: string;
  description: string;
  bassBoost: number;
  treble: number;
  bands: [number, number, number, number, number];
}

export const EQ_PRESETS: EqPresetDefinition[] = [
  {
    id: 'flat',
    label: 'Flat',
    description: 'Karakter audio netral tanpa penekanan frekuensi.',
    bassBoost: 0,
    treble: 0,
    bands: [0, 0, 0, 0, 0],
  },
  {
    id: 'bass_boost',
    label: 'Bass Boost',
    description: 'Dentuman low-end lebih bertenaga dan hangat.',
    bassBoost: 7,
    treble: 1,
    bands: [6, 3, -1, 1, 2],
  },
  {
    id: 'vocal',
    label: 'Vokal Jernih',
    description: 'Menonjolkan kejernihan suara nyanyian & dialog.',
    bassBoost: 0,
    treble: 3,
    bands: [-2, 1, 5, 4, 2],
  },
  {
    id: 'acoustic',
    label: 'Akustik',
    description: 'Hangat dan natural untuk gitar, piano, dan folk.',
    bassBoost: 2,
    treble: 3,
    bands: [3, 2, 1, 3, 4],
  },
  {
    id: 'pop',
    label: 'Pop & Modern',
    description: 'Keseimbangan bass punchy dan treble berkilau.',
    bassBoost: 4,
    treble: 4,
    bands: [4, 2, -1, 3, 5],
  },
  {
    id: 'night',
    label: 'Malam Santai',
    description: 'Lembut di telinga dengan high-frequency yang halus.',
    bassBoost: 3,
    treble: -3,
    bands: [3, 2, 0, -2, -4],
  },
];

export const DEFAULT_EQ_SETTINGS: AudioEqualizerSettings = {
  enabled: true,
  preset: 'flat',
  bassBoost: 0,
  treble: 0,
  bands: [0, 0, 0, 0, 0],
};

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function sanitizeEqSettings(raw: Partial<AudioEqualizerSettings> | null | undefined): AudioEqualizerSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_EQ_SETTINGS;
  const preset: AudioEqualizerPresetId =
    raw.preset === 'flat' ||
    raw.preset === 'bass_boost' ||
    raw.preset === 'vocal' ||
    raw.preset === 'acoustic' ||
    raw.preset === 'pop' ||
    raw.preset === 'night' ||
    raw.preset === 'custom'
      ? raw.preset
      : 'flat';

  const rawBands = Array.isArray(raw.bands) && raw.bands.length === 5 ? raw.bands : [0, 0, 0, 0, 0];
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : true,
    preset,
    bassBoost: clamp(typeof raw.bassBoost === 'number' ? raw.bassBoost : 0, 0, 12),
    treble: clamp(typeof raw.treble === 'number' ? raw.treble : 0, -12, 12),
    bands: [
      clamp(Number(rawBands[0]) || 0, -12, 12),
      clamp(Number(rawBands[1]) || 0, -12, 12),
      clamp(Number(rawBands[2]) || 0, -12, 12),
      clamp(Number(rawBands[3]) || 0, -12, 12),
      clamp(Number(rawBands[4]) || 0, -12, 12),
    ],
  };
}

export function loadEqualizerSettings(): AudioEqualizerSettings {
  if (typeof window === 'undefined') return DEFAULT_EQ_SETTINGS;
  try {
    const raw = window.localStorage.getItem(EQ_STORAGE_KEY);
    if (!raw) return DEFAULT_EQ_SETTINGS;
    return sanitizeEqSettings(JSON.parse(raw) as Partial<AudioEqualizerSettings>);
  } catch {
    return DEFAULT_EQ_SETTINGS;
  }
}

export function saveEqualizerSettings(settings: AudioEqualizerSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(EQ_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

const mediaSourceMap = new WeakMap<HTMLMediaElement, MediaElementAudioSourceNode>();

export class WebAudioEqualizerChain {
  private ctx: AudioContext;
  public readonly input: GainNode;
  private bassFilter: BiquadFilterNode;
  private bandFilters: BiquadFilterNode[];
  private trebleFilter: BiquadFilterNode;
  private analyser: AnalyserNode;
  private currentSettings: AudioEqualizerSettings = DEFAULT_EQ_SETTINGS;

  constructor(ctx: AudioContext, destination?: AudioNode) {
    this.ctx = ctx;
    this.input = ctx.createGain();
    this.input.gain.value = 1;

    this.bassFilter = ctx.createBiquadFilter();
    this.bassFilter.type = 'lowshelf';
    this.bassFilter.frequency.value = 85;

    this.bandFilters = EQ_BAND_DEFINITIONS.map((def) => {
      const f = ctx.createBiquadFilter();
      f.type = 'peaking';
      f.frequency.value = def.frequency;
      f.Q.value = def.index === 0 || def.index === 4 ? 0.85 : 1.05;
      return f;
    });

    this.trebleFilter = ctx.createBiquadFilter();
    this.trebleFilter.type = 'highshelf';
    this.trebleFilter.frequency.value = 9500;

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 128;
    this.analyser.smoothingTimeConstant = 0.82;

    let head: AudioNode = this.input;
    head.connect(this.bassFilter);
    head = this.bassFilter;

    for (const band of this.bandFilters) {
      head.connect(band);
      head = band;
    }

    head.connect(this.trebleFilter);
    this.trebleFilter.connect(this.analyser);
    this.analyser.connect(destination || ctx.destination);
  }

  public attachMediaElement(el: HTMLMediaElement): void {
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    let source = mediaSourceMap.get(el);
    if (!source) {
      source = this.ctx.createMediaElementSource(el);
      mediaSourceMap.set(el, source);
    }
    try {
      source.disconnect();
    } catch {
      // ignore if not previously connected
    }
    source.connect(this.input);
  }

  public applySettings(settings: AudioEqualizerSettings): void {
    this.currentSettings = settings;
    const now = this.ctx.currentTime;
    const active = settings.enabled;

    this.bassFilter.gain.setTargetAtTime(active ? settings.bassBoost : 0, now, 0.03);
    this.trebleFilter.gain.setTargetAtTime(active ? settings.treble : 0, now, 0.03);

    this.bandFilters.forEach((filter, idx) => {
      const gain = active ? settings.bands[idx] ?? 0 : 0;
      filter.gain.setTargetAtTime(gain, now, 0.03);
    });
  }

  public getFrequencyData(target: Uint8Array): boolean {
    if (!target.length) return false;
    this.analyser.getByteFrequencyData(target as Uint8Array<ArrayBuffer>);
    return true;
  }

  public getCurrentSettings(): AudioEqualizerSettings {
    return this.currentSettings;
  }
}
