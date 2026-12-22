import { FormEvent, useMemo, useState } from 'react';
import {
  Check,
  ChefHat,
  Music,
  Pause,
  Play,
  Plus,
  Radio,
  ShoppingCart,
  Sparkles,
  Square,
  Trash2,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import { formatRupiah } from '../lib/constants';
import {
  aggregateMealIngredients,
  createEmptyWeeklyMealGrid,
  createStarterWeeklyMealGrid,
  getSavedWeeklyMealPlan,
  MEAL_DAYS,
  MEAL_SLOTS,
  MealRecipeTemplate,
  NUSANTARA_MEAL_TEMPLATES,
  saveWeeklyMealPlan,
} from '../lib/mealPlannerStorage';
import {
  ActiveTab,
  CategoryBudget,
  MealDayKey,
  MealIngredientItem,
  MealSlotKey,
  MusicTrack,
  PlannedMealItem,
  RadioStation,
  ShoppingWishlistItem,
  TransactionItem,
  WeeklyMealGrid,
} from '../types/finance';
import { ActiveAudioState } from './MediaView';
import { LeftoverMealAdvisorPanel } from './LeftoverMealAdvisorPanel';

interface MealPlannerViewProps {
  uid: string;
  monthKey: string;
  budgets: CategoryBudget[];
  monthTransactions: TransactionItem[];
  shoppingItems: ShoppingWishlistItem[];
  onSaveShoppingItem: (item: ShoppingWishlistItem) => void;
  onNavigateTab: (tab: ActiveTab) => void;
  // Companion Audio Props (Music / Radio while planning breakfast & kitchen budget)
  audioState: ActiveAudioState;
  musicTracks: MusicTrack[];
  radioStations: RadioStation[];
  onToggleTrack: (track: MusicTrack) => void;
  onToggleStation: (station: RadioStation) => void;
  onStopAudio: () => void;
}

export function MealPlannerView({
  uid,
  budgets,
  monthTransactions,
  shoppingItems,
  onSaveShoppingItem,
  onNavigateTab,
  audioState,
  musicTracks,
  radioStations,
  onToggleTrack,
  onToggleStation,
  onStopAudio,
}: MealPlannerViewProps) {
  const [mealGrid, setMealGrid] = useState<WeeklyMealGrid>(() => getSavedWeeklyMealPlan(uid));
  const [selectedDay, setSelectedDay] = useState<MealDayKey>('senin');
  const [editingSlot, setEditingSlot] = useState<MealSlotKey | null>(null);
  const [dishInput, setDishInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [ingredientsDraft, setIngredientsDraft] = useState<MealIngredientItem[]>([]);
  const [newIngName, setNewIngName] = useState('');
  const [newIngQty, setNewIngQty] = useState('1 paket');
  const [newIngPrice, setNewIngPrice] = useState('15000');
  const [feedback, setFeedback] = useState<string | null>(null);

  const pendingShoppingTitles = useMemo(
    () => shoppingItems.filter((i) => !i.checked).map((i) => i.title),
    [shoppingItems],
  );

  const aggregatedIngredients = useMemo(
    () => aggregateMealIngredients(mealGrid, pendingShoppingTitles),
    [mealGrid, pendingShoppingTitles],
  );

  const missingIngredients = useMemo(
    () => aggregatedIngredients.filter((ing) => !ing.alreadyInShoppingList),
    [aggregatedIngredients],
  );

  const totalPlannedGroceryCost = useMemo(
    () => aggregatedIngredients.reduce((s, i) => s + i.totalEstimatedCost, 0),
    [aggregatedIngredients],
  );

  const kitchenBudgetLimit = useMemo(() => {
    const match = budgets.find((b) =>
      b.category.toLowerCase().includes('rumah tangga') ||
      b.category.toLowerCase().includes('dapur') ||
      b.category.toLowerCase().includes('makan'),
    );
    return match ? match.monthlyLimit : 0;
  }, [budgets]);

  const kitchenSpentThisMonth = useMemo(
    () =>
      monthTransactions
        .filter(
          (t) =>
            t.type === 'expense' &&
            (t.category.toLowerCase().includes('rumah tangga') ||
              t.category.toLowerCase().includes('dapur') ||
              t.category.toLowerCase().includes('makan')),
        )
        .reduce((s, t) => s + t.amount, 0),
    [monthTransactions],
  );

  const kitchenRemaining =
    kitchenBudgetLimit > 0 ? kitchenBudgetLimit - kitchenSpentThisMonth : null;

  const totalPlannedMeals = useMemo(() => {
    let count = 0;
    for (const day of MEAL_DAYS) {
      for (const slot of MEAL_SLOTS) {
        if (mealGrid[day.key]?.[slot.key]) count += 1;
      }
    }
    return count;
  }, [mealGrid]);

  function persistGrid(next: WeeklyMealGrid) {
    setMealGrid(next);
    saveWeeklyMealPlan(uid, next);
  }

  function handleApplyStarterWeek() {
    persistGrid(createStarterWeeklyMealGrid());
    setFeedback('Paket Menu Hemat Nusantara 7 hari berhasil diterapkan.');
    window.setTimeout(() => setFeedback(null), 3500);
  }

  function handleClearWeek() {
    persistGrid(createEmptyWeeklyMealGrid());
    setEditingSlot(null);
    setFeedback('Jadwal menu mingguan dikosongkan.');
    window.setTimeout(() => setFeedback(null), 2500);
  }

  function openSlotEditor(slot: MealSlotKey) {
    const existing = mealGrid[selectedDay]?.[slot];
    setEditingSlot(slot);
    setDishInput(existing?.dishName || '');
    setNotesInput(existing?.notes || '');
    setIngredientsDraft(existing?.ingredients ? [...existing.ingredients] : []);
  }

  function applyTemplateToEditor(tpl: MealRecipeTemplate) {
    setDishInput(tpl.dishName);
    setNotesInput(tpl.notes);
    setIngredientsDraft(
      tpl.ingredients.map((ing, i) => ({
        id: `ing-${Date.now()}-${i}`,
        name: ing.name,
        qtyLabel: ing.qtyLabel,
        estimatedPrice: ing.estimatedPrice,
      })),
    );
  }

  function handleAddIngredientDraft() {
    const clean = newIngName.trim();
    if (!clean) return;
    const price = Math.max(0, Math.round(Number(newIngPrice.replace(/[^\d]/g, '')) || 0));
    setIngredientsDraft((prev) => [
      ...prev,
      {
        id: `ing-${Date.now()}-${prev.length}`,
        name: clean.slice(0, 60),
        qtyLabel: newIngQty.trim().slice(0, 24) || '1 porsi',
        estimatedPrice: price,
      },
    ]);
    setNewIngName('');
  }

  function handleSaveSlotForm(e: FormEvent) {
    e.preventDefault();
    if (!editingSlot || !dishInput.trim()) return;
    const nextMeal: PlannedMealItem = {
      dishName: dishInput.trim().slice(0, 100),
      notes: notesInput.trim().slice(0, 160),
      ingredients: ingredientsDraft,
    };
    const next: WeeklyMealGrid = {
      ...mealGrid,
      [selectedDay]: {
        ...mealGrid[selectedDay],
        [editingSlot]: nextMeal,
      },
    };
    persistGrid(next);
    setEditingSlot(null);
    setFeedback(`Menu ${editingSlot} hari ${selectedDay} tersimpan.`);
    window.setTimeout(() => setFeedback(null), 2500);
  }

  function handleRemoveSlot(slot: MealSlotKey) {
    const next: WeeklyMealGrid = {
      ...mealGrid,
      [selectedDay]: {
        ...mealGrid[selectedDay],
        [slot]: null,
      },
    };
    persistGrid(next);
  }

  function handlePushIngredientsToShoppingList(onlyMissing: boolean) {
    const targets = onlyMissing ? missingIngredients : aggregatedIngredients;
    if (targets.length === 0) return;

    const now = Date.now();
    targets.forEach((ing, idx) => {
      onSaveShoppingItem({
        id: `shop-meal-${now}-${idx}`,
        title: ing.name,
        category: 'Keperluan Rumah Tangga',
        estimatedPrice: Math.max(1000, ing.totalEstimatedCost),
        quantity: 1,
        priority: 'Penting',
        checked: false,
        notes: `Dari Menu Dapur (${ing.qtyLabels.join(', ') || `${ing.occurrences}x masak`})`,
        createdAt: new Date().toISOString().slice(0, 10),
      });
    });

    setFeedback(
      `${targets.length} bahan dapur otomatis ditambahkan ke tab Belanja & Wishlist!`,
    );
    window.setTimeout(() => setFeedback(null), 4000);
  }

  const featuredRadio = radioStations[0] || null;
  const featuredTrack = musicTracks[0] || null;
  const activeAudioTitle =
    audioState.sourceKind === 'music'
      ? audioState.track?.title
      : audioState.sourceKind === 'radio'
        ? audioState.station?.name
        : null;

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header & Morning Companion Radio/Music Strip */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ChefHat className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
              <h2 className="text-lg font-semibold text-ink">
                Perencana Menu Makan & Daftar Belanja Dapur Otomatis
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
              Rencanakan sarapan hingga makan malam keluarga, cek kesesuaian dengan anggaran dapur, dan kirim bahan masakan ke Daftar Belanja dengan 1 klik.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleApplyStarterWeek}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
            >
              <Sparkles className="w-4 h-4" />
              <span>Isi Paket Menu Hemat 7 Hari</span>
            </button>
            {totalPlannedMeals > 0 && (
              <button
                type="button"
                onClick={handleClearWeek}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 min-h-[40px] text-xs font-medium text-ink-muted bg-surface border border-line hover:text-ink hover:bg-surface-hover rounded-lg"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Reset Minggu</span>
              </button>
            )}
          </div>
        </div>

        {/* Integrated Morning Audio Companion Bar */}
        <div className="pt-3 border-t border-line-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Radio className="w-4 h-4 text-brand shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink truncate">
                {activeAudioTitle
                  ? `${audioState.isPlaying ? 'Sedang diputar' : 'Dijeda'}: ${activeAudioTitle}`
                  : 'Teman Masak & Rencana Pagi'}
              </p>
              <p className="text-[11px] text-ink-subtle truncate">
                Putar radio atau musik santai sambil menyusun menu keluarga — musik tetap jalan walau pindah tab.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {featuredRadio && (
              <button
                type="button"
                onClick={() => onToggleStation(featuredRadio)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-ink bg-surface-hover border border-line hover:bg-brand-soft hover:text-brand-ink rounded-lg"
              >
                {audioState.sourceKind === 'radio' &&
                audioState.station?.id === featuredRadio.id &&
                audioState.isPlaying ? (
                  <Pause className="w-3.5 h-3.5 text-brand" />
                ) : (
                  <Play className="w-3.5 h-3.5 text-brand" />
                )}
                <span className="truncate max-w-[140px]">{featuredRadio.name}</span>
              </button>
            )}

            {featuredTrack && (
              <button
                type="button"
                onClick={() => onToggleTrack(featuredTrack)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-ink bg-surface-hover border border-line hover:bg-brand-soft hover:text-brand-ink rounded-lg"
              >
                {audioState.sourceKind === 'music' &&
                audioState.track?.id === featuredTrack.id &&
                audioState.isPlaying ? (
                  <Pause className="w-3.5 h-3.5 text-brand" />
                ) : (
                  <Music className="w-3.5 h-3.5 text-brand" />
                )}
                <span className="truncate max-w-[140px]">{featuredTrack.title}</span>
              </button>
            )}

            {audioState.sourceKind && (
              <button
                type="button"
                onClick={onStopAudio}
                aria-label="Hentikan audio"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-red-600 dark:text-red-400 bg-surface border border-line rounded-lg"
              >
                <Square className="w-3 h-3" />
                <span>Stop</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigateTab('media')}
              className="px-3 py-1.5 min-h-[36px] text-xs font-semibold text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg"
            >
              Pilih Saluran Lain
            </button>
          </div>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className="px-4 py-3 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-xs font-medium text-emerald-800 dark:text-emerald-200"
        >
          {feedback}
        </div>
      )}

      {/* Kitchen Budget vs Planned Meal Cost KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-surface border border-line rounded-xl p-4 sm:p-5 space-y-1">
          <p className="text-xs font-medium text-ink-subtle">Menu Terjadwal Minggu Ini</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-ink">
            {totalPlannedMeals} / 21 sesi
          </p>
          <p className="text-xs text-ink-muted">
            {aggregatedIngredients.length} bahan masakan terdeteksi otomatis
          </p>
        </div>

        <div className="bg-surface border border-line rounded-xl p-4 sm:p-5 space-y-1">
          <p className="text-xs font-medium text-ink-subtle">Estimasi Belanja Dapur</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-ink">
            {formatRupiah(totalPlannedGroceryCost)}
          </p>
          <p className="text-xs text-ink-muted tabular-nums">
            {missingIngredients.length} bahan belum masuk Daftar Belanja
          </p>
        </div>

        <div className="bg-surface border border-line rounded-xl p-4 sm:p-5 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-ink-subtle">Anggaran Dapur Bulan Ini</p>
            <Wallet className="w-3.5 h-3.5 text-ink-subtle" />
          </div>
          <p
            className={`text-2xl font-bold font-mono tabular-nums ${
              kitchenRemaining !== null && kitchenRemaining < totalPlannedGroceryCost
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {kitchenRemaining !== null
              ? formatRupiah(kitchenRemaining)
              : formatRupiah(kitchenSpentThisMonth)}
          </p>
          <p className="text-xs text-ink-muted tabular-nums">
            {kitchenBudgetLimit > 0
              ? `Sisa dari limit ${formatRupiah(kitchenBudgetLimit)}`
              : 'Limit pos Keperluan Rumah Tangga belum diset'}
          </p>
        </div>
      </section>

      {/* Main Split: Day Meal Grid (Left) + Auto Kitchen Grocery List (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Day Selector & Slots */}
        <section className="lg:col-span-7 bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {MEAL_DAYS.map((day) => {
              const active = selectedDay === day.key;
              const filledCount = MEAL_SLOTS.filter((s) => Boolean(mealGrid[day.key]?.[s.key])).length;
              return (
                <button
                  key={day.key}
                  type="button"
                  onClick={() => {
                    setSelectedDay(day.key);
                    setEditingSlot(null);
                  }}
                  className={`px-3 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-brand text-white'
                      : 'bg-surface-hover text-ink-muted hover:text-ink border border-line'
                  }`}
                >
                  <span>{day.label}</span>
                  <span className="ml-1.5 font-mono opacity-80">({filledCount}/3)</span>
                </button>
              );
            })}
          </div>

          <div className="divide-y divide-line-subtle border border-line rounded-xl overflow-hidden">
            {MEAL_SLOTS.map((slot) => {
              const meal = mealGrid[selectedDay]?.[slot.key] || null;
              const isEditing = editingSlot === slot.key;

              return (
                <div key={slot.key} className="p-4 space-y-3 bg-surface">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs font-semibold text-brand-ink">{slot.label}</p>
                      {meal ? (
                        <>
                          <p className="text-sm font-semibold text-ink">{meal.dishName}</p>
                          {meal.notes && (
                            <p className="text-xs text-ink-muted">{meal.notes}</p>
                          )}
                          {meal.ingredients.length > 0 && (
                            <p className="text-xs text-ink-subtle tabular-nums">
                              Bahan: {meal.ingredients.map((i) => `${i.name} (${i.qtyLabel})`).join(' · ')}
                            </p>
                          )}
                        </>
                      ) : (
                        <p className="text-xs text-ink-subtle">Belum ada menu direncanakan.</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => (isEditing ? setEditingSlot(null) : openSlotEditor(slot.key))}
                        className="px-3 py-1.5 min-h-[36px] text-xs font-medium text-ink bg-surface-hover border border-line hover:bg-brand-soft hover:text-brand-ink rounded-lg"
                      >
                        {isEditing ? 'Tutup' : meal ? 'Ubah' : 'Atur Menu'}
                      </button>
                      {meal && !isEditing && (
                        <button
                          type="button"
                          onClick={() => handleRemoveSlot(slot.key)}
                          aria-label={`Hapus menu ${slot.label}`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isEditing && (
                    <form
                      onSubmit={handleSaveSlotForm}
                      className="pt-3 border-t border-line-subtle space-y-3"
                    >
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-medium text-ink-subtle">
                          Pilih cepat ide masakan rumahan:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {NUSANTARA_MEAL_TEMPLATES.map((tpl) => (
                            <button
                              key={tpl.id}
                              type="button"
                              onClick={() => applyTemplateToEditor(tpl)}
                              className="px-2.5 py-1 text-[11px] font-medium text-ink bg-surface-hover border border-line hover:border-brand rounded-md"
                            >
                              {tpl.dishName.split('&')[0].trim()}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          required
                          value={dishInput}
                          onChange={(e) => setDishInput(e.target.value)}
                          placeholder="Nama hidangan, mis. Sayur Bayam & Ikan Goreng"
                          className="w-full px-3 py-2 min-h-[38px] text-xs text-ink bg-surface border border-line rounded-lg"
                        />
                        <input
                          type="text"
                          value={notesInput}
                          onChange={(e) => setNotesInput(e.target.value)}
                          placeholder="Catatan singkat (opsional)"
                          className="w-full px-3 py-2 min-h-[38px] text-xs text-ink bg-surface border border-line rounded-lg"
                        />
                      </div>

                      <div className="space-y-2">
                        <p className="text-[11px] font-medium text-ink-muted">
                          Daftar Bahan untuk Belanja Dapur:
                        </p>
                        {ingredientsDraft.length > 0 && (
                          <div className="space-y-1">
                            {ingredientsDraft.map((ing) => (
                              <div
                                key={ing.id}
                                className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 bg-surface-hover rounded-lg"
                              >
                                <span className="text-ink truncate">
                                  {ing.name} · <span className="text-ink-subtle">{ing.qtyLabel}</span>
                                </span>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span className="font-mono tabular-nums text-ink-muted">
                                    {formatRupiah(ing.estimatedPrice)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setIngredientsDraft((prev) =>
                                        prev.filter((x) => x.id !== ing.id),
                                      )
                                    }
                                    className="text-ink-subtle hover:text-red-600"
                                    aria-label={`Hapus bahan ${ing.name}`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <input
                            type="text"
                            value={newIngName}
                            onChange={(e) => setNewIngName(e.target.value)}
                            placeholder="Nama bahan, mis. Bayam / Telur"
                            className="sm:col-span-5 px-2.5 py-1.5 min-h-[36px] text-xs text-ink bg-surface border border-line rounded-lg"
                          />
                          <input
                            type="text"
                            value={newIngQty}
                            onChange={(e) => setNewIngQty(e.target.value)}
                            placeholder="Takaran (1 ikat / 500gr)"
                            className="sm:col-span-3 px-2.5 py-1.5 min-h-[36px] text-xs text-ink bg-surface border border-line rounded-lg"
                          />
                          <input
                            type="text"
                            value={newIngPrice}
                            onChange={(e) => setNewIngPrice(e.target.value)}
                            placeholder="Estimasi Rp"
                            className="sm:col-span-2 px-2.5 py-1.5 min-h-[36px] text-xs font-mono text-ink bg-surface border border-line rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={handleAddIngredientDraft}
                            className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 min-h-[36px] text-xs font-semibold text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Bahan</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="submit"
                          className="px-4 py-2 min-h-[38px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
                        >
                          Simpan Menu {slot.label}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Auto-Generated Kitchen Grocery List */}
        <section className="lg:col-span-5 bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <UtensilsCrossed className="w-4 h-4 text-brand shrink-0" />
                <h3 className="text-base font-semibold text-ink">
                  Daftar Belanja Dapur Otomatis
                </h3>
              </div>
              <p className="text-xs text-ink-muted mt-0.5">
                Dirangkum otomatis dari seluruh jadwal menu mingguan di samping.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('shopping')}
              className="text-xs font-semibold text-brand-ink hover:underline shrink-0"
            >
              Buka Belanja →
            </button>
          </div>

          {aggregatedIngredients.length === 0 ? (
            <div className="py-10 text-center space-y-3 border border-dashed border-line rounded-xl px-4">
              <ShoppingCart className="w-8 h-8 text-ink-subtle mx-auto" />
              <p className="text-sm font-medium text-ink">Belum Ada Bahan Terkumpul</p>
              <p className="text-xs text-ink-muted">
                Tambahkan menu harian atau klik "Isi Paket Menu Hemat 7 Hari" agar daftar belanja dapur tersusun otomatis.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={missingIngredients.length === 0}
                  onClick={() => handlePushIngredientsToShoppingList(true)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[40px] text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-50"
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  <span>
                    {missingIngredients.length > 0
                      ? `Masukkan ${missingIngredients.length} Bahan ke Daftar Belanja`
                      : 'Semua Bahan Sudah di Daftar Belanja'}
                  </span>
                </button>
              </div>

              <div className="divide-y divide-line-subtle border border-line rounded-xl max-h-[420px] overflow-y-auto">
                {aggregatedIngredients.map((ing) => (
                  <div
                    key={ing.key}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-ink truncate">{ing.name}</p>
                      <p className="text-ink-subtle truncate tabular-nums">
                        {ing.occurrences}x jadwal · {ing.qtyLabels.join(', ') || '1 paket'}
                      </p>
                    </div>
                    <div className="text-right shrink-0 space-y-0.5">
                      <p className="font-mono font-semibold tabular-nums text-ink">
                        {formatRupiah(ing.totalEstimatedCost)}
                      </p>
                      {ing.alreadyInShoppingList ? (
                        <p className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                          <Check className="w-3 h-3" />
                          <span>Di Daftar Belanja</span>
                        </p>
                      ) : (
                        <p className="text-[11px] text-amber-700 dark:text-amber-400">
                          Siap dikirim
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      <LeftoverMealAdvisorPanel
        selectedDayLabel={MEAL_DAYS.find((d) => d.key === selectedDay)?.label || 'Senin'}
        kitchenRemaining={kitchenRemaining}
        onApplyMealToSlot={(dish, slot, ingredients, notes) => {
          const nextMeal: PlannedMealItem = {
            dishName: dish,
            notes: notes.slice(0, 120),
            ingredients,
          };
          const nextGrid: WeeklyMealGrid = {
            ...mealGrid,
            [selectedDay]: {
              ...mealGrid[selectedDay],
              [slot]: nextMeal,
            },
          };
          persistGrid(nextGrid);
          setFeedback(`"${dish}" dipasang ke jadwal hari ${MEAL_DAYS.find((d) => d.key === selectedDay)?.label || selectedDay}.`);
          window.setTimeout(() => setFeedback(null), 3500);
        }}
        onAddMissingToShopping={(ingredients) => {
          ingredients.forEach((ing, idx) => {
            onSaveShoppingItem({
              id: `shop-adv-${Date.now()}-${idx}`,
              title: `${ing.name} (${ing.qtyLabel})`,
              category: 'Keperluan Rumah Tangga',
              estimatedPrice: ing.estimatedPrice,
              actualPrice: 0,
              quantity: 1,
              priority: 'Penting',
              checked: false,
              notes: 'Dari Asisten Menu Sisa Bahan',
              createdAt: new Date().toISOString().slice(0, 10),
            });
          });
          setFeedback(`${ingredients.length} bahan tambahan ditambahkan ke Daftar Belanja.`);
          window.setTimeout(() => setFeedback(null), 3500);
        }}
      />
    </div>
  );
}
