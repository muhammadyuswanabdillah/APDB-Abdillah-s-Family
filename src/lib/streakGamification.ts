import { getTodayDateString } from './constants';
import {
  AchievementBadgeItem,
  BillReminder,
  DayStreakEntry,
  NoSpendSettings,
  SavingsGoal,
  TransactionItem,
} from '../types/finance';

export const DEFAULT_NO_SPEND_EXCLUDED_CATEGORIES = [
  'Angsuran Rumah',
  'Listrik',
  'Tagihan Internet',
  'Tiket Kereta',
];

function getStorageKey(uid: string): string {
  return `kas_keluarga_nospend_v1_${uid || 'default'}`;
}

export function getSavedNoSpendSettings(uid: string): NoSpendSettings {
  try {
    const raw = window.localStorage.getItem(getStorageKey(uid));
    if (!raw) {
      return {
        dailyCapAmount: 0,
        excludedCategories: [...DEFAULT_NO_SPEND_EXCLUDED_CATEGORIES],
        manualPledgedDates: [],
        selectedGoalId: '',
      };
    }
    const parsed = JSON.parse(raw) as Partial<NoSpendSettings>;
    return {
      dailyCapAmount:
        typeof parsed.dailyCapAmount === 'number' && parsed.dailyCapAmount >= 0
          ? Math.round(parsed.dailyCapAmount)
          : 0,
      excludedCategories: Array.isArray(parsed.excludedCategories)
        ? parsed.excludedCategories.filter((c): c is string => typeof c === 'string')
        : [...DEFAULT_NO_SPEND_EXCLUDED_CATEGORIES],
      manualPledgedDates: Array.isArray(parsed.manualPledgedDates)
        ? parsed.manualPledgedDates.filter((d): d is string => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-90)
        : [],
      selectedGoalId: typeof parsed.selectedGoalId === 'string' ? parsed.selectedGoalId : '',
    };
  } catch {
    return {
      dailyCapAmount: 0,
      excludedCategories: [...DEFAULT_NO_SPEND_EXCLUDED_CATEGORIES],
      manualPledgedDates: [],
      selectedGoalId: '',
    };
  }
}

export function saveNoSpendSettings(uid: string, settings: NoSpendSettings): void {
  try {
    window.localStorage.setItem(
      getStorageKey(uid),
      JSON.stringify({
        dailyCapAmount: Math.max(0, Math.round(settings.dailyCapAmount)),
        excludedCategories: settings.excludedCategories.slice(0, 30),
        manualPledgedDates: settings.manualPledgedDates.slice(-90),
        selectedGoalId: settings.selectedGoalId || '',
      }),
    );
  } catch {
    // ignore storage quota errors
  }
}

function toLocalDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const SHORT_DAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export interface StreakEvaluationResult {
  currentStreak: number;
  bestStreak: number;
  monthQualifyingDays: number;
  todayStatus: DayStreakEntry;
  days30: DayStreakEntry[];
  estimatedMonthlySaved: number;
  badges: AchievementBadgeItem[];
}

export function evaluateNoSpendStreak(params: {
  transactions: TransactionItem[];
  goals: SavingsGoal[];
  reminders: BillReminder[];
  monthKey: string;
  settings: NoSpendSettings;
}): StreakEvaluationResult {
  const todayStr = getTodayDateString();
  const excludedSet = new Set(params.settings.excludedCategories);
  const pledgedSet = new Set(params.settings.manualPledgedDates);
  const dailyCap = Math.max(0, params.settings.dailyCapAmount);

  const dailySpendMap = new Map<string, { impulsive: number; essential: number }>();
  for (const tx of params.transactions) {
    if (tx.type !== 'expense') continue;
    const prev = dailySpendMap.get(tx.transactionDate) || { impulsive: 0, essential: 0 };
    if (excludedSet.has(tx.category)) {
      prev.essential += tx.amount;
    } else {
      prev.impulsive += tx.amount;
    }
    dailySpendMap.set(tx.transactionDate, prev);
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Build 90-day sequence for accurate best streak, plus 30-day grid
  const days90: DayStreakEntry[] = [];
  for (let offset = 89; offset >= 0; offset -= 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    const dateStr = toLocalDateStr(d);
    const sums = dailySpendMap.get(dateStr) || { impulsive: 0, essential: 0 };
    const status: DayStreakEntry['status'] =
      sums.impulsive === 0
        ? 'no_spend'
        : sums.impulsive <= dailyCap
          ? 'under_cap'
          : 'over_cap';

    days90.push({
      dateStr,
      dayNumber: d.getDate(),
      dayLabel: SHORT_DAY_LABELS[d.getDay()],
      impulsiveSpent: sums.impulsive,
      essentialSpent: sums.essential,
      status,
      pledged: pledgedSet.has(dateStr),
    });
  }

  const isQualifying = (entry: DayStreakEntry) =>
    entry.status === 'no_spend' || entry.status === 'under_cap';

  // Calculate best streak over the 90-day window
  let bestStreak = 0;
  let running = 0;
  for (const entry of days90) {
    if (isQualifying(entry)) {
      running += 1;
      if (running > bestStreak) bestStreak = running;
    } else {
      running = 0;
    }
  }

  // Calculate current active streak ending today
  let currentStreak = 0;
  for (let i = days90.length - 1; i >= 0; i -= 1) {
    if (isQualifying(days90[i])) {
      currentStreak += 1;
    } else {
      break;
    }
  }

  const days30 = days90.slice(-30);
  const todayEntry = days90[days90.length - 1];

  // Count qualifying days within the selected/current month up to today
  const selectedMonthPrefix = params.monthKey;
  const currentYear = Number(selectedMonthPrefix.slice(0, 4));
  const currentMonthNum = Number(selectedMonthPrefix.slice(5, 7));
  const totalDaysInSelectedMonth = new Date(currentYear, currentMonthNum, 0).getDate();
  const maxDayCheck =
    selectedMonthPrefix === todayStr.slice(0, 7)
      ? today.getDate()
      : selectedMonthPrefix > todayStr.slice(0, 7)
        ? 0
        : totalDaysInSelectedMonth;

  let monthQualifyingDays = 0;
  let spendDaysTotal = 0;
  let spendDaysCount = 0;
  for (let day = 1; day <= maxDayCheck; day += 1) {
    const dStr = `${selectedMonthPrefix}-${String(day).padStart(2, '0')}`;
    const sums = dailySpendMap.get(dStr) || { impulsive: 0, essential: 0 };
    if (sums.impulsive <= dailyCap) {
      monthQualifyingDays += 1;
    }
    if (sums.impulsive > 0) {
      spendDaysTotal += sums.impulsive;
      spendDaysCount += 1;
    }
  }

  const avgSpendOnActiveDay = spendDaysCount > 0 ? Math.round(spendDaysTotal / spendDaysCount) : 50_000;
  const estimatedMonthlySaved = monthQualifyingDays * Math.max(25_000, Math.min(avgSpendOnActiveDay, 250_000));

  const currentMonthKey = todayStr.slice(0, 7);
  const hasOverdueBill = params.reminders.some(
    (r) => r.isActive && r.lastPaidMonth !== currentMonthKey && r.dueDay < today.getDate(),
  );
  const hasActiveGoal = params.goals.length > 0;
  const completedGoal = params.goals.some((g) => g.targetAmount > 0 && g.savedAmount >= g.targetAmount);

  const badges: AchievementBadgeItem[] = [
    {
      id: 'first_day',
      title: 'Langkah Awal Hemat',
      description: 'Mencatat 1 hari bebas pengeluaran impulsif.',
      tier: 'perunggu',
      unlocked: bestStreak >= 1,
      progressLabel: `${Math.min(1, bestStreak)}/1 hari`,
    },
    {
      id: 'streak_3',
      title: 'Ritme 3 Hari',
      description: 'Bertahan 3 hari berturut-turut di jalur hemat.',
      tier: 'perunggu',
      unlocked: bestStreak >= 3,
      progressLabel: `${Math.min(3, bestStreak)}/3 hari`,
    },
    {
      id: 'streak_7',
      title: 'Pekan Tanpa Impulsif',
      description: 'Menjaga streak No-Spend / di bawah batas selama 7 hari penuh.',
      tier: 'perak',
      unlocked: bestStreak >= 7,
      progressLabel: `${Math.min(7, bestStreak)}/7 hari`,
    },
    {
      id: 'streak_14',
      title: 'Master Disiplin 14 Hari',
      description: 'Dua minggu konsisten mengendalikan pengeluaran harian keluarga.',
      tier: 'emas',
      unlocked: bestStreak >= 14,
      progressLabel: `${Math.min(14, bestStreak)}/14 hari`,
    },
    {
      id: 'month_15',
      title: 'Juara Bulan Ini',
      description: 'Mengumpulkan minimal 15 hari hemat dalam satu bulan.',
      tier: 'emas',
      unlocked: monthQualifyingDays >= 15,
      progressLabel: `${Math.min(15, monthQualifyingDays)}/15 hari`,
    },
    {
      id: 'pledge_today',
      title: 'Komitmen Hari Ini',
      description: 'Aktifkan ikrar harian agar seluruh anggota keluarga ikut menjaga ritme.',
      tier: 'perunggu',
      unlocked: pledgedSet.size >= 1,
      progressLabel: `${pledgedSet.size} ikrar tercatat`,
    },
    {
      id: 'goal_builder',
      title: 'Penabung Terarah',
      description: 'Memiliki target tabungan aktif dengan celengan impian keluarga.',
      tier: 'perak',
      unlocked: hasActiveGoal,
      progressLabel: completedGoal ? 'Target tercapai!' : `${params.goals.length} target aktif`,
    },
    {
      id: 'zero_overdue',
      title: 'Bebas Tagihan Terlewat',
      description: 'Seluruh tagihan rutin aktif terbayar tepat waktu bulan berjalan.',
      tier: 'emas',
      unlocked: params.reminders.length > 0 && !hasOverdueBill,
      progressLabel:
        params.reminders.length === 0
          ? 'Tambah tagihan dulu'
          : hasOverdueBill
            ? 'Ada tagihan terlewat'
            : 'Semua aman',
    },
  ];

  return {
    currentStreak,
    bestStreak,
    monthQualifyingDays,
    todayStatus: todayEntry,
    days30,
    estimatedMonthlySaved,
    badges,
  };
}
