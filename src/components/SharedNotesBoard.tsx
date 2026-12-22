import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  MessageSquare,
  Pin,
  PinOff,
  Plus,
  Search,
  Send,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import {
  BOARD_NOTE_CATEGORIES,
  BOARD_NOTE_MAX_TITLE,
  BOARD_NOTE_MAX_TOTAL,
  BOARD_NOTE_TONES,
  BoardNoteCategory,
  BoardNoteTone,
  encodeBoardNoteCategory,
  encodeBoardNoteText,
  encodeBoardReplyCategory,
  formatBoardTimestamp,
  getBoardToneStyle,
  ParsedBoardNote,
  ParsedBoardReply,
} from '../lib/sharedBoard';

interface SharedNotesBoardProps {
  roomId: string;
  currentUserId: string;
  isRoomOwner: boolean;
  notes: ParsedBoardNote[];
  repliesByNoteId: Map<string, ParsedBoardReply[]>;
  loading: boolean;
  onPostNote: (params: {
    text: string;
    sharedCategory: string;
  }) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
}

function getPinStorageKey(roomId: string): string {
  return `apdb_board_pins_v1_${roomId}`;
}

function readPinnedIds(roomId: string): string[] {
  if (!roomId || typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getPinStorageKey(roomId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function savePinnedIds(roomId: string, ids: string[]) {
  if (!roomId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getPinStorageKey(roomId), JSON.stringify(ids.slice(0, 100)));
  } catch {
    // ignore storage errors
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function SharedNotesBoard({
  roomId,
  currentUserId,
  isRoomOwner,
  notes,
  repliesByNoteId,
  loading,
  onPostNote,
  onDeleteMessage,
}: SharedNotesBoardProps) {
  const [selectedCategory, setSelectedCategory] = useState<'Semua' | BoardNoteCategory>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => readPinnedIds(roomId));
  const [expandedNoteId, setExpandedNoteId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replySendingId, setReplySendingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedNoteId, setCopiedNoteId] = useState<string | null>(null);
  const [boardError, setBoardError] = useState<string | null>(null);

  // Composer modal / bottom sheet
  const [composerOpen, setComposerOpen] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteCategory, setNoteCategory] = useState<BoardNoteCategory>('Umum');
  const [noteTone, setNoteTone] = useState<BoardNoteTone>('amber');
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    setPinnedIds(readPinnedIds(roomId));
    setExpandedNoteId(null);
    setConfirmDeleteId(null);
    setBoardError(null);
  }, [roomId]);

  const pinnedSet = useMemo(() => new Set(pinnedIds), [pinnedIds]);

  function togglePin(noteId: string) {
    setPinnedIds((prev) => {
      const next = prev.includes(noteId)
        ? prev.filter((id) => id !== noteId)
        : [noteId, ...prev];
      savePinnedIds(roomId, next);
      return next;
    });
  }

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...notes]
      .filter((note) => {
        if (selectedCategory !== 'Semua' && note.category !== selectedCategory) {
          return false;
        }
        if (!q) return true;
        const replies = repliesByNoteId.get(note.id) || [];
        const replyMatch = replies.some(
          (r) => r.text.toLowerCase().includes(q) || r.senderName.toLowerCase().includes(q),
        );
        return (
          note.title.toLowerCase().includes(q) ||
          note.body.toLowerCase().includes(q) ||
          note.senderName.toLowerCase().includes(q) ||
          note.category.toLowerCase().includes(q) ||
          replyMatch
        );
      })
      .sort((a, b) => {
        const aPinned = pinnedSet.has(a.id) ? 1 : 0;
        const bPinned = pinnedSet.has(b.id) ? 1 : 0;
        if (aPinned !== bPinned) return bPinned - aPinned;
        return b.createdAtMs - a.createdAtMs;
      });
  }, [notes, pinnedSet, repliesByNoteId, searchQuery, selectedCategory]);

  const encodedDraftLength = useMemo(
    () => encodeBoardNoteText(noteTitle, noteBody).length,
    [noteBody, noteTitle],
  );
  const canSubmitNote = (noteTitle.trim().length > 0 || noteBody.trim().length > 0) && !posting;

  const remainingBodyChars = Math.max(
    0,
    BOARD_NOTE_MAX_TOTAL -
      (noteTitle.trim().length > 0 ? Math.min(noteTitle.trim().length, BOARD_NOTE_MAX_TITLE) + 1 : 0),
  );

  async function handleSubmitNote(e: FormEvent) {
    e.preventDefault();
    if (!canSubmitNote) return;
    const text = encodeBoardNoteText(noteTitle, noteBody);
    if (!text) return;

    setPosting(true);
    setBoardError(null);
    try {
      await onPostNote({
        text,
        sharedCategory: encodeBoardNoteCategory(noteTone, noteCategory),
      });
      setNoteTitle('');
      setNoteBody('');
      setComposerOpen(false);
    } catch (err) {
      setBoardError(err instanceof Error ? err.message : 'Gagal menempel catatan ke papan.');
    } finally {
      setPosting(false);
    }
  }

  async function handleSubmitReply(e: FormEvent, noteId: string) {
    e.preventDefault();
    const draft = (replyDrafts[noteId] || '').trim();
    if (!draft || replySendingId === noteId) return;

    setReplySendingId(noteId);
    setBoardError(null);
    try {
      await onPostNote({
        text: draft.slice(0, BOARD_NOTE_MAX_TOTAL),
        sharedCategory: encodeBoardReplyCategory(noteId),
      });
      setReplyDrafts((prev) => ({ ...prev, [noteId]: '' }));
    } catch (err) {
      setBoardError(err instanceof Error ? err.message : 'Gagal mengirim balasan catatan.');
    } finally {
      setReplySendingId(null);
    }
  }

  async function handleDelete(messageId: string) {
    setBoardError(null);
    try {
      await onDeleteMessage(messageId);
      setConfirmDeleteId(null);
      if (pinnedSet.has(messageId)) {
        togglePin(messageId);
      }
    } catch (err) {
      setBoardError(err instanceof Error ? err.message : 'Gagal menghapus catatan.');
    }
  }

  async function handleCopyNote(note: ParsedBoardNote) {
    const content = [note.title, note.body].filter(Boolean).join('\n');
    try {
      await navigator.clipboard.writeText(content);
      setCopiedNoteId(note.id);
      window.setTimeout(() => setCopiedNoteId((curr) => (curr === note.id ? null : curr)), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Toolbar */}
      <div className="px-4 sm:px-5 py-3 border-b border-line-subtle space-y-2.5 bg-surface">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari catatan atau balasan..."
              className="w-full pl-8 pr-3 py-2 min-h-[40px] text-xs text-ink bg-surface-hover/70 border border-line rounded-xl focus:outline-none focus:ring-2 focus:ring-brand/30"
            />
          </div>
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Tulis Catatan</span>
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {(['Semua', ...BOARD_NOTE_CATEGORIES] as const).map((cat) => {
            const active = selectedCategory === cat;
            const count =
              cat === 'Semua'
                ? notes.length
                : notes.filter((n) => n.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-lg whitespace-nowrap transition-colors shrink-0 ${
                  active
                    ? 'bg-brand text-white'
                    : 'bg-surface-hover text-ink-muted hover:text-ink border border-line-subtle'
                }`}
              >
                {cat}
                {count > 0 && (
                  <span className={`ml-1.5 font-mono text-[10px] ${active ? 'opacity-90' : 'text-ink-subtle'}`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {boardError && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
            {boardError}
          </p>
        )}
      </div>

      {/* Board Grid */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="h-36 bg-surface-muted rounded-2xl animate-pulse" />
            <div className="h-36 bg-surface-muted rounded-2xl animate-pulse" />
          </div>
        ) : filteredNotes.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-brand-soft text-brand flex items-center justify-center mx-auto">
              <StickyNote className="w-6 h-6" />
            </div>
            <div className="space-y-1 max-w-sm mx-auto">
              <p className="text-sm font-semibold text-ink">
                {notes.length === 0
                  ? 'Papan catatan masih kosong'
                  : 'Tidak ada catatan yang cocok'}
              </p>
              <p className="text-xs text-ink-subtle leading-relaxed">
                {notes.length === 0
                  ? 'Tempel daftar belanja, pengingat penting, atau pesan antar anggota keluarga. Semua orang di ruang ini langsung bisa membaca dan membalas.'
                  : 'Coba ubah filter kategori atau kata kunci pencarian.'}
              </p>
            </div>
            {notes.length === 0 && (
              <button
                type="button"
                onClick={() => setComposerOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-xl transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Tulis Catatan Pertama</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
            {filteredNotes.map((note) => {
              const toneStyle = getBoardToneStyle(note.tone);
              const isMine = note.senderId === currentUserId;
              const canDelete = isMine || isRoomOwner;
              const isPinned = pinnedSet.has(note.id);
              const replies = repliesByNoteId.get(note.id) || [];
              const isExpanded = expandedNoteId === note.id;
              const replyDraft = replyDrafts[note.id] || '';
              const isConfirmingDelete = confirmDeleteId === note.id;

              return (
                <article
                  key={note.id}
                  className={`rounded-2xl border p-4 space-y-3 transition-colors ${toneStyle.cardClass}`}
                >
                  {/* Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${toneStyle.avatarClass}`}
                        aria-hidden="true"
                      >
                        {getInitials(note.senderName)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-ink truncate">
                          {isMine ? `${note.senderName} (Anda)` : note.senderName}
                        </p>
                        <p className="text-[11px] text-ink-subtle truncate">
                          {formatBoardTimestamp(note.createdAt)} ·{' '}
                          <span className={`font-medium ${toneStyle.accentTextClass}`}>
                            {note.category}
                          </span>
                          {isPinned && (
                            <>
                              {' '}· <span className="font-semibold text-ink">Disematkan</span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => togglePin(note.id)}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-ink-subtle hover:text-ink hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                        aria-label={isPinned ? 'Lepas sematan catatan' : 'Sematkan catatan di perangkat ini'}
                        title={isPinned ? 'Lepas sematan' : 'Sematkan (di perangkat ini)'}
                      >
                        {isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyNote(note)}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-ink-subtle hover:text-ink hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                        aria-label="Salin isi catatan"
                        title="Salin catatan"
                      >
                        {copiedNoteId === note.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDeleteId((curr) => (curr === note.id ? null : note.id))
                          }
                          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-ink-subtle hover:text-red-600 dark:hover:text-red-400 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                          aria-label="Hapus catatan"
                          title="Hapus catatan"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Delete Confirmation */}
                  {isConfirmingDelete && (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface/90 border border-red-200 dark:border-red-900/60 text-xs">
                      <span className="text-ink font-medium">Hapus catatan ini?</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1 rounded-lg border border-line text-ink-muted hover:text-ink"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(note.id)}
                          className="px-2.5 py-1 rounded-lg bg-red-600 text-white font-medium hover:bg-red-700"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Note Content */}
                  <div className="space-y-1.5">
                    {note.title && (
                      <h4 className="text-sm font-semibold text-ink leading-snug break-words">
                        {note.title}
                      </h4>
                    )}
                    {note.body && (
                      <p className="text-xs sm:text-[13px] text-ink-muted leading-relaxed whitespace-pre-wrap break-words">
                        {note.body}
                      </p>
                    )}
                  </div>

                  {/* Replies Toggle */}
                  <div className="pt-2 border-t border-black/10 dark:border-white/10 space-y-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedNoteId((curr) => (curr === note.id ? null : note.id))
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink transition-colors min-h-[32px]"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>
                        {replies.length > 0
                          ? `${replies.length} Balasan${isExpanded ? ' · Tutup' : ''}`
                          : isExpanded
                            ? 'Tutup balasan'
                            : 'Tulis balasan'}
                      </span>
                    </button>

                    {/* Preview last reply if collapsed */}
                    {!isExpanded && replies.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setExpandedNoteId(note.id)}
                        className="w-full text-left px-3 py-2 rounded-xl bg-surface/65 hover:bg-surface/90 border border-black/5 dark:border-white/10 text-xs text-ink-muted transition-colors"
                      >
                        <span className="font-semibold text-ink">
                          {replies[replies.length - 1].senderName}:
                        </span>{' '}
                        <span className="line-clamp-1">
                          {replies[replies.length - 1].text}
                        </span>
                      </button>
                    )}

                    {/* Expanded Reply Thread */}
                    {isExpanded && (
                      <div className="space-y-2">
                        {replies.length > 0 && (
                          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                            {replies.map((reply) => {
                              const canDeleteReply =
                                reply.senderId === currentUserId || isRoomOwner;
                              return (
                                <div
                                  key={reply.id}
                                  className="px-3 py-2 rounded-xl bg-surface/80 border border-black/5 dark:border-white/10 text-xs space-y-1"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-ink truncate">
                                      {reply.senderId === currentUserId
                                        ? `${reply.senderName} (Anda)`
                                        : reply.senderName}
                                    </span>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <span className="text-[10px] text-ink-subtle">
                                        {formatBoardTimestamp(reply.createdAt)}
                                      </span>
                                      {canDeleteReply && (
                                        <button
                                          type="button"
                                          onClick={() => void handleDelete(reply.id)}
                                          className="text-ink-subtle hover:text-red-600 dark:hover:text-red-400"
                                          aria-label="Hapus balasan"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                  <p className="text-ink-muted whitespace-pre-wrap break-words leading-relaxed">
                                    {reply.text}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <form
                          onSubmit={(e) => void handleSubmitReply(e, note.id)}
                          className="flex items-center gap-1.5"
                        >
                          <input
                            type="text"
                            value={replyDraft}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({
                                ...prev,
                                [note.id]: e.target.value,
                              }))
                            }
                            maxLength={BOARD_NOTE_MAX_TOTAL}
                            placeholder="Tulis balasan singkat..."
                            className="flex-1 min-w-0 px-3 py-2 min-h-[38px] text-xs text-ink bg-surface border border-line rounded-xl focus:outline-none focus:ring-2 focus:ring-brand/30"
                          />
                          <button
                            type="submit"
                            disabled={!replyDraft.trim() || replySendingId === note.id}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-brand text-white hover:bg-brand-hover disabled:opacity-50 transition-colors shrink-0"
                            aria-label="Kirim balasan"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Composer Modal (Desktop) / Bottom Sheet (Mobile) */}
      {composerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="board-composer-title"
        >
          <div className="w-full sm:max-w-lg bg-surface border-t sm:border border-line rounded-t-3xl sm:rounded-2xl shadow-xl overflow-hidden pb-safe-sheet sm:pb-0">
            <div className="sm:hidden flex justify-center pt-2.5 pb-1">
              <div className="w-10 h-1 rounded-full bg-line" />
            </div>

            <div className="px-5 py-3.5 border-b border-line flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <StickyNote className="w-4 h-4 text-brand" />
                <h3 id="board-composer-title" className="text-sm sm:text-base font-semibold text-ink">
                  Tempel Catatan Baru
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-ink-subtle hover:text-ink hover:bg-surface-hover"
                aria-label="Tutup form catatan"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmitNote(e)} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="board-note-title" className="block text-xs font-medium text-ink-muted">
                  Judul (opsional)
                </label>
                <input
                  id="board-note-title"
                  type="text"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  maxLength={BOARD_NOTE_MAX_TITLE}
                  placeholder="Contoh: Titip belanja mingguan"
                  autoFocus
                  className="w-full px-3.5 py-2.5 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-xl focus:outline-none focus:ring-2 focus:ring-brand/30"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="board-note-body" className="block text-xs font-medium text-ink-muted">
                    Isi Catatan / Pesan
                  </label>
                  <span className="text-[11px] font-mono text-ink-subtle tabular-nums">
                    {encodedDraftLength}/{BOARD_NOTE_MAX_TOTAL}
                  </span>
                </div>
                <textarea
                  id="board-note-body"
                  value={noteBody}
                  onChange={(e) => setNoteBody(e.target.value)}
                  maxLength={remainingBodyChars}
                  rows={4}
                  placeholder="Tulis pesan, daftar belanja, atau pengingat untuk semua anggota di ruang ini..."
                  className="w-full px-3.5 py-2.5 text-sm text-ink bg-surface border border-line rounded-xl focus:outline-none focus:ring-2 focus:ring-brand/30 resize-none leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-ink-muted">Kategori</span>
                  <div className="flex flex-wrap gap-1.5">
                    {BOARD_NOTE_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setNoteCategory(cat)}
                        className={`px-2.5 py-1.5 min-h-[34px] text-xs font-medium rounded-lg border transition-colors ${
                          noteCategory === cat
                            ? 'bg-brand text-white border-brand'
                            : 'bg-surface text-ink-muted border-line hover:bg-surface-hover'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-ink-muted">Warna Kartu</span>
                  <div className="flex items-center gap-2 pt-1">
                    {BOARD_NOTE_TONES.map((tone) => {
                      const active = noteTone === tone.id;
                      return (
                        <button
                          key={tone.id}
                          type="button"
                          onClick={() => setNoteTone(tone.id)}
                          aria-label={`Pilih warna ${tone.label}`}
                          title={tone.label}
                          className={`w-8 h-8 rounded-full border-2 transition-transform ${
                            tone.swatchClass
                          } ${
                            active
                              ? 'scale-110 ring-2 ring-brand ring-offset-2 ring-offset-surface'
                              : 'opacity-80 hover:opacity-100'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-line-subtle">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="px-4 py-2.5 min-h-[42px] text-xs font-medium text-ink-muted hover:text-ink bg-surface border border-line rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={!canSubmitNote}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-xl disabled:opacity-50 transition-colors"
                >
                  <StickyNote className="w-3.5 h-3.5" />
                  <span>{posting ? 'Menempel...' : 'Tempel Catatan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
