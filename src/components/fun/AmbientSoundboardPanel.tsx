import React, { useEffect, useMemo, useState } from 'react';
import {
  CloudRain,
  Coffee,
  Flame,
  Moon,
  Radio,
  Sun,
  VolumeX,
  Waves,
  Wind,
  Briefcase,
} from 'lucide-react';
import { ambientSoundEngine, type AmbientChannelId } from '../../lib/ambientSoundEngine';

interface ChannelMeta {
  id: AmbientChannelId;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const CHANNELS: ChannelMeta[] = [
  {
    id: 'rain',
    label: 'Hujan',
    description: 'Gemericik hujan lembut',
    icon: CloudRain,
  },
  {
    id: 'waves',
    label: 'Ombak Laut',
    description: 'Deburan pantai tenang',
    icon: Waves,
  },
  {
    id: 'fire',
    label: 'Api Unggun',
    description: 'Hangat & berirama pelan',
    icon: Flame,
  },
  {
    id: 'wind',
    label: 'Angin Malam',
    description: 'Hembusan sejuk perlahan',
    icon: Wind,
  },
  {
    id: 'cafe',
    label: 'Kafe Santai',
    description: 'Suasana latar hangat',
    icon: Coffee,
  },
  {
    id: 'whitenoise',
    label: 'Suara Putih',
    description: 'Peredam bising fokus',
    icon: Radio,
  },
];

const INITIAL_VOLUMES: Record<AmbientChannelId, number> = {
  rain: 0,
  waves: 0,
  fire: 0,
  wind: 0,
  cafe: 0,
  whitenoise: 0,
};

interface MoodPreset {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  levels: Partial<Record<AmbientChannelId, number>>;
}

const MOOD_PRESETS: MoodPreset[] = [
  {
    id: 'focus',
    label: 'Fokus Kerja',
    icon: Briefcase,
    levels: { rain: 45, cafe: 28, whitenoise: 15 },
  },
  {
    id: 'sleep',
    label: 'Tidur Nyenyak',
    icon: Moon,
    levels: { waves: 42, wind: 22, rain: 20 },
  },
  {
    id: 'relax',
    label: 'Sore Santai',
    icon: Sun,
    levels: { rain: 30, fire: 40 },
  },
];

export function AmbientSoundboardPanel() {
  const [volumes, setVolumes] = useState<Record<AmbientChannelId, number>>(INITIAL_VOLUMES);

  useEffect(() => {
    return () => {
      ambientSoundEngine.stopAll();
    };
  }, []);

  const activeCount = useMemo(
    () => Object.values(volumes).filter((v) => v > 0).length,
    [volumes],
  );

  const handleVolumeChange = (id: AmbientChannelId, value: number) => {
    const clamped = Math.max(0, Math.min(100, value));
    setVolumes((prev) => ({ ...prev, [id]: clamped }));
    ambientSoundEngine.setChannelVolume(id, clamped);
  };

  const applyPreset = (preset: MoodPreset) => {
    const next: Record<AmbientChannelId, number> = { ...INITIAL_VOLUMES };
    CHANNELS.forEach(({ id }) => {
      const level = preset.levels[id] ?? 0;
      next[id] = level;
      ambientSoundEngine.setChannelVolume(id, level);
    });
    setVolumes(next);
  };

  const handleStopAll = () => {
    ambientSoundEngine.stopAll();
    setVolumes(INITIAL_VOLUMES);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-ink">Mixer Suara Relaksasi</h3>
          <p className="text-xs sm:text-sm text-ink-muted">
            Racik suara latar langsung di browser tanpa kuota streaming. Cocok untuk kerja, membaca, atau menemani anak tidur.
          </p>
        </div>

        <button
          type="button"
          onClick={handleStopAll}
          disabled={activeCount === 0}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-muted rounded-lg transition-colors disabled:opacity-50 self-start sm:self-auto"
        >
          <VolumeX className="w-4 h-4" />
          <span>Matikan Semua</span>
        </button>
      </div>

      {/* Mood Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-ink-subtle mr-1">Preset cepat:</span>
        {MOOD_PRESETS.map((preset) => {
          const Icon = preset.icon;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface-hover border border-line hover:border-brand/40 hover:bg-brand-soft/40 rounded-lg transition-colors"
            >
              <Icon className="w-3.5 h-3.5 text-brand shrink-0" />
              <span>{preset.label}</span>
            </button>
          );
        })}
      </div>

      {/* 6 Independent Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {CHANNELS.map((channel) => {
          const Icon = channel.icon;
          const level = volumes[channel.id];
          const isActive = level > 0;
          return (
            <div
              key={channel.id}
              className={`rounded-xl border p-4 space-y-3 transition-colors ${
                isActive
                  ? 'bg-brand-soft/35 border-brand/35'
                  : 'bg-surface-hover border-line'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => handleVolumeChange(channel.id, isActive ? 0 : 40)}
                  className="flex items-center gap-3 text-left min-w-0"
                >
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      isActive
                        ? 'bg-brand text-white'
                        : 'bg-surface border border-line text-ink-muted'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink truncate">{channel.label}</p>
                    <p className="text-xs text-ink-subtle truncate">{channel.description}</p>
                  </div>
                </button>
                <span className="text-xs font-semibold text-ink-muted tabular-nums shrink-0 pt-1">
                  {level}%
                </span>
              </div>

              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={level}
                aria-label={`Volume ${channel.label}`}
                onChange={(e) => handleVolumeChange(channel.id, Number(e.target.value))}
                className="w-full h-2 accent-brand cursor-pointer"
              />
            </div>
          );
        })}
      </div>

      <p className="text-xs text-ink-subtle">
        {activeCount > 0
          ? `${activeCount} saluran suara aktif. Geser ke 0% atau klik ikon untuk mematikan saluran tertentu.`
          : 'Pilih salah satu preset cepat atau geser saluran suara di atas untuk mulai mendengarkan.'}
      </p>
    </div>
  );
}
