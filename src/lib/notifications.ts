import {
  AppNotification,
  BillReminder,
  CategoryBudget,
  FundingSource,
  TransactionItem,
  TransferRecord,
} from '../types/finance';
import { formatRupiah, getCurrentMonthKey } from './constants';
import { computeFundingSourceStats } from './transfersStorage';
import {
  DocumentCategoryId,
  getCategoryLabel,
  getDocumentExpiryStatus,
} from './googleDriveService';

export type ReminderScheduleState =
  | 'paused'
  | 'paid'
  | 'overdue'
  | 'due_today'
  | 'upcoming'
  | 'scheduled';

export interface EvaluatedReminder {
  reminder: BillReminder;
  state: ReminderScheduleState;
  effectiveDueDay: number;
  daysUntilDue: number;
  statusLabel: string;
}

export function getEffectiveDueDay(year: number, monthIndex0: number, dueDay: number): number {
  const daysInMonth = new Date(year, monthIndex0 + 1, 0).getDate();
  return Math.min(Math.max(dueDay, 1), daysInMonth);
}

export function evaluateReminderForToday(
  reminder: BillReminder,
  now: Date = new Date(),
): EvaluatedReminder {
  const year = now.getFullYear();
  const monthIndex0 = now.getMonth();
  const todayDay = now.getDate();
  const currentMonthKey = `${year}-${String(monthIndex0 + 1).padStart(2, '0')}`;
  const effectiveDueDay = getEffectiveDueDay(year, monthIndex0, reminder.dueDay);
  const daysUntilDue = effectiveDueDay - todayDay;

  if (!reminder.isActive) {
    return {
      reminder,
      state: 'paused',
      effectiveDueDay,
      daysUntilDue,
      statusLabel: 'Dijeda',
    };
  }

  if (reminder.lastPaidMonth === currentMonthKey) {
    return {
      reminder,
      state: 'paid',
      effectiveDueDay,
      daysUntilDue,
      statusLabel: 'Lunas bulan ini',
    };
  }

  if (daysUntilDue < 0) {
    return {
      reminder,
      state: 'overdue',
      effectiveDueDay,
      daysUntilDue,
      statusLabel: `Terlewat ${Math.abs(daysUntilDue)} hari`,
    };
  }

  if (daysUntilDue === 0) {
    return {
      reminder,
      state: 'due_today',
      effectiveDueDay,
      daysUntilDue,
      statusLabel: 'Jatuh tempo hari ini',
    };
  }

  if (daysUntilDue <= reminder.remindDaysBefore) {
    return {
      reminder,
      state: 'upcoming',
      effectiveDueDay,
      daysUntilDue,
      statusLabel: `${daysUntilDue} hari lagi`,
    };
  }

  return {
    reminder,
    state: 'scheduled',
    effectiveDueDay,
    daysUntilDue,
    statusLabel: `Setiap tanggal ${effectiveDueDay}`,
  };
}

export interface CachedDocumentExpiryAlert {
  id: string;
  name: string;
  category: DocumentCategoryId;
  ownerMember: string;
  expiryDate: string; // YYYY-MM-DD
  isEmergencyPriority: boolean;
}

export function buildLiveNotifications(params: {
  reminders: BillReminder[];
  budgets: CategoryBudget[];
  transactions: TransactionItem[];
  fundingSources: FundingSource[];
  transfers?: TransferRecord[];
  lowBalanceThresholds?: Record<string, number>;
  expiringDocuments?: CachedDocumentExpiryAlert[];
  now?: Date;
}): AppNotification[] {
  const now = params.now ?? new Date();
  const currentMonth = getCurrentMonthKey();
  const notifications: AppNotification[] = [];

  // 1. Bill reminders (overdue, due today, upcoming)
  for (const rem of params.reminders) {
    const evaluated = evaluateReminderForToday(rem, now);
    if (evaluated.state === 'overdue') {
      notifications.push({
        id: `rem-${rem.id}-${currentMonth}-overdue`,
        severity: 'urgent',
        kind: 'reminder_overdue',
        title: `Tagihan Terlewat: ${rem.title}`,
        message: `Jatuh tempo tanggal ${evaluated.effectiveDueDay} (${evaluated.statusLabel}) · ${rem.category}`,
        amount: rem.amount,
        category: rem.category,
        reminderId: rem.id,
      });
    } else if (evaluated.state === 'due_today') {
      notifications.push({
        id: `rem-${rem.id}-${currentMonth}-today`,
        severity: 'urgent',
        kind: 'reminder_due',
        title: `Jatuh Tempo Hari Ini: ${rem.title}`,
        message: `Pos ${rem.category} · Sumber ${rem.fundingSourceName}`,
        amount: rem.amount,
        category: rem.category,
        reminderId: rem.id,
      });
    } else if (evaluated.state === 'upcoming') {
      notifications.push({
        id: `rem-${rem.id}-${currentMonth}-upcoming`,
        severity: 'warning',
        kind: 'reminder_due',
        title: `Pengingat Tagihan: ${rem.title}`,
        message: `Jatuh tempo ${evaluated.statusLabel} (tgl ${evaluated.effectiveDueDay}) · ${rem.category}`,
        amount: rem.amount,
        category: rem.category,
        reminderId: rem.id,
      });
    }
  }

  // 2. Current month budget alerts (>= 85% or > 100%)
  const currentExpenses = params.transactions.filter(
    (t) => t.type === 'expense' && t.transactionDate.startsWith(currentMonth),
  );
  for (const b of params.budgets) {
    if (b.monthlyLimit <= 0) continue;
    const spent = currentExpenses
      .filter((t) => t.category === b.category)
      .reduce((sum, t) => sum + t.amount, 0);
    const ratio = (spent / b.monthlyLimit) * 100;
    if (spent > b.monthlyLimit) {
      notifications.push({
        id: `budget-${b.id}-${currentMonth}-over`,
        severity: 'urgent',
        kind: 'budget_over',
        title: `Anggaran Terlampaui: ${b.category}`,
        message: `Terpakai ${formatRupiah(spent)} dari batas ${formatRupiah(b.monthlyLimit)} (${ratio.toFixed(0)}%)`,
        amount: spent - b.monthlyLimit,
        category: b.category,
      });
    } else if (ratio >= 85) {
      notifications.push({
        id: `budget-${b.id}-${currentMonth}-warn`,
        severity: 'warning',
        kind: 'budget_warn',
        title: `Anggaran Mendekati Batas: ${b.category}`,
        message: `Sudah terpakai ${ratio.toFixed(0)}% (${formatRupiah(spent)} / ${formatRupiah(b.monthlyLimit)})`,
        amount: b.monthlyLimit - spent,
        category: b.category,
      });
    }
  }

  // 3. Negative & low funding source balances
  for (const src of params.fundingSources) {
    const balance = params.transfers
      ? computeFundingSourceStats(src, params.transactions, params.transfers).currentBalance
      : (() => {
          const inSum = params.transactions
            .filter((t) => t.fundingSourceId === src.id && t.type === 'income')
            .reduce((s, t) => s + t.amount, 0);
          const outSum = params.transactions
            .filter((t) => t.fundingSourceId === src.id && t.type === 'expense')
            .reduce((s, t) => s + t.amount, 0);
          return src.initialBalance + inSum - outSum;
        })();

    if (balance < 0) {
      notifications.push({
        id: `src-${src.id}-negative`,
        severity: 'warning',
        kind: 'negative_balance',
        title: `Saldo Minus: ${src.name}`,
        message: `Saldo saat ini ${formatRupiah(balance)}. Periksa catatan pemasukan atau penyesuaian saldo.`,
        amount: balance,
      });
    } else {
      const threshold = params.lowBalanceThresholds?.[src.id] ?? 0;
      if (threshold > 0 && balance <= threshold) {
        notifications.push({
          id: `src-${src.id}-low-${threshold}`,
          severity: 'warning',
          kind: 'low_balance',
          title: `Saldo Menipis: ${src.name}`,
          message: `Saldo ${formatRupiah(balance)} menyentuh batas minimum ${formatRupiah(threshold)}.`,
          amount: balance,
        });
      }
    }
  }

  // 4. Documents expiring in < 30 days (or already expired)
  if (params.expiringDocuments && params.expiringDocuments.length > 0) {
    for (const docItem of params.expiringDocuments) {
      const exp = getDocumentExpiryStatus(docItem.expiryDate, now);
      if (!exp || exp.daysRemaining >= 30) continue;

      const isUrgent = exp.tier === 'expired' || exp.tier === 'critical';
      const ownerPart = docItem.ownerMember?.trim() || 'Keluarga';
      const categoryPart = getCategoryLabel(docItem.category);
      notifications.push({
        id: `doc-${docItem.id}-${docItem.expiryDate}-${exp.tier}`,
        severity: isUrgent ? 'urgent' : 'warning',
        kind: exp.tier === 'expired' ? 'document_expired' : 'document_expiring',
        title:
          exp.tier === 'expired'
            ? `Dokumen Kedaluwarsa: ${docItem.name}`
            : `Masa Berlaku Dokumen (${exp.daysRemaining} hr): ${docItem.name}`,
        message: `${exp.badgeLabel} (${exp.formattedDate}) · ${ownerPart} · ${categoryPart}`,
        category: categoryPart,
        documentId: docItem.id,
      });
    }
  }

  const order: Record<AppNotification['severity'], number> = {
    urgent: 0,
    warning: 1,
    info: 2,
  };
  return notifications.sort((a, b) => order[a.severity] - order[b.severity]);
}

const DISMISSED_KEY = 'kas_keluarga_dismissed_alerts_v1';
const BROWSER_NOTIF_ENABLED_KEY = 'kas_keluarga_browser_notif_v1';

export function getDismissedNotificationIds(): string[] {
  try {
    const raw = window.localStorage.getItem(DISMISSED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveDismissedNotificationIds(ids: string[]): void {
  try {
    window.localStorage.setItem(DISMISSED_KEY, JSON.stringify(ids.slice(-100)));
  } catch {
    // ignore storage errors
  }
}

export function isBrowserNotificationEnabled(): boolean {
  try {
    return window.localStorage.getItem(BROWSER_NOTIF_ENABLED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setBrowserNotificationEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(BROWSER_NOTIF_ENABLED_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  return window.Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  try {
    return await window.Notification.requestPermission();
  } catch {
    return window.Notification.permission;
  }
}

export function sendBrowserNotification(
  title: string,
  body: string,
  options?: { tag?: string },
): void {
  if (!isBrowserNotificationSupported()) return;
  if (window.Notification.permission !== 'granted') return;
  try {
    new window.Notification(title, {
      body,
      tag: options?.tag,
    });
  } catch {
    // ignore environments where direct Notification constructor is restricted
  }
}

const DOC_EXPIRY_CACHE_PREFIX = 'kas_keluarga_doc_expiry_alerts_v1_';
const DOC_BROWSER_NOTIFIED_KEY = 'kas_keluarga_doc_browser_notified_v1';

export function loadCachedDocumentExpiryAlerts(uid: string): CachedDocumentExpiryAlert[] {
  if (!uid) return [];
  try {
    const raw = window.localStorage.getItem(`${DOC_EXPIRY_CACHE_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CachedDocumentExpiryAlert =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.expiryDate === 'string',
    );
  } catch {
    return [];
  }
}

export function saveCachedDocumentExpiryAlerts(
  uid: string,
  docs: CachedDocumentExpiryAlert[],
): void {
  if (!uid) return;
  try {
    const withExpiry = docs
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.expiryDate))
      .slice(0, 120);
    window.localStorage.setItem(`${DOC_EXPIRY_CACHE_PREFIX}${uid}`, JSON.stringify(withExpiry));
  } catch {
    // ignore storage errors
  }
}

function getLocalTodayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function loadNotifiedDocStamps(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(DOC_BROWSER_NOTIFIED_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveNotifiedDocStamps(stamps: Record<string, string>): void {
  try {
    const entries = Object.entries(stamps).slice(-120);
    window.localStorage.setItem(DOC_BROWSER_NOTIFIED_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // ignore storage errors
  }
}

export function getExpiringDocumentsUnder30Days(
  docs: CachedDocumentExpiryAlert[],
  now: Date = new Date(),
): Array<{
  doc: CachedDocumentExpiryAlert;
  status: NonNullable<ReturnType<typeof getDocumentExpiryStatus>>;
}> {
  return docs
    .map((doc) => ({
      doc,
      status: getDocumentExpiryStatus(doc.expiryDate, now),
    }))
    .filter(
      (
        entry,
      ): entry is {
        doc: CachedDocumentExpiryAlert;
        status: NonNullable<ReturnType<typeof getDocumentExpiryStatus>>;
      } => Boolean(entry.status && entry.status.daysRemaining < 30),
    )
    .sort((a, b) => {
      if (a.doc.isEmergencyPriority !== b.doc.isEmergencyPriority) {
        return a.doc.isEmergencyPriority ? -1 : 1;
      }
      return a.status.daysRemaining - b.status.daysRemaining;
    });
}

export function notifyExpiringDocumentsViaBrowser(
  uid: string,
  docs: CachedDocumentExpiryAlert[],
  options?: { force?: boolean; now?: Date },
): { sentCount: number; candidatesCount: number } {
  const now = options?.now ?? new Date();
  const candidates = getExpiringDocumentsUnder30Days(docs, now);
  if (candidates.length === 0) {
    return { sentCount: 0, candidatesCount: 0 };
  }
  if (
    !isBrowserNotificationSupported() ||
    window.Notification.permission !== 'granted' ||
    (!options?.force && !isBrowserNotificationEnabled())
  ) {
    return { sentCount: 0, candidatesCount: candidates.length };
  }

  const todayIso = getLocalTodayIso(now);
  const stamps = loadNotifiedDocStamps();
  const pending = options?.force
    ? candidates
    : candidates.filter(({ doc }) => {
        const key = `${uid || 'default'}::${doc.id}::${doc.expiryDate}`;
        return stamps[key] !== todayIso;
      });

  if (pending.length === 0) {
    return { sentCount: 0, candidatesCount: candidates.length };
  }

  if (pending.length <= 2) {
    for (const { doc, status } of pending) {
      const ownerPart = doc.ownerMember?.trim() || 'Keluarga';
      const title =
        status.tier === 'expired'
          ? `Dokumen Kedaluwarsa: ${doc.name}`
          : status.daysRemaining === 0
            ? `Habis Hari Ini: ${doc.name}`
            : `Masa Berlaku < 30 Hari: ${doc.name}`;
      const body = `${status.badgeLabel} (${status.formattedDate}) · Milik ${ownerPart}. Segera periksa atau perpanjang di Arsip Dokumen.`;
      sendBrowserNotification(title, body, {
        tag: `kas-keluarga-doc-${doc.id}`,
      });
    }
  } else {
    const topNames = pending
      .slice(0, 3)
      .map((p) => `${p.doc.name} (${p.status.daysRemaining < 0 ? 'kedaluwarsa' : `${p.status.daysRemaining} hr`})`)
      .join(', ');
    sendBrowserNotification(
      `${pending.length} Dokumen Penting Perlu Perhatian`,
      `Masa berlaku < 30 hari / kedaluwarsa: ${topNames}${pending.length > 3 ? `, +${pending.length - 3} lainnya` : ''}.`,
      { tag: `kas-keluarga-doc-summary-${todayIso}` },
    );
  }

  for (const { doc } of pending) {
    const key = `${uid || 'default'}::${doc.id}::${doc.expiryDate}`;
    stamps[key] = todayIso;
  }
  saveNotifiedDocStamps(stamps);

  return { sentCount: pending.length, candidatesCount: candidates.length };
}
