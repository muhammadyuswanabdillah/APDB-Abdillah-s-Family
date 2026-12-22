import { FamilyChatMessage } from '../types/finance';

export type BoardNoteTone = 'amber' | 'teal' | 'rose' | 'sky' | 'violet' | 'slate';

export type BoardNoteCategory = 'Umum' | 'Penting' | 'Belanja' | 'Tagihan' | 'Ide';

export const BOARD_NOTE_CATEGORIES: BoardNoteCategory[] = [
  'Penting',
  'Belanja',
  'Tagihan',
  'Ide',
  'Umum',
];

export const BOARD_NOTE_TONES: Array<{
  id: BoardNoteTone;
  label: string;
  swatchClass: string;
  cardClass: string;
  avatarClass: string;
  accentTextClass: string;
}> = [
  {
    id: 'amber',
    label: 'Kuning',
    swatchClass: 'bg-amber-300 dark:bg-amber-500/80 border-amber-400/70',
    cardClass:
      'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200/80 dark:border-amber-800/60',
    avatarClass:
      'bg-amber-200/90 dark:bg-amber-900/70 text-amber-900 dark:text-amber-100',
    accentTextClass: 'text-amber-800 dark:text-amber-300',
  },
  {
    id: 'teal',
    label: 'Toska',
    swatchClass: 'bg-teal-300 dark:bg-teal-500/80 border-teal-400/70',
    cardClass:
      'bg-teal-50/85 dark:bg-teal-950/30 border-teal-200/80 dark:border-teal-800/60',
    avatarClass:
      'bg-teal-200/85 dark:bg-teal-900/70 text-teal-900 dark:text-teal-100',
    accentTextClass: 'text-teal-800 dark:text-teal-300',
  },
  {
    id: 'rose',
    label: 'Mawar',
    swatchClass: 'bg-rose-300 dark:bg-rose-500/80 border-rose-400/70',
    cardClass:
      'bg-rose-50/85 dark:bg-rose-950/30 border-rose-200/80 dark:border-rose-800/60',
    avatarClass:
      'bg-rose-200/85 dark:bg-rose-900/70 text-rose-900 dark:text-rose-100',
    accentTextClass: 'text-rose-800 dark:text-rose-300',
  },
  {
    id: 'sky',
    label: 'Biru',
    swatchClass: 'bg-sky-300 dark:bg-sky-500/80 border-sky-400/70',
    cardClass:
      'bg-sky-50/85 dark:bg-sky-950/30 border-sky-200/80 dark:border-sky-800/60',
    avatarClass:
      'bg-sky-200/85 dark:bg-sky-900/70 text-sky-900 dark:text-sky-100',
    accentTextClass: 'text-sky-800 dark:text-sky-300',
  },
  {
    id: 'violet',
    label: 'Ungu',
    swatchClass: 'bg-violet-300 dark:bg-violet-500/80 border-violet-400/70',
    cardClass:
      'bg-violet-50/85 dark:bg-violet-950/30 border-violet-200/80 dark:border-violet-800/60',
    avatarClass:
      'bg-violet-200/85 dark:bg-violet-900/70 text-violet-900 dark:text-violet-100',
    accentTextClass: 'text-violet-800 dark:text-violet-300',
  },
  {
    id: 'slate',
    label: 'Netral',
    swatchClass: 'bg-slate-300 dark:bg-slate-500/80 border-slate-400/70',
    cardClass:
      'bg-surface-hover/85 dark:bg-slate-900/60 border-line',
    avatarClass:
      'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-100',
    accentTextClass: 'text-ink-muted',
  },
];

export const BOARD_NOTE_MAX_TITLE = 80;
export const BOARD_NOTE_MAX_TOTAL = 800;

export interface ParsedBoardNote {
  id: string;
  title: string;
  body: string;
  tone: BoardNoteTone;
  category: BoardNoteCategory;
  senderId: string;
  senderName: string;
  createdAtMs: number;
  createdAt: FamilyChatMessage['createdAt'];
}

export interface ParsedBoardReply {
  id: string;
  parentNoteId: string;
  text: string;
  senderId: string;
  senderName: string;
  createdAtMs: number;
  createdAt: FamilyChatMessage['createdAt'];
}

const NOTE_PREFIX = 'nb:';
const REPLY_PREFIX = 'nr:';

const VALID_TONES = new Set<string>(BOARD_NOTE_TONES.map((t) => t.id));
const VALID_CATEGORIES = new Set<string>(BOARD_NOTE_CATEGORIES);

export function getBoardToneStyle(tone: BoardNoteTone) {
  return BOARD_NOTE_TONES.find((t) => t.id === tone) || BOARD_NOTE_TONES[0];
}

export function isBoardNoteMessage(msg: FamilyChatMessage): boolean {
  return (
    msg.messageType === 'tx_share' &&
    msg.sharedAmount === 0 &&
    typeof msg.sharedCategory === 'string' &&
    msg.sharedCategory.startsWith(NOTE_PREFIX)
  );
}

export function isBoardReplyMessage(msg: FamilyChatMessage): boolean {
  return (
    msg.messageType === 'tx_share' &&
    msg.sharedAmount === 0 &&
    typeof msg.sharedCategory === 'string' &&
    msg.sharedCategory.startsWith(REPLY_PREFIX)
  );
}

export function isBoardMessage(msg: FamilyChatMessage): boolean {
  return isBoardNoteMessage(msg) || isBoardReplyMessage(msg);
}

export function encodeBoardNoteCategory(
  tone: BoardNoteTone,
  category: BoardNoteCategory,
): string {
  return `${NOTE_PREFIX}${tone}:${category}`.slice(0, 60);
}

export function encodeBoardReplyCategory(parentNoteId: string): string {
  return `${REPLY_PREFIX}${parentNoteId}`.slice(0, 60);
}

export function encodeBoardNoteText(title: string, body: string): string {
  const cleanTitle = title.replace(/\r?\n/g, ' ').trim().slice(0, BOARD_NOTE_MAX_TITLE);
  const cleanBody = body.trim();
  if (!cleanTitle) {
    return cleanBody.slice(0, BOARD_NOTE_MAX_TOTAL);
  }
  if (!cleanBody) {
    return cleanTitle.slice(0, BOARD_NOTE_MAX_TOTAL);
  }
  return `${cleanTitle}\n${cleanBody}`.slice(0, BOARD_NOTE_MAX_TOTAL);
}

export function parseBoardNote(msg: FamilyChatMessage): ParsedBoardNote | null {
  if (!isBoardNoteMessage(msg)) return null;
  const rawMeta = msg.sharedCategory.slice(NOTE_PREFIX.length);
  const [rawTone = 'amber', rawCat = 'Umum'] = rawMeta.split(':');
  const tone: BoardNoteTone = VALID_TONES.has(rawTone)
    ? (rawTone as BoardNoteTone)
    : 'amber';
  const category: BoardNoteCategory = VALID_CATEGORIES.has(rawCat)
    ? (rawCat as BoardNoteCategory)
    : 'Umum';

  const rawText = (msg.text || '').trim();
  const newlineIndex = rawText.indexOf('\n');
  let title = '';
  let body = rawText;

  if (newlineIndex > 0) {
    title = rawText.slice(0, newlineIndex).trim();
    body = rawText.slice(newlineIndex + 1).trim();
  } else if (rawText.length <= 64) {
    title = rawText;
    body = '';
  }

  const createdAtMs =
    msg.createdAt && typeof msg.createdAt.toMillis === 'function'
      ? msg.createdAt.toMillis()
      : Date.now();

  return {
    id: msg.id,
    title,
    body,
    tone,
    category,
    senderId: msg.senderId,
    senderName: msg.senderName,
    createdAtMs,
    createdAt: msg.createdAt,
  };
}

export function parseBoardReply(msg: FamilyChatMessage): ParsedBoardReply | null {
  if (!isBoardReplyMessage(msg)) return null;
  const parentNoteId = msg.sharedCategory.slice(REPLY_PREFIX.length).trim();
  if (!parentNoteId) return null;

  const createdAtMs =
    msg.createdAt && typeof msg.createdAt.toMillis === 'function'
      ? msg.createdAt.toMillis()
      : Date.now();

  return {
    id: msg.id,
    parentNoteId,
    text: (msg.text || '').trim(),
    senderId: msg.senderId,
    senderName: msg.senderName,
    createdAtMs,
    createdAt: msg.createdAt,
  };
}

export function formatBoardTimestamp(createdAt: FamilyChatMessage['createdAt']): string {
  if (!createdAt || typeof createdAt.toDate !== 'function') {
    return 'Baru saja';
  }
  const date = createdAt.toDate();
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (sameDay) {
    return `Hari ini, ${new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date)}`;
  }

  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
