import { FormEvent, useMemo, useState } from 'react';
import { Disc, Plus, RotateCw, Trash2, UtensilsCrossed } from 'lucide-react';
import { ambientSoundEngine } from '../../lib/ambientSoundEngine';
import {
  DEFAULT_SPIN_PRESETS,
  getSavedSpinHistory,
  saveSpinHistory,
} from '../../lib/familyFunStorage';
import { NUSANTARA_MEAL_TEMPLATES } from '../../lib/mealPlannerStorage';

const WHEEL_COLORS = [
  '#0f766e',
  '#0369a1',
  '#b45309',
  '#4f46e5',
  '#be123c',
  '#15803d',
  '#7c3aed',
  '#0e7490',
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildWedgePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

interface SpinWheelPanelProps {
  uid: string;
}

export function SpinWheelPanel({ uid }: SpinWheelPanelProps) {
  const [presetId, setPresetId] = useState(DEFAULT_SPIN_PRESETS[0].id);
  const [presetLabel, setPresetLabel] = useState(DEFAULT_SPIN_PRESETS[0].label);
  const [options, setOptions] = useState<string[]>(DEFAULT_SPIN_PRESETS[0].options);
  const [newOption, setNewOption] = useState('');
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<string | null>(null);
  const [history, setHistory] = useState(() => getSavedSpinHistory(uid));

  const sliceAngle = useMemo(() => (options.length > 0 ? 360 / options.length : 360), [options.length]);

  function handleSelectPreset(id: string) {
    if (spinning) return;
    const found = DEFAULT_SPIN_PRESETS.find((p) => p.id === id);
    if (!found) return;
    setPresetId(found.id);
    setPresetLabel(found.label);
    setOptions([...found.options]);
    setWinner(null);
  }

  function handlePullKitchenMeals() {
    if (spinning) return;
    const shuffled = [...NUSANTARA_MEAL_TEMPLATES]
      .sort(() => Math.random() - 0.5)
      .slice(0, 6)
      .map((m) => m.dishName.split('&')[0].trim().slice(0, 24));
    setPresetId('dapur');
    setPresetLabel('Menu Dapur');
    setOptions(shuffled);
    setWinner(null);
  }

  function handleAddOption(e: FormEvent) {
    e.preventDefault();
    const clean = newOption.trim().slice(0, 32);
    if (!clean || options.length >= 12) return;
    setOptions((prev) => [...prev, clean]);
    setNewOption('');
  }

  function handleRemoveOption(index: number) {
    if (options.length <= 2 || spinning) return;
    setOptions((prev) => prev.filter((_, idx) => idx !== index));
    setWinner(null);
  }

  function handleSpin() {
    if (spinning || options.length < 2) return;
    setSpinning(true);
    setWinner(null);

    const pickedIndex = Math.floor(Math.random() * options.length);
    const targetSliceCenter = pickedIndex * sliceAngle + sliceAngle / 2;
    const fullSpins = (5 + Math.floor(Math.random() * 3)) * 360;
    const currentMod = ((rotation % 360) + 360) % 360;
    const delta = fullSpins + (360 - targetSliceCenter - currentMod + 360) % 360;
    const nextRotation = rotation + delta;

    ambientSoundEngine.playShortChime('tick');
    setRotation(nextRotation);

    window.setTimeout(() => {
      const picked = options[pickedIndex];
      setWinner(picked);
      setSpinning(false);
      ambientSoundEngine.playShortChime('win');

      const entry = {
        id: `spin-${Date.now()}`,
        label: presetLabel,
        result: picked,
        time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      };
      setHistory((prev) => {
        const next = [entry, ...prev].slice(0, 8);
        saveSpinHistory(uid, next);
        return next;
      });
    }, 3400);
  }

  return (
    <div className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line-subtle pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Disc className="w-5 h-5 text-brand shrink-0" />
            <h3 className="text-base font-semibold text-ink">Roda Keberuntungan Keluarga</h3>
          </div>
          <p className="text-xs text-ink-muted">
            Putar roda untuk menentukan makan malam, kegiatan akhir pekan, giliran tugas rumah, atau hadiah hemat tanpa debat.
          </p>
        </div>

        <button
          type="button"
          onClick={handlePullKitchenMeals}
          disabled={spinning}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg shrink-0 disabled:opacity-50 cursor-pointer"
        >
          <UtensilsCrossed className="w-3.5 h-3.5" />
          <span>Tarik dari Menu Dapur</span>
        </button>
      </div>

      {/* Preset Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {DEFAULT_SPIN_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            disabled={spinning}
            onClick={() => handleSelectPreset(preset.id)}
            className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg border transition-colors cursor-pointer disabled:opacity-60 ${
              presetId === preset.id
                ? 'bg-brand text-white border-brand'
                : 'bg-surface border-line text-ink-muted hover:text-ink hover:bg-surface-hover'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Wheel */}
        <div className="lg:col-span-6 flex flex-col items-center gap-5">
          <div className="relative w-72 h-72 sm:w-80 sm:h-80 select-none">
            {/* Pointer */}
            <div
              aria-hidden="true"
              className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-10 w-0 h-0 border-l-[12px] border-r-[12px] border-t-[20px] border-l-transparent border-r-transparent border-t-ink drop-shadow-xs"
            />
            <svg
              viewBox="0 0 260 260"
              className="w-full h-full drop-shadow-sm"
              style={{
                transform: `rotate(${rotation}deg)`,
                transition: spinning ? 'transform 3.4s cubic-bezier(0.16, 0.88, 0.22, 1)' : 'none',
              }}
            >
              {options.map((label, idx) => {
                const start = idx * sliceAngle;
                const end = start + sliceAngle;
                const mid = start + sliceAngle / 2;
                const textPos = polarToCartesian(130, 130, 82, mid);
                const shortLabel = label.length > 16 ? `${label.slice(0, 14)}…` : label;
                return (
                  <g key={`${label}-${idx}`}>
                    <path
                      d={buildWedgePath(130, 130, 124, start, end)}
                      fill={WHEEL_COLORS[idx % WHEEL_COLORS.length]}
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    <text
                      x={textPos.x}
                      y={textPos.y}
                      fill="#ffffff"
                      fontSize={options.length > 8 ? '8.5' : '9.5'}
                      fontWeight="600"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${mid - 90}, ${textPos.x}, ${textPos.y})`}
                    >
                      {shortLabel}
                    </text>
                  </g>
                );
              })}
              <circle cx="130" cy="130" r="18" fill="#ffffff" stroke="#e2e8f0" strokeWidth="2" />
              <circle cx="130" cy="130" r="7" fill="#0f766e" />
            </svg>
          </div>

          <button
            type="button"
            onClick={handleSpin}
            disabled={spinning || options.length < 2}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] text-sm font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
          >
            <RotateCw className={`w-4 h-4 ${spinning ? 'animate-spin' : ''}`} />
            <span>{spinning ? 'Memutar...' : 'Putar Roda Sekarang'}</span>
          </button>

          {winner && (
            <div
              role="status"
              className="w-full max-w-xs text-center rounded-xl border border-brand/40 bg-brand-soft px-4 py-3 space-y-0.5"
            >
              <p className="text-[11px] font-medium text-brand-ink">Hasil Terpilih · {presetLabel}</p>
              <p className="text-base font-bold text-ink">{winner}</p>
            </div>
          )}
        </div>

        {/* Options Editor & History */}
        <div className="lg:col-span-6 space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-ink">Daftar Pilihan ({options.length}/12)</span>
              <span className="text-ink-subtle">Minimal 2 pilihan</span>
            </div>

            <form onSubmit={handleAddOption} className="flex gap-2">
              <input
                type="text"
                value={newOption}
                onChange={(e) => setNewOption(e.target.value)}
                placeholder="Tambahkan pilihan baru..."
                maxLength={32}
                disabled={spinning || options.length >= 12}
                className="flex-1 px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
              />
              <button
                type="submit"
                disabled={spinning || options.length >= 12 || !newOption.trim()}
                className="inline-flex items-center gap-1 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah</span>
              </button>
            </form>

            <div className="divide-y divide-line-subtle border border-line rounded-xl max-h-56 overflow-y-auto">
              {options.map((item, idx) => (
                <div
                  key={`${item}-${idx}`}
                  className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: WHEEL_COLORS[idx % WHEEL_COLORS.length] }}
                      aria-hidden="true"
                    />
                    <span className="text-ink font-medium truncate">{item}</span>
                  </div>
                  <button
                    type="button"
                    disabled={options.length <= 2 || spinning}
                    onClick={() => handleRemoveOption(idx)}
                    aria-label={`Hapus ${item}`}
                    className="p-1.5 text-ink-subtle hover:text-red-600 disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {history.length > 0 && (
            <div className="pt-3 border-t border-line-subtle space-y-2">
              <p className="text-xs font-semibold text-ink">Riwayat Putaran Terakhir</p>
              <div className="space-y-1.5">
                {history.slice(0, 4).map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between gap-2 text-xs text-ink-muted"
                  >
                    <span className="truncate">
                      <strong className="text-ink">{h.result}</strong> · {h.label}
                    </span>
                    <span className="font-mono text-[11px] text-ink-subtle tabular-nums shrink-0">
                      {h.time}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
