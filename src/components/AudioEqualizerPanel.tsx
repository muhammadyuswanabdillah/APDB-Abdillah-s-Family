import { useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import {
  ChevronDown,
  ChevronUp,
  Power,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  DEFAULT_EQ_SETTINGS,
  EQ_BAND_DEFINITIONS,
  EQ_PRESETS,
} from '../lib/audioEqualizer';
import { AudioEqualizerPresetId, AudioEqualizerSettings } from '../types/finance';

interface AudioEqualizerPanelProps {
  settings: AudioEqualizerSettings;
  onChange: (next: AudioEqualizerSettings) => void;
  isLiveAudioPlaying: boolean;
  getFrequencyData?: (target: Uint8Array) => boolean;
}

function formatDb(val: number): string {
  const rounded = Math.round(val);
  if (rounded > 0) return `+${rounded} dB`;
  return `${rounded} dB`;
}

export function AudioEqualizerPanel({
  settings,
  onChange,
  isLiveAudioPlaying,
  getFrequencyData,
}: AudioEqualizerPanelProps) {
  const prefersReducedMotion = useReducedMotion();
  const [isExpanded, setIsExpanded] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const activePresetMeta = useMemo(
    () => EQ_PRESETS.find((p) => p.id === settings.preset) || null,
    [settings.preset],
  );

  // Compute smooth SVG Bezier response curve coordinates across 7 control points
  const curvePaths = useMemo(() => {
    const width = 420;
    const height = 112;
    const midY = height / 2;
    const scaleY = 3.4; // maps ±12 dB comfortably inside chart

    const active = settings.enabled;
    const rawValues = [
      active ? Math.min(12, settings.bassBoost * 0.85 + settings.bands[0] * 0.65) : 0,
      active ? settings.bands[0] + settings.bassBoost * 0.45 : 0,
      active ? settings.bands[1] : 0,
      active ? settings.bands[2] : 0,
      active ? settings.bands[3] + settings.treble * 0.35 : 0,
      active ? settings.bands[4] + settings.treble * 0.7 : 0,
      active ? Math.max(-12, Math.min(12, settings.treble * 0.9 + settings.bands[4] * 0.45)) : 0,
    ];

    const points = rawValues.map((db, idx) => {
      const clampedDb = Math.max(-13, Math.min(13, db));
      return {
        x: (idx / (rawValues.length - 1)) * width,
        y: midY - clampedDb * scaleY,
      };
    });

    let line = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    for (let i = 0; i < points.length - 1; i += 1) {
      const curr = points[i];
      const next = points[i + 1];
      const cpX = ((curr.x + next.x) / 2).toFixed(1);
      line += ` C ${cpX} ${curr.y.toFixed(1)}, ${cpX} ${next.y.toFixed(1)}, ${next.x.toFixed(1)} ${next.y.toFixed(1)}`;
    }
    const area = `${line} L ${width} ${height} L 0 ${height} Z`;

    return { line, area, points, width, height, midY };
  }, [settings]);

  // Live FFT spectrum animation loop when audio is actively playing
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bufferLength = 48;
    const freqArray = new Uint8Array(64);
    let rafId = 0;
    let tick = 0;

    const drawFrame = () => {
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);

      const hasAnalyserData =
        isLiveAudioPlaying && getFrequencyData ? getFrequencyData(freqArray) : false;

      let nonZeroEnergy = false;
      if (hasAnalyserData) {
        for (let i = 0; i < bufferLength; i += 1) {
          if (freqArray[i] > 2) {
            nonZeroEnergy = true;
            break;
          }
        }
      }

      const barCount = 32;
      const gap = 4;
      const barWidth = (width - gap * (barCount - 1)) / barCount;

      for (let i = 0; i < barCount; i += 1) {
        let ratio = 0.08;
        if (isLiveAudioPlaying && nonZeroEnergy) {
          const binIdx = Math.min(freqArray.length - 1, Math.floor((i / barCount) * 44));
          ratio = Math.max(0.06, freqArray[binIdx] / 255);
        } else if (isLiveAudioPlaying && !prefersReducedMotion) {
          // Gentle reactive pulse fallback for external CORS radio streams
          const bandInfluence =
            settings.enabled
              ? (settings.bands[Math.min(4, Math.floor((i / barCount) * 5))] + 12) / 24
              : 0.5;
          ratio =
            0.14 +
            0.35 *
              bandInfluence *
              (0.5 + 0.5 * Math.sin(tick * 0.08 + i * 0.55) * Math.cos(tick * 0.04 + i * 0.2));
        } else {
          // Subtle static ambient contour when paused
          const eqWeight = settings.enabled
            ? (settings.bands[Math.min(4, Math.floor((i / barCount) * 5))] + 12) / 24
            : 0.35;
          ratio = 0.08 + eqWeight * 0.14;
        }

        const barH = Math.max(3, ratio * (height - 12));
        const x = i * (barWidth + gap);
        const y = height - barH;

        ctx.fillStyle = settings.enabled
          ? 'rgba(59, 130, 246, 0.28)'
          : 'rgba(148, 163, 184, 0.22)';
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barH, [3, 3, 0, 0]);
        ctx.fill();
      }

      tick += 1;
      if (isLiveAudioPlaying && !prefersReducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isLiveAudioPlaying, getFrequencyData, prefersReducedMotion, settings]);

  const handleSelectPreset = (presetId: Exclude<AudioEqualizerPresetId, 'custom'>) => {
    const preset = EQ_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    onChange({
      enabled: true,
      preset: preset.id,
      bassBoost: preset.bassBoost,
      treble: preset.treble,
      bands: [...preset.bands] as [number, number, number, number, number],
    });
  };

  const handleBandChange = (index: number, value: number) => {
    const nextBands = [...settings.bands] as [number, number, number, number, number];
    nextBands[index] = value;
    onChange({
      ...settings,
      enabled: true,
      preset: 'custom',
      bands: nextBands,
    });
  };

  const handleReset = () => {
    onChange(DEFAULT_EQ_SETTINGS);
  };

  return (
    <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
              settings.enabled ? 'bg-brand-soft text-brand' : 'bg-surface-muted text-ink-muted'
            }`}
          >
            <SlidersHorizontal className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-semibold text-ink">
                Equalizer Audio Visual
              </h3>
              <span className="text-[11px] font-medium text-ink-subtle tabular-nums">
                · {settings.enabled ? activePresetMeta?.label || 'Kustom' : 'Bypass (Mati)'}
              </span>
            </div>
            <p className="text-xs text-ink-subtle mt-0.5 truncate">
              {activePresetMeta?.description ||
                'Pengaturan Bass Boost, Treble, dan 5-band frekuensi kustom Anda.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onChange({ ...settings, enabled: !settings.enabled })}
            aria-pressed={settings.enabled}
            className={`min-h-[36px] px-3 inline-flex items-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
              settings.enabled
                ? 'border-brand/40 bg-brand-soft text-brand'
                : 'border-line bg-surface-muted text-ink-muted hover:text-ink'
            }`}
          >
            <Power className="w-3.5 h-3.5 shrink-0" />
            <span>{settings.enabled ? 'EQ Aktif' : 'Bypass'}</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            title="Kembalikan ke Flat"
            className="min-h-[36px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface hover:bg-surface-hover text-xs font-medium text-ink-muted hover:text-ink transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded((v) => !v)}
            aria-expanded={isExpanded}
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-line bg-surface hover:bg-surface-hover text-ink-muted hover:text-ink transition-colors"
            aria-label={isExpanded ? 'Sembunyikan panel equalizer' : 'Tampilkan panel equalizer'}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="space-y-5 pt-2 border-t border-line-subtle">
          {/* Preset Selector Strip */}
          <div className="flex flex-wrap items-center gap-1.5">
            {EQ_PRESETS.map((preset) => {
              const selected = settings.preset === preset.id && settings.enabled;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap border ${
                    selected
                      ? 'bg-brand text-white border-brand shadow-xs'
                      : 'bg-surface-muted hover:bg-surface-hover text-ink-muted hover:text-ink border-line-subtle'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
            {settings.preset === 'custom' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-brand-soft text-brand border border-brand/30">
                <Sparkles className="w-3 h-3" />
                <span>Kustom</span>
              </span>
            )}
          </div>

          {/* Visual Frequency Spectrum + SVG Response Curve */}
          <div className="relative rounded-xl border border-line bg-surface-hover overflow-hidden p-3 sm:p-4">
            <div className="flex items-center justify-between text-[10px] font-medium text-ink-subtle tabular-nums mb-2">
              <span>+12 dB</span>
              <span>Kurva Respons Frekuensi (20 Hz – 20 kHz)</span>
              <span>-12 dB</span>
            </div>

            <div className="relative h-28 w-full">
              {/* Hairline 0 dB center & ±6 dB reference lines */}
              <div className="absolute inset-x-0 top-1/4 border-t border-dashed border-line-subtle pointer-events-none" />
              <div className="absolute inset-x-0 top-1/2 border-t border-line pointer-events-none" />
              <div className="absolute inset-x-0 top-3/4 border-t border-dashed border-line-subtle pointer-events-none" />

              {/* Real-time FFT Canvas Bars */}
              <canvas
                ref={canvasRef}
                width={640}
                height={112}
                className="absolute inset-0 w-full h-full pointer-events-none"
              />

              {/* Interactive Frequency Response SVG Curve */}
              <svg
                viewBox={`0 0 ${curvePaths.width} ${curvePaths.height}`}
                preserveAspectRatio="none"
                className="relative z-10 w-full h-full overflow-visible"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="eqCurveFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="rgb(59, 130, 246)" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="rgb(59, 130, 246)" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <path d={curvePaths.area} fill="url(#eqCurveFill)" />
                <path
                  d={curvePaths.line}
                  fill="none"
                  stroke={settings.enabled ? 'rgb(37, 99, 235)' : 'rgb(148, 163, 184)'}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                {curvePaths.points.slice(1, 6).map((pt, idx) => (
                  <circle
                    key={idx}
                    cx={pt.x}
                    cy={pt.y}
                    r="3.5"
                    fill={settings.enabled ? 'rgb(37, 99, 235)' : 'rgb(148, 163, 184)'}
                    stroke="white"
                    strokeWidth="1.5"
                  />
                ))}
              </svg>
            </div>
          </div>

          {/* Bass Boost & Treble Macro Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="rounded-xl border border-line bg-surface-hover p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-ink">Bass Boost (85 Hz)</p>
                  <p className="text-[11px] text-ink-subtle">Penguatan nada rendah & sub-bass</p>
                </div>
                <span className="text-xs font-semibold text-brand tabular-nums">
                  {formatDb(settings.enabled ? settings.bassBoost : 0)}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <input
                  type="range"
                  min={0}
                  max={12}
                  step={1}
                  disabled={!settings.enabled}
                  value={settings.bassBoost}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      enabled: true,
                      preset: 'custom',
                      bassBoost: Number(e.target.value),
                    })
                  }
                  aria-label="Bass Boost dalam desibel"
                  className="w-full accent-brand cursor-pointer disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...settings,
                      enabled: true,
                      preset: 'custom',
                      bassBoost: settings.bassBoost >= 6 ? 0 : 8,
                    })
                  }
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors shrink-0 ${
                    settings.enabled && settings.bassBoost >= 6
                      ? 'bg-brand text-white border-brand'
                      : 'bg-surface text-ink-muted border-line hover:text-ink'
                  }`}
                >
                  {settings.bassBoost >= 6 ? 'Extra On' : '+8 dB'}
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-line bg-surface-hover p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-ink">Treble (9.5 kHz)</p>
                  <p className="text-[11px] text-ink-subtle">Kejelasan detail tinggi & simbal</p>
                </div>
                <span className="text-xs font-semibold text-brand tabular-nums">
                  {formatDb(settings.enabled ? settings.treble : 0)}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="text-[10px] text-ink-subtle tabular-nums shrink-0">-12</span>
                <input
                  type="range"
                  min={-12}
                  max={12}
                  step={1}
                  disabled={!settings.enabled}
                  value={settings.treble}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      enabled: true,
                      preset: 'custom',
                      treble: Number(e.target.value),
                    })
                  }
                  aria-label="Treble dalam desibel"
                  className="w-full accent-brand cursor-pointer disabled:opacity-50"
                />
                <span className="text-[10px] text-ink-subtle tabular-nums shrink-0">+12</span>
              </div>
            </div>
          </div>

          {/* 5-Band Graphic Equalizer Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            {EQ_BAND_DEFINITIONS.map((band) => {
              const val = settings.bands[band.index] ?? 0;
              const pct = ((val + 12) / 24) * 100;
              return (
                <div
                  key={band.frequency}
                  className="rounded-xl border border-line bg-surface-hover p-3 flex flex-col justify-between gap-2"
                >
                  <div className="flex sm:flex-col sm:items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-ink tabular-nums">
                      {band.label}
                    </span>
                    <span className="text-[10px] text-ink-subtle">{band.subLabel}</span>
                  </div>

                  {/* Visual level bar */}
                  <div className="h-1.5 w-full rounded-full bg-surface-muted overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-150 ${
                        settings.enabled ? 'bg-brand' : 'bg-ink-subtle/40'
                      }`}
                      style={{ width: `${settings.enabled ? pct : 50}%` }}
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={1}
                      disabled={!settings.enabled}
                      value={val}
                      onChange={(e) => handleBandChange(band.index, Number(e.target.value))}
                      aria-label={`Equalizer ${band.label} (${band.subLabel})`}
                      className="w-full accent-brand cursor-pointer disabled:opacity-50"
                    />
                  </div>

                  <div className="text-right sm:text-center text-[11px] font-semibold text-ink-muted tabular-nums">
                    {formatDb(settings.enabled ? val : 0)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
