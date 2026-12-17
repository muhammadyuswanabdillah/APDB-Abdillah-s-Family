import { FormEvent, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Award,
  CalendarCheck2,
  Check,
  Flame,
  PiggyBank,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  formatMonthLabel,
  formatRupiah,
  formatShortDate,
  getTodayDateString,
} from '../lib/constants';
import {
  evaluateNoSpendStreak,
  getSavedNoSpendSettings,
  saveNoSpendSettings,
} from '../lib/streakGamification';
import {
  ActiveTab,
  BillReminder,
  NoSpendSettings,
  SavingsGoal,
  TransactionItem,
} from '../types/finance';

interface StreakHematViewProps {
  uid: string;
  monthKey: string;
  familyName: string;
  transactions: TransactionItem[];
  goals: SavingsGoal[];
  reminders: BillReminder[];
  expenseCategories?: readonly string[];
  onRecordGoalContribution: (goal: SavingsGoal, addAmount: number) => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenWrapped: () => void;
}

export function StreakHematView({
  uid,
  monthKey,
  familyName,
  transactions,
  goals,
  reminders,
  expenseCategories = EXPENSE_CATEGORIES,
  onRecordGoalContribution,
  onNavigateTab,
  onOpenWrapped,
}: StreakHematViewProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [settings, setSettings] = useState<NoSpendSettings>(() => getSavedNoSpendSettings(uid));
  const [capInput, setCapInput] = useState<string>(() =>
    String(getSavedNoSpendSettings(uid).dailyCapAmount),
  );
  const [customSaveInput, setCustomSaveInput] = useState('');
  const [showRules, setShowRules] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const todayStr = getTodayDateString();

  const result = useMemo(
    () =>
      evaluateNoSpendStreak({
        transactions,
        goals,
        reminders,
        monthKey,
        settings,
      }),
    [transactions, goals, reminders, monthKey, settings],
  );

  const selectedGoal = useMemo(() => {
    if (goals.length === 0) return null;
    const matched = goals.find((g) => g.id === settings.selectedGoalId);
    return matched || goals[0];
  }, [goals, settings.selectedGoalId]);

  const goalPct = useMemo(() => {
    if (!selectedGoal || selectedGoal.targetAmount <= 0) return 0;
    return Math.min(100, Math.round((selectedGoal.savedAmount / selectedGoal.targetAmount) * 100));
  }, [selectedGoal]);

  const unlockedCount = result.badges.filter((b) => b.unlocked).length;
  const todayPledged = settings.manualPledgedDates.includes(todayStr);

  function persistSettings(next: NoSpendSettings) {
    setSettings(next);
    saveNoSpendSettings(uid, next);
  }

  function handleToggleTodayPledge() {
    const exists = settings.manualPledgedDates.includes(todayStr);
    const nextDates = exists
      ? settings.manualPledgedDates.filter((d) => d !== todayStr)
      : [...settings.manualPledgedDates, todayStr];
    persistSettings({ ...settings, manualPledgedDates: nextDates });
    setActionMsg(
      exists
        ? 'Ikrar No-Spend hari ini dibatalkan.'
        : `Hebat! Ikrar bebas pengeluaran impulsif ${formatShortDate(todayStr)} aktif.`,
    );
    window.setTimeout(() => setActionMsg(null), 3500);
  }

  function handleSaveCap(e: FormEvent) {
    e.preventDefault();
    const numeric = Math.max(0, Math.round(Number(capInput.replace(/[^\d]/g, '')) || 0));
    persistSettings({ ...settings, dailyCapAmount: numeric });
    setCapInput(String(numeric));
    setActionMsg(
      numeric === 0
        ? 'Mode murni No-Spend Day (Rp 0/hari) diaktifkan.'
        : `Batas hemat harian diperbarui ke ${formatRupiah(numeric)}/hari.`,
    );
    window.setTimeout(() => setActionMsg(null), 3000);
  }

  function handleToggleExcludedCategory(cat: string) {
    const exists = settings.excludedCategories.includes(cat);
    const next = exists
      ? settings.excludedCategories.filter((c) => c !== cat)
      : [...settings.excludedCategories, cat];
    persistSettings({ ...settings, excludedCategories: next });
  }

  function handleAddToPiggyBank(amount: number) {
    if (!selectedGoal || amount <= 0) return;
    onRecordGoalContribution(selectedGoal, amount);
    setActionMsg(
      `${formatRupiah(amount)} berhasil dimasukkan ke celengan "${selectedGoal.title}"!`,
    );
    window.setTimeout(() => setActionMsg(null), 3500);
  }

  function handleCustomPiggySubmit(e: FormEvent) {
    e.preventDefault();
    const amt = Math.max(0, Math.round(Number(customSaveInput.replace(/[^\d]/g, '')) || 0));
    if (amt <= 0) return;
    handleAddToPiggyBank(amt);
    setCustomSaveInput('');
  }

  const waterHeight = Math.max(8, Math.min(100, goalPct));
  const liquidTopY = 178 - (waterHeight / 100) * 124;

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header Bar */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Flame className="w-5 h-5 text-orange-600 dark:text-orange-400 shrink-0" />
            <h2 className="text-lg font-semibold text-ink">
              Streak Hemat & Tantangan No-Spend Day
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
            Jaga konsistensi {familyName} bebas dari pengeluaran impulsif, kumpulkan lencana keluarga, dan isi celengan impian secara visual.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleToggleTodayPledge}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              todayPledged
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-surface border border-line text-ink hover:bg-surface-hover'
            }`}
          >
            {todayPledged ? <Check className="w-4 h-4" /> : <CalendarCheck2 className="w-4 h-4" />}
            <span>{todayPledged ? 'Ikrar Hari Ini Aktif' : 'Ikrar No-Spend Hari Ini'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenWrapped}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            <span>Buka Keuangan Wrapped</span>
          </button>
        </div>
      </section>

      {actionMsg && (
        <div
          role="status"
          className="px-4 py-3 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-xs font-medium text-emerald-800 dark:text-emerald-200"
        >
          {actionMsg}
        </div>
      )}

      {/* 4-Column KPI Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface border border-line rounded-xl p-4 sm:p-5 space-y-1">
          <p className="text-xs font-medium text-ink-subtle">Streak Aktif Saat Ini</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-ink">
            {result.currentStreak} hari
          </p>
          <p className="text-xs text-ink-muted">
            {result.todayStatus.impulsiveSpent === 0
              ? 'Hari ini masih Rp 0 impulsif'
              : `Terpakai ${formatRupiah(result.todayStatus.impulsiveSpent)} hari ini`}
          </p>
        </div>

        <div className="bg-surface border border-line rounded-xl p-4 sm:p-5 space-y-1">
          <p className="text-xs font-medium text-ink-subtle">Rekor Streak Terpanjang</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-ink">
            {result.bestStreak} hari
          </p>
          <p className="text-xs text-ink-muted">Evaluasi 90 hari terakhir</p>
        </div>

        <div className="bg-surface border border-line rounded-xl p-4 sm:p-5 space-y-1">
          <p className="text-xs font-medium text-ink-subtle">
            Hari Hemat ({formatMonthLabel(monthKey)})
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {result.monthQualifyingDays} hari
          </p>
          <p className="text-xs text-ink-muted tabular-nums">
            Estimasi tersimpan ~{formatRupiah(result.estimatedMonthlySaved)}
          </p>
        </div>

        <div className="bg-surface border border-line rounded-xl p-4 sm:p-5 space-y-1">
          <p className="text-xs font-medium text-ink-subtle">Lencana Terbuka</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-ink">
            {unlockedCount} / {result.badges.length}
          </p>
          <p className="text-xs text-ink-muted">
            Batas harian:{' '}
            {settings.dailyCapAmount === 0 ? 'Rp 0 (Murni)' : formatRupiah(settings.dailyCapAmount)}
          </p>
        </div>
      </section>

      {/* Main Split: 30-Day Tracker Grid + Visual Piggy Bank */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: 30-Day Tracker + Rules */}
        <section className="lg:col-span-7 bg-surface border border-line rounded-xl p-5 sm:p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-ink">
                  Kalender 30 Hari Tantangan Hemat
                </h3>
                <p className="text-xs text-ink-muted">
                  Tagihan rutin yang dikecualikan tetap tercatat aman tanpa mematahkan streak belanja impulsif.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRules((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-ink bg-surface-hover border border-line rounded-lg hover:bg-surface"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{showRules ? 'Tutup Aturan' : 'Atur Batas & Kategori'}</span>
              </button>
            </div>

            {showRules && (
              <div className="p-4 rounded-xl bg-surface-hover/60 border border-line space-y-4">
                <form onSubmit={handleSaveCap} className="flex flex-wrap items-end gap-3">
                  <div className="space-y-1 flex-1 min-w-[200px]">
                    <label className="block text-xs font-medium text-ink-muted">
                      Batas Pengeluaran Harian (0 = Murni No-Spend Day)
                    </label>
                    <input
                      type="text"
                      value={capInput}
                      onChange={(e) => setCapInput(e.target.value)}
                      placeholder="0 atau 50000"
                      className="w-full px-3 py-2 min-h-[40px] text-xs font-mono text-ink bg-surface border border-line rounded-lg"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[0, 50000, 100000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setCapInput(String(preset));
                          persistSettings({ ...settings, dailyCapAmount: preset });
                        }}
                        className="px-2.5 py-2 min-h-[40px] text-xs font-mono font-medium bg-surface border border-line hover:bg-brand-soft hover:text-brand-ink rounded-lg"
                      >
                        {preset === 0 ? 'Rp 0' : formatRupiah(preset)}
                      </button>
                    ))}
                    <button
                      type="submit"
                      className="px-3.5 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
                    >
                      Simpan
                    </button>
                  </div>
                </form>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-ink-muted">
                    Kategori Dikecualikan dari Hitungan Impulsif (Tagihan Wajib):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {expenseCategories.map((cat) => {
                      const active = settings.excludedCategories.includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => handleToggleExcludedCategory(cat)}
                          className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                            active
                              ? 'bg-brand-soft text-brand-ink border-brand/30'
                              : 'bg-surface text-ink-muted border-line hover:text-ink'
                          }`}
                        >
                          {active ? '✓ ' : ''}
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-10 gap-2">
              {result.days30.map((d) => {
                const isToday = d.dateStr === todayStr;
                const boxClass =
                  d.status === 'no_spend'
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300/80 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-200'
                    : d.status === 'under_cap'
                      ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-300/80 dark:border-teal-700/60 text-teal-800 dark:text-teal-200'
                      : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800/60 text-red-700 dark:text-red-300';

                return (
                  <div
                    key={d.dateStr}
                    title={`${formatShortDate(d.dateStr)} · Impulsif: ${formatRupiah(d.impulsiveSpent)} · Tagihan Pokok: ${formatRupiah(d.essentialSpent)}`}
                    className={`p-2 rounded-lg border text-center space-y-0.5 ${boxClass} ${
                      isToday ? 'ring-2 ring-brand ring-offset-1 ring-offset-surface' : ''
                    }`}
                  >
                    <p className="text-[10px] opacity-80 leading-none">{d.dayLabel}</p>
                    <p className="text-sm font-bold font-mono tabular-nums leading-tight">
                      {d.dayNumber}
                    </p>
                    <p className="text-[10px] font-mono tabular-nums truncate">
                      {d.impulsiveSpent === 0
                        ? 'Rp 0'
                        : d.impulsiveSpent >= 1000
                          ? `${Math.round(d.impulsiveSpent / 1000)}rb`
                          : d.impulsiveSpent}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-line-subtle flex flex-wrap items-center justify-between gap-2 text-xs text-ink-subtle">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
                <span>Bebas Belanja (Rp 0)</span>
              </span>
              {settings.dailyCapAmount > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-teal-500 inline-block" />
                  <span>Di Bawah Batas</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-red-500 inline-block" />
                <span>Ada Pengeluaran / Lewat Batas</span>
              </span>
            </div>
            <span>Kotak berbingkai = Hari ini</span>
          </div>
        </section>

        {/* Right: Visual Piggy Bank / Celengan Impian */}
        <section className="lg:col-span-5 bg-surface border border-line rounded-xl p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PiggyBank className="w-5 h-5 text-brand shrink-0" />
                <h3 className="text-base font-semibold text-ink">Celengan Target Impian</h3>
              </div>
              {goals.length > 0 && (
                <select
                  aria-label="Pilih target celengan"
                  value={selectedGoal?.id || ''}
                  onChange={(e) =>
                    persistSettings({ ...settings, selectedGoalId: e.target.value })
                  }
                  className="px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-ink bg-surface border border-line rounded-lg max-w-[180px]"
                >
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {!selectedGoal ? (
              <div className="py-10 text-center space-y-3">
                <Target className="w-8 h-8 text-ink-subtle mx-auto" />
                <p className="text-sm font-medium text-ink">Belum Ada Target Tabungan</p>
                <p className="text-xs text-ink-muted max-w-xs mx-auto">
                  Buat target tabungan impian keluarga terlebih dahulu agar progres celengan visual terisi otomatis.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateTab('goals')}
                  className="px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
                >
                  Buat Target Tabungan
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row items-center gap-5 py-2">
                  {/* Interactive Custom SVG Savings Jar */}
                  <div className="w-36 h-44 shrink-0 flex items-center justify-center">
                    <svg
                      viewBox="0 0 160 200"
                      className="w-full h-full"
                      role="img"
                      aria-label={`Visual celengan ${selectedGoal.title} terisi ${goalPct}%`}
                    >
                      <defs>
                        <clipPath id="celenganJarClip">
                          <rect x="26" y="46" width="108" height="136" rx="22" />
                        </clipPath>
                        <linearGradient id="celenganLiquidGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#10b981" stopOpacity="0.85" />
                          <stop offset="100%" stopColor="#047857" stopOpacity="0.95" />
                        </linearGradient>
                      </defs>

                      {/* Jar Lid */}
                      <rect
                        x="44"
                        y="18"
                        width="72"
                        height="16"
                        rx="6"
                        className="fill-slate-700 dark:fill-slate-500"
                      />
                      <rect
                        x="38"
                        y="32"
                        width="84"
                        height="10"
                        rx="4"
                        className="fill-slate-500 dark:fill-slate-400"
                      />
                      {/* Coin slot */}
                      <rect x="64" y="21" width="32" height="4" rx="2" fill="#0f172a" />

                      {/* Jar Body Background */}
                      <rect
                        x="26"
                        y="46"
                        width="108"
                        height="136"
                        rx="22"
                        className="fill-slate-100 dark:fill-slate-800/70 stroke-slate-300 dark:stroke-slate-600"
                        strokeWidth="2.5"
                      />

                      {/* Animated Liquid & Coins inside Jar */}
                      <g clipPath="url(#celenganJarClip)">
                        <motion.rect
                          x="24"
                          width="112"
                          height="150"
                          fill="url(#celenganLiquidGrad)"
                          initial={false}
                          animate={{ y: liquidTopY }}
                          transition={
                            shouldReduceMotion
                              ? { duration: 0 }
                              : { type: 'spring', stiffness: 120, damping: 18 }
                          }
                        />
                        {goalPct >= 15 && (
                          <circle cx="58" cy="162" r="10" fill="#fbbf24" opacity="0.9" />
                        )}
                        {goalPct >= 40 && (
                          <circle cx="88" cy="156" r="11" fill="#f59e0b" opacity="0.92" />
                        )}
                        {goalPct >= 70 && (
                          <circle cx="104" cy="136" r="10" fill="#fcd34d" opacity="0.9" />
                        )}
                      </g>

                      {/* Percentage Label */}
                      <text
                        x="80"
                        y="112"
                        textAnchor="middle"
                        className="fill-slate-900 dark:fill-white font-bold text-[22px]"
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {goalPct}%
                      </text>
                    </svg>
                  </div>

                  <div className="flex-1 space-y-2 text-center sm:text-left min-w-0">
                    <p className="text-xs font-medium text-ink-subtle">
                      {selectedGoal.category}
                    </p>
                    <p className="text-base font-semibold text-ink truncate">
                      {selectedGoal.title}
                    </p>
                    <div className="space-y-0.5 tabular-nums">
                      <p className="text-sm font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        {formatRupiah(selectedGoal.savedAmount)}
                      </p>
                      <p className="text-xs text-ink-subtle font-mono">
                        dari target {formatRupiah(selectedGoal.targetAmount)}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {selectedGoal.savedAmount >= selectedGoal.targetAmount
                          ? 'Target celengan telah tercapai!'
                          : `Kurang ${formatRupiah(selectedGoal.targetAmount - selectedGoal.savedAmount)} lagi`}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Quick Streak Bonus Deposit */}
                <div className="pt-3 border-t border-line-subtle space-y-2.5">
                  <p className="text-xs font-semibold text-ink">
                    Setor Uang Hasil Berhemat ke Celengan
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {[25000, 50000, 100000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => handleAddToPiggyBank(amt)}
                        className="inline-flex items-center gap-1 px-3 py-2 min-h-[38px] text-xs font-mono font-semibold text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{formatRupiah(amt)}</span>
                      </button>
                    ))}
                  </div>
                  <form onSubmit={handleCustomPiggySubmit} className="flex gap-2">
                    <input
                      type="text"
                      value={customSaveInput}
                      onChange={(e) => setCustomSaveInput(e.target.value)}
                      placeholder="Nominal lain, mis. 75000"
                      className="flex-1 min-w-0 px-3 py-2 min-h-[38px] text-xs font-mono text-ink bg-surface border border-line rounded-lg"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 min-h-[38px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg shrink-0"
                    >
                      Masukkan
                    </button>
                  </form>
                </div>
              </>
            )}
          </div>
        </section>
      </div>

      {/* Achievement Badges Grid */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <h3 className="text-base font-semibold text-ink">
              Lencana Pencapaian Keluarga
            </h3>
          </div>
          <span className="text-xs text-ink-subtle tabular-nums">
            {unlockedCount} dari {result.badges.length} terbuka
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {result.badges.map((badge) => {
            const Icon = badge.unlocked ? Award : ShieldCheck;
            return (
              <div
                key={badge.id}
                className={`p-4 rounded-xl border space-y-2 transition-colors ${
                  badge.unlocked
                    ? 'bg-emerald-50/50 dark:bg-emerald-950/30 border-emerald-300/70 dark:border-emerald-800/60'
                    : 'bg-surface-hover/40 border-line opacity-80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <Icon
                    className={`w-5 h-5 shrink-0 ${
                      badge.unlocked
                        ? badge.tier === 'emas'
                          ? 'text-amber-500'
                          : badge.tier === 'perak'
                            ? 'text-sky-600 dark:text-sky-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        : 'text-ink-subtle'
                    }`}
                  />
                  <span className="text-[11px] font-medium text-ink-subtle capitalize">
                    {badge.tier} · {badge.unlocked ? 'Terbuka' : 'Terkunci'}
                  </span>
                </div>
                <p className="text-sm font-semibold text-ink">{badge.title}</p>
                <p className="text-xs text-ink-muted leading-relaxed">{badge.description}</p>
                <p className="text-[11px] font-mono tabular-nums text-ink-subtle pt-1 border-t border-line-subtle">
                  Progres: {badge.progressLabel}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
