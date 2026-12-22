import { useState } from 'react';
import { Loader2, Plus, Sparkles } from 'lucide-react';
import { auth } from '../lib/firebase';
import { formatRupiah } from '../lib/constants';
import { LeftoverMealSuggestion, matchLeftoverRecipes } from '../lib/mealAdvisor';
import { MealIngredientItem, MealSlotKey } from '../types/finance';

interface LeftoverMealAdvisorPanelProps {
  selectedDayLabel: string;
  kitchenRemaining: number | null;
  onApplyMealToSlot: (
    dish: string,
    slot: MealSlotKey,
    ingredients: MealIngredientItem[],
    notes: string,
  ) => void;
  onAddMissingToShopping: (ingredients: MealIngredientItem[]) => void;
}

const SLOT_LABELS: Record<MealSlotKey, string> = {
  sarapan: 'Sarapan',
  siang: 'Makan Siang',
  malam: 'Makan Malam',
};

const QUICK_FRIDGE_CHIPS = ['telur, nasi, bawang', 'tempe, tahu, kecap', 'ayam, kangkung', 'kentang, wortel, kol'];

export function LeftoverMealAdvisorPanel({
  selectedDayLabel,
  kitchenRemaining,
  onApplyMealToSlot,
  onAddMissingToShopping,
}: LeftoverMealAdvisorPanelProps) {
  const [ingredientsText, setIngredientsText] = useState('');
  const [suggestions, setSuggestions] = useState<LeftoverMealSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [modeNote, setModeNote] = useState<string | null>(null);

  const weeklyBudget =
    kitchenRemaining !== null && kitchenRemaining > 0
      ? Math.round(kitchenRemaining / 4)
      : 0;

  async function handleAnalyze(overrideText?: string) {
    const query = (overrideText ?? ingredientsText).trim();
    if (!query) return;
    if (overrideText !== undefined) setIngredientsText(overrideText);

    setLoading(true);
    setModeNote(null);

    const localResults = matchLeftoverRecipes({
      ingredientsText: query,
      weeklyKitchenBudget: weeklyBudget,
      limit: 4,
    });
    setSuggestions(localResults);

    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (idToken) {
        const res = await fetch('/api/meal-advisor', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            ingredientsText: query,
            weeklyBudget,
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as {
            suggestions?: Array<{
              id: string;
              dish: string;
              reason: string;
              slotHint: MealSlotKey;
              estimatedExtraCost: number;
              missingIngredients: MealIngredientItem[];
            }>;
            mode?: string;
          };
          if (json.mode === 'ai' && Array.isArray(json.suggestions) && json.suggestions.length > 0) {
            const aiMapped: LeftoverMealSuggestion[] = json.suggestions.map((s) => ({
              id: s.id,
              dish: s.dish,
              reason: s.reason,
              slotHint: s.slotHint,
              matchScorePct: 85,
              matchedIngredients: [],
              missingIngredients: Array.isArray(s.missingIngredients)
                ? s.missingIngredients.map((ing, idx) => ({
                    ...ing,
                    id: ing.id || `${s.id}-ing-${idx}`,
                  }))
                : [],
              estimatedExtraCost: s.estimatedExtraCost,
              estimatedSavingsVsEatOut: Math.max(0, 45000 - s.estimatedExtraCost),
              source: 'ai',
            }));
            setSuggestions([...aiMapped, ...localResults.slice(0, 2)]);
            setModeNote('Rekomendasi disesuaikan otomatis dengan bahan sisa & anggaran dapur Anda.');
          } else {
            setModeNote('Menampilkan kecocokan resep hemat lokal berdasarkan bahan di kulkas.');
          }
        }
      }
    } catch {
      setModeNote('Menampilkan kecocokan resep hemat lokal.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-ink">
            Asisten Menu Dapur Hemat (Berbasis Sisa Bahan)
          </h3>
          <p className="text-xs text-ink-subtle mt-0.5">
            Ketik bahan yang masih ada di kulkas untuk mendapat saran menu hemat &amp; langsung pasang ke jadwal hari <strong>{selectedDayLabel}</strong>.
          </p>
        </div>
        {weeklyBudget > 0 && (
          <div className="text-left sm:text-right text-xs font-mono tabular-nums">
            <span className="text-ink-subtle">Acuan budget/minggu: </span>
            <span className="font-semibold text-brand-ink">{formatRupiah(weeklyBudget)}</span>
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={ingredientsText}
          onChange={(e) => setIngredientsText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void handleAnalyze();
            }
          }}
          placeholder="Contoh: telur, tempe, kangkung, nasi putih..."
          className="flex-1 px-3 py-2 text-xs rounded-lg border border-line bg-surface text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-brand/30"
        />
        <button
          type="button"
          disabled={loading || !ingredientsText.trim()}
          onClick={() => void handleAnalyze()}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-brand text-white hover:bg-brand-hover disabled:opacity-50 whitespace-nowrap"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          <span>Cari Ide Menu Hemat</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="text-ink-subtle">Coba cepat:</span>
        {QUICK_FRIDGE_CHIPS.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => void handleAnalyze(chip)}
            className="px-2 py-0.5 rounded-md bg-surface-hover text-ink-muted hover:text-ink transition-colors"
          >
            {chip}
          </button>
        ))}
      </div>

      {modeNote && <p className="text-[11px] text-ink-subtle">{modeNote}</p>}

      {suggestions.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-line-subtle">
          {suggestions.map((s) => (
            <div key={s.id} className="space-y-2 pb-3 border-b border-line-subtle md:border-b-0">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-ink">{s.dish}</p>
                  <p className="text-[11px] text-ink-subtle">
                    {SLOT_LABELS[s.slotHint]} · {s.source === 'ai' ? 'Saran Cerdas' : `Cocok ${s.matchScorePct}%`}
                  </p>
                </div>
                <span className="text-xs font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400 shrink-0">
                  Hemat ≈{formatRupiah(s.estimatedSavingsVsEatOut)}
                </span>
              </div>
              <p className="text-xs text-ink-muted">{s.reason}</p>
              <p className="text-[11px] text-ink-subtle font-mono tabular-nums">
                Tambahan belanja: {formatRupiah(s.estimatedExtraCost)}
                {s.missingIngredients.length > 0
                  ? ` (${s.missingIngredients.map((i) => i.name).join(', ')})`
                  : ' (semua bahan ada)'}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onApplyMealToSlot(
                      s.dish,
                      s.slotHint,
                      s.missingIngredients,
                      s.reason,
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-brand text-white hover:bg-brand-hover"
                >
                  <Plus className="w-3 h-3" />
                  <span>Pasang ({selectedDayLabel} · {SLOT_LABELS[s.slotHint]})</span>
                </button>
                {s.missingIngredients.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onAddMissingToShopping(s.missingIngredients)}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-line bg-surface hover:bg-surface-hover text-ink"
                  >
                    + Bahan ke Belanja
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
