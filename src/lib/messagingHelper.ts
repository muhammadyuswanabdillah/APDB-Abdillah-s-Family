import { auth } from './firebase';
import { formatMonthLabel, formatRupiah, formatShortDate } from './constants';
import {
  AppNotification,
  CategoryBudget,
  TransactionItem,
  TransactionType,
} from '../types/finance';

export interface MessagingPreferences {
  defaultWaPhone: string;
  telegramChatId: string;
  waUseSelfChat: boolean;
  waAutoDailyExpense: boolean;
  waAutoBillReminders: boolean;
  waDailyReportHour: number; // 0..23, default 20 (20:00), -1 = kapan saja saat app dibuka
}

export interface MessagingServerStatus {
  telegramConfigured: boolean;
  whatsappConfigured: boolean;
}

export type WaWebConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'qr_ready'
  | 'connected'
  | 'error';

export interface WaWebSessionState {
  status: WaWebConnectionStatus;
  qrDataUrl: string | null;
  phone: string | null;
  pushName: string | null;
  lastError: string | null;
  updatedAt: number;
  hasSavedSession?: boolean;
}

export interface WaAutoDispatchLog {
  lastDailyExpenseDate: string;
  lastDailyExpenseSentAt: number | null;
  lastBillReminderDate: string;
  lastBillReminderSignature: string;
  lastBillReminderSentAt: number | null;
}

export interface TelegramCashDraft {
  updateId: number;
  senderName: string;
  chatId: string;
  rawText: string;
  type: TransactionType;
  category: string;
  amount: number;
  transactionDate: string;
  description: string;
  memberName: string;
}

function getStorageKey(uid: string): string {
  return `kas_keluarga_messaging_${uid || 'default'}`;
}

function getDispatchLogKey(uid: string): string {
  return `kas_keluarga_wa_dispatch_v1_${uid || 'default'}`;
}

export function getSavedMessagingPrefs(uid: string): MessagingPreferences {
  try {
    const raw = window.localStorage.getItem(getStorageKey(uid));
    if (!raw) {
      return {
        defaultWaPhone: '',
        telegramChatId: '',
        waUseSelfChat: true,
        waAutoDailyExpense: false,
        waAutoBillReminders: false,
        waDailyReportHour: 20,
      };
    }
    const parsed = JSON.parse(raw) as Partial<MessagingPreferences>;
    const rawHour = Number(parsed.waDailyReportHour);
    const validHour =
      Number.isFinite(rawHour) && rawHour >= -1 && rawHour <= 23 ? Math.round(rawHour) : 20;
    return {
      defaultWaPhone: typeof parsed.defaultWaPhone === 'string' ? parsed.defaultWaPhone : '',
      telegramChatId: typeof parsed.telegramChatId === 'string' ? parsed.telegramChatId : '',
      waUseSelfChat: parsed.waUseSelfChat !== undefined ? Boolean(parsed.waUseSelfChat) : true,
      waAutoDailyExpense: Boolean(parsed.waAutoDailyExpense),
      waAutoBillReminders: Boolean(parsed.waAutoBillReminders),
      waDailyReportHour: validHour,
    };
  } catch {
    return {
      defaultWaPhone: '',
      telegramChatId: '',
      waUseSelfChat: true,
      waAutoDailyExpense: false,
      waAutoBillReminders: false,
      waDailyReportHour: 20,
    };
  }
}

export function saveMessagingPrefs(uid: string, prefs: MessagingPreferences): void {
  try {
    window.localStorage.setItem(
      getStorageKey(uid),
      JSON.stringify({
        defaultWaPhone: prefs.defaultWaPhone.trim().slice(0, 20),
        telegramChatId: prefs.telegramChatId.trim().slice(0, 32),
        waUseSelfChat: Boolean(prefs.waUseSelfChat),
        waAutoDailyExpense: Boolean(prefs.waAutoDailyExpense),
        waAutoBillReminders: Boolean(prefs.waAutoBillReminders),
        waDailyReportHour: Number.isFinite(prefs.waDailyReportHour) ? prefs.waDailyReportHour : 20,
      }),
    );
  } catch {
    // ignore storage quota errors
  }
}

export function getWaAutoDispatchLog(uid: string): WaAutoDispatchLog {
  try {
    const raw = window.localStorage.getItem(getDispatchLogKey(uid));
    if (!raw) {
      return {
        lastDailyExpenseDate: '',
        lastDailyExpenseSentAt: null,
        lastBillReminderDate: '',
        lastBillReminderSignature: '',
        lastBillReminderSentAt: null,
      };
    }
    const parsed = JSON.parse(raw) as Partial<WaAutoDispatchLog>;
    return {
      lastDailyExpenseDate:
        typeof parsed.lastDailyExpenseDate === 'string' ? parsed.lastDailyExpenseDate : '',
      lastDailyExpenseSentAt:
        typeof parsed.lastDailyExpenseSentAt === 'number' ? parsed.lastDailyExpenseSentAt : null,
      lastBillReminderDate:
        typeof parsed.lastBillReminderDate === 'string' ? parsed.lastBillReminderDate : '',
      lastBillReminderSignature:
        typeof parsed.lastBillReminderSignature === 'string'
          ? parsed.lastBillReminderSignature
          : '',
      lastBillReminderSentAt:
        typeof parsed.lastBillReminderSentAt === 'number' ? parsed.lastBillReminderSentAt : null,
    };
  } catch {
    return {
      lastDailyExpenseDate: '',
      lastDailyExpenseSentAt: null,
      lastBillReminderDate: '',
      lastBillReminderSignature: '',
      lastBillReminderSentAt: null,
    };
  }
}

export function saveWaAutoDispatchLog(uid: string, log: WaAutoDispatchLog): void {
  try {
    window.localStorage.setItem(getDispatchLogKey(uid), JSON.stringify(log));
  } catch {
    // ignore storage quota errors
  }
}

export function normalizeWaPhone(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('08')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8') && digits.length >= 9) return `62${digits}`;
  return digits.slice(0, 16);
}

export function buildWaShareHref(text: string, phone?: string): string {
  const encoded = encodeURIComponent(text);
  const cleanPhone = phone ? normalizeWaPhone(phone) : '';
  return cleanPhone.length >= 8
    ? `https://wa.me/${cleanPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function buildNotificationsWaText(
  notifications: AppNotification[],
  familyName: string,
): string {
  if (notifications.length === 0) {
    return `*Pengingat ${familyName}*\nSemua tagihan dan anggaran terpantau aman bulan ini.`;
  }
  const lines = notifications.slice(0, 12).map((item, idx) => {
    const amtText = typeof item.amount === 'number' ? ` (${formatRupiah(item.amount)})` : '';
    return `${idx + 1}. *${item.title}*${amtText}\n   ${item.message}`;
  });
  return [
    `*Pengingat Keuangan ${familyName}*`,
    '',
    ...lines,
    '',
    '_Dikirim dari Buku Kas Keluarga_',
  ].join('\n');
}

export function buildDailyExpenseWaText(params: {
  familyName: string;
  dateStr: string;
  transactions: TransactionItem[];
  budgets?: CategoryBudget[];
}): string {
  const monthKey = params.dateStr.slice(0, 7);
  const todayTxs = params.transactions.filter((t) => t.transactionDate === params.dateStr);
  const todayExpenses = todayTxs.filter((t) => t.type === 'expense');
  const todayIncomes = todayTxs.filter((t) => t.type === 'income');

  const todayExpenseTotal = todayExpenses.reduce((s, t) => s + t.amount, 0);
  const todayIncomeTotal = todayIncomes.reduce((s, t) => s + t.amount, 0);

  const monthExpenses = params.transactions.filter(
    (t) => t.type === 'expense' && t.transactionDate.startsWith(monthKey),
  );
  const monthExpenseTotal = monthExpenses.reduce((s, t) => s + t.amount, 0);
  const totalBudgetLimit = (params.budgets || []).reduce((s, b) => s + b.monthlyLimit, 0);

  const byCat = new Map<string, number>();
  for (const tx of todayExpenses) {
    byCat.set(tx.category, (byCat.get(tx.category) || 0) + tx.amount);
  }
  const topCats = Array.from(byCat.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const detailLines =
    todayExpenses.length > 0
      ? topCats.map(([cat, amt], i) => `${i + 1}. ${cat}: *${formatRupiah(amt)}*`)
      : ['• Tidak ada pengeluaran hari ini (No-Spend Day!)'];

  const itemPreviewLines = todayExpenses
    .slice(0, 6)
    .map(
      (tx) =>
        `  - ${tx.description || tx.category} (${tx.memberName}): ${formatRupiah(tx.amount)}`,
    );

  const lines: string[] = [
    `*Laporan Pengeluaran Harian — ${params.familyName}*`,
    `Tanggal: ${formatShortDate(params.dateStr)}`,
    '',
    `• Pengeluaran Hari Ini: *${formatRupiah(todayExpenseTotal)}* (${todayExpenses.length} transaksi)`,
  ];

  if (todayIncomeTotal > 0) {
    lines.push(`• Pemasukan Hari Ini: ${formatRupiah(todayIncomeTotal)}`);
  }

  lines.push('', '*Ringkasan per Kategori Hari Ini:*', ...detailLines);

  if (itemPreviewLines.length > 0) {
    lines.push('', '*Catatan Transaksi:*', ...itemPreviewLines);
    if (todayExpenses.length > 6) {
      lines.push(`  _...dan ${todayExpenses.length - 6} transaksi lainnya_`);
    }
  }

  lines.push('', `*Akumulasi ${formatMonthLabel(monthKey)}:* ${formatRupiah(monthExpenseTotal)}`);
  if (totalBudgetLimit > 0) {
    const remainingBudget = totalBudgetLimit - monthExpenseTotal;
    lines.push(
      remainingBudget >= 0
        ? `Sisa Anggaran Bulan Ini: *${formatRupiah(remainingBudget)}*`
        : `Melebihi Total Anggaran: *${formatRupiah(Math.abs(remainingBudget))}*`,
    );
  }

  lines.push('', '_Dikirim otomatis dari Buku Kas Keluarga_');
  return lines.join('\n');
}

export function buildAutoBillRemindersWaText(params: {
  familyName: string;
  dateStr: string;
  notifications: AppNotification[];
}): { text: string; signature: string; actionableCount: number } {
  const actionable = params.notifications.filter(
    (n) =>
      n.kind === 'reminder_overdue' ||
      n.kind === 'reminder_due' ||
      n.kind === 'document_expired' ||
      n.kind === 'document_expiring',
  );

  const signature = actionable
    .map((n) => `${n.id}:${n.amount ?? 0}`)
    .sort()
    .join('|');

  if (actionable.length === 0) {
    return {
      text: `*Pengingat Tagihan ${params.familyName}*\nPer ${formatShortDate(params.dateStr)}, tidak ada tagihan jatuh tempo atau dokumen mendesak.`,
      signature: '',
      actionableCount: 0,
    };
  }

  const lines = actionable.slice(0, 12).map((item, idx) => {
    const urgencyTag = item.severity === 'urgent' ? '[SEGERA]' : '[Pengingat]';
    const amtText = typeof item.amount === 'number' ? ` — *${formatRupiah(item.amount)}*` : '';
    return `${idx + 1}. ${urgencyTag} *${item.title}*${amtText}\n   ${item.message}`;
  });

  const text = [
    `*Pengingat Tagihan & Dokumen — ${params.familyName}*`,
    `Update ${formatShortDate(params.dateStr)} (${actionable.length} item perlu perhatian):`,
    '',
    ...lines,
    '',
    '_Pengingat otomatis dari Buku Kas Keluarga_',
  ].join('\n');

  return { text, signature, actionableCount: actionable.length };
}

export function buildMonthlyRecapWaText(params: {
  familyName: string;
  monthLabel: string;
  incomeTotal: number;
  expenseTotal: number;
  totalBalance: number;
  topCategories: Array<{ category: string; amount: number }>;
}): string {
  const net = params.incomeTotal - params.expenseTotal;
  const catLines =
    params.topCategories.length > 0
      ? params.topCategories
          .slice(0, 5)
          .map((c, idx) => `${idx + 1}. ${c.category}: ${formatRupiah(c.amount)}`)
      : ['- Belum ada catatan pengeluaran bulan ini'];

  return [
    `*Rekap Keuangan ${params.familyName} — ${params.monthLabel}*`,
    `• Pemasukan: ${formatRupiah(params.incomeTotal)}`,
    `• Pengeluaran: ${formatRupiah(params.expenseTotal)}`,
    `• Arus Kas Bersih: ${formatRupiah(net)}`,
    `• Total Saldo Saat Ini: ${formatRupiah(params.totalBalance)}`,
    '',
    '*Pos Pengeluaran Teratas:*',
    ...catLines,
  ].join('\n');
}

export function buildSplitBillWaText(params: {
  title: string;
  payer: string;
  totalAmount: number;
  shares: Array<{ name: string; amount: number }>;
}): string {
  const lines = params.shares.map(
    (s, i) => `${i + 1}. ${s.name}: *${formatRupiah(s.amount)}*`,
  );
  return [
    `*Patungan / Split Bill: ${params.title}*`,
    `Total Tagihan: *${formatRupiah(params.totalAmount)}*`,
    `Dibayarkan dulu oleh: *${params.payer}*`,
    '',
    '*Rincian per Orang:*',
    ...lines,
    '',
    '_Mohon transfer bagian masing-masing ya, terima kasih!_',
  ].join('\n');
}

async function getBearerHeaders(): Promise<Record<string, string>> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('Sesi login tidak valid. Silakan muat ulang halaman.');
  }
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${idToken}`,
  };
}

export async function fetchMessagingStatus(): Promise<MessagingServerStatus> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) return { telegramConfigured: false, whatsappConfigured: false };
  const res = await fetch('/api/messaging/status', {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) return { telegramConfigured: false, whatsappConfigured: false };
  const data = (await res.json()) as {
    telegramReady?: boolean;
    whatsappReady?: boolean;
    telegramConfigured?: boolean;
    whatsappConfigured?: boolean;
  };
  return {
    telegramConfigured: Boolean(data.telegramReady ?? data.telegramConfigured),
    whatsappConfigured: Boolean(data.whatsappReady ?? data.whatsappConfigured),
  };
}

export async function sendTelegramMessage(chatId: string, text: string): Promise<void> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/messaging/telegram-send', {
    method: 'POST',
    headers,
    body: JSON.stringify({ chatId: chatId.trim(), text: text.slice(0, 2000) }),
  });
  const json = (await res.json()) as { error?: string };
  if (!res.ok) {
    throw new Error(json.error || 'Gagal mengirim pesan ke Telegram.');
  }
}

export async function syncTelegramCashDrafts(
  chatId?: string,
): Promise<{ drafts: TelegramCashDraft[]; totalUpdates: number }> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/messaging/telegram-sync', {
    method: 'POST',
    headers,
    body: JSON.stringify({ chatId: chatId?.trim() || '' }),
  });
  const json = (await res.json()) as {
    drafts?: TelegramCashDraft[];
    totalUpdates?: number;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(json.error || 'Gagal menarik pesan dari Bot Telegram.');
  }
  const drafts = Array.isArray(json.drafts) ? json.drafts : [];
  return {
    drafts,
    totalUpdates: Number(json.totalUpdates) || drafts.length,
  };
}

export async function sendWhatsAppCloudMessage(
  toPhone: string,
  text: string,
): Promise<void> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/messaging/whatsapp-send', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      phone: normalizeWaPhone(toPhone),
      text: text.slice(0, 2000),
    }),
  });
  const json = (await res.json()) as { error?: string };
  if (!res.ok) {
    throw new Error(json.error || 'Gagal mengirim pesan via WhatsApp Cloud API.');
  }
}

export async function fetchWaWebStatus(): Promise<WaWebSessionState> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    return {
      status: 'disconnected',
      qrDataUrl: null,
      phone: null,
      pushName: null,
      lastError: null,
      updatedAt: Date.now(),
    };
  }
  const res = await fetch('/api/whatsapp-web/status', {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Gagal memeriksa status WhatsApp Web.');
  }
  return (await res.json()) as WaWebSessionState;
}

export async function connectWaWebSession(): Promise<WaWebSessionState> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/whatsapp-web/connect', {
    method: 'POST',
    headers,
  });
  const json = (await res.json()) as WaWebSessionState & { error?: string };
  if (!res.ok) {
    throw new Error(json.error || 'Gagal memulai login WhatsApp Web.');
  }
  return json;
}

export async function disconnectWaWebSession(): Promise<WaWebSessionState> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/whatsapp-web/disconnect', {
    method: 'POST',
    headers,
  });
  const json = (await res.json()) as WaWebSessionState & { error?: string };
  if (!res.ok) {
    throw new Error(json.error || 'Gagal memutus sesi WhatsApp Web.');
  }
  return json;
}

export async function sendWaWebMessage(params: {
  phone?: string;
  useSelf?: boolean;
  text: string;
}): Promise<{ to: string; messageId: string | null }> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/whatsapp-web/send', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      phone: params.phone ? normalizeWaPhone(params.phone) : '',
      useSelf: Boolean(params.useSelf),
      text: params.text.slice(0, 4000),
    }),
  });
  const json = (await res.json()) as {
    ok?: boolean;
    to?: string;
    messageId?: string | null;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(json.error || 'Gagal mengirim pesan melalui WhatsApp Web.');
  }
  return {
    to: json.to || '',
    messageId: json.messageId ?? null,
  };
}

export interface WaIncomingQueueItem {
  id: string;
  senderPhone: string;
  senderName: string;
  fromSelf: boolean;
  rawText: string;
  dateHint: string;
  receivedAt: number;
  hasImage: boolean;
}

export interface WaParsedTxDraft {
  id: string;
  senderPhone: string;
  senderName: string;
  rawText: string;
  type: 'income' | 'expense';
  category: string;
  amount: number;
  transactionDate: string;
  description: string;
  fundingSourceHint: string;
  hasImage: boolean;
}

export async function fetchWaWebIncoming(): Promise<{
  connected: boolean;
  items: WaIncomingQueueItem[];
}> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) return { connected: false, items: [] };
  const res = await fetch('/api/whatsapp-web/incoming', {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Gagal memuat pesan masuk WhatsApp Web.');
  }
  return (await res.json()) as { connected: boolean; items: WaIncomingQueueItem[] };
}

export async function parseWaWebIncoming(params: {
  todayDate: string;
  manualText?: string;
  sendConfirmReply?: boolean;
  expenseCategories?: string[];
  incomeCategories?: string[];
}): Promise<{ drafts: WaParsedTxDraft[]; mode: 'ai' | 'fallback' | 'empty' }> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/whatsapp-web/parse-incoming', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const json = (await res.json()) as {
    drafts?: WaParsedTxDraft[];
    mode?: 'ai' | 'fallback' | 'empty';
    error?: string;
  };
  if (!res.ok) {
    throw new Error(json.error || 'Gagal membaca transaksi dari pesan WhatsApp Web.');
  }
  return {
    drafts: Array.isArray(json.drafts) ? json.drafts : [],
    mode: json.mode || 'fallback',
  };
}

export async function ackWaWebIncoming(params: {
  ids?: string[];
  clearAll?: boolean;
}): Promise<{ ok: boolean; remaining: number }> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/whatsapp-web/incoming/ack', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error('Gagal membersihkan antrean pesan WhatsApp Web.');
  }
  return (await res.json()) as { ok: boolean; remaining: number };
}

