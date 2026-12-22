import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Film,
  Plus,
  Shuffle,
  Star,
  Trash2,
} from 'lucide-react';
import {
  getSavedMovieWishlist,
  saveMovieWishlist,
  type FamilyMovieItem,
} from '../../lib/familyFunStorage';
import { ambientSoundEngine } from '../../lib/ambientSoundEngine';

interface MovieNightPanelProps {
  uid: string;
}

const MOOD_LABELS: Record<FamilyMovieItem['mood'], string> = {
  anak: 'Anak',
  komedi: 'Komedi',
  keluarga: 'Keluarga',
  dokumenter: 'Dokumenter',
  anime: 'Anime',
};

const MOOD_OPTIONS: Array<{ id: 'all' | FamilyMovieItem['mood']; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'keluarga', label: 'Keluarga' },
  { id: 'anak', label: 'Anak' },
  { id: 'komedi', label: 'Komedi' },
  { id: 'dokumenter', label: 'Dokumenter' },
  { id: 'anime', label: 'Anime' },
];

export function MovieNightPanel({ uid }: MovieNightPanelProps) {
  const [movies, setMovies] = useState<FamilyMovieItem[]>(() => getSavedMovieWishlist(uid));
  const [moodFilter, setMoodFilter] = useState<'all' | FamilyMovieItem['mood']>('all');
  const [onlyUnwatched, setOnlyUnwatched] = useState(false);
  const [pickedId, setPickedId] = useState<string | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [mood, setMood] = useState<FamilyMovieItem['mood']>('keluarga');
  const [durationLabel, setDurationLabel] = useState('90 mnt');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    setMovies(getSavedMovieWishlist(uid));
    setPickedId(null);
  }, [uid]);

  const persist = (next: FamilyMovieItem[]) => {
    setMovies(next);
    saveMovieWishlist(uid, next);
  };

  const filteredMovies = useMemo(() => {
    return movies.filter((m) => {
      if (moodFilter !== 'all' && m.mood !== moodFilter) return false;
      if (onlyUnwatched && m.watched) return false;
      return true;
    });
  }, [movies, moodFilter, onlyUnwatched]);

  const pickedMovie = useMemo(
    () => movies.find((m) => m.id === pickedId) ?? null,
    [movies, pickedId],
  );

  const handleAddMovie = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    const newItem: FamilyMovieItem = {
      id: `mv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle,
      mood,
      durationLabel: durationLabel.trim() || '90 mnt',
      watched: false,
      rating: 0,
      notes: notes.trim(),
      createdAt: new Date().toISOString().slice(0, 10),
    };
    persist([newItem, ...movies]);
    setTitle('');
    setNotes('');
  };

  const handleToggleWatched = (id: string) => {
    persist(
      movies.map((m) => (m.id === id ? { ...m, watched: !m.watched } : m)),
    );
  };

  const handleSetRating = (id: string, rating: number) => {
    persist(
      movies.map((m) =>
        m.id === id ? { ...m, rating: m.rating === rating ? 0 : rating } : m,
      ),
    );
  };

  const handleDelete = (id: string) => {
    persist(movies.filter((m) => m.id !== id));
    if (pickedId === id) setPickedId(null);
  };

  const handlePickRandom = () => {
    const pool = filteredMovies.filter((m) => !m.watched);
    const candidates = pool.length > 0 ? pool : filteredMovies;
    if (candidates.length === 0) return;

    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    setPickedId(chosen.id);
    ambientSoundEngine.playShortChime('win');
  };

  const watchedCount = movies.filter((m) => m.watched).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-ink">Pencatat &amp; Pengacak Tontonan</h3>
          <p className="text-xs sm:text-sm text-ink-muted">
            Simpan daftar film favorit keluarga, beri rating bintang, lalu acak tontonan saat bingung mau nonton apa.
          </p>
        </div>

        <button
          type="button"
          onClick={handlePickRandom}
          disabled={filteredMovies.length === 0}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors disabled:opacity-50 self-start sm:self-auto"
        >
          <Shuffle className="w-4 h-4" />
          <span>Acak Pilihan Malam Ini</span>
        </button>
      </div>

      {/* Spotlight Pick */}
      {pickedMovie && (
        <div className="p-4 sm:p-5 rounded-xl bg-brand-soft/45 border border-brand/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-brand text-white flex items-center justify-center shrink-0">
              <Film className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <p className="text-xs font-medium text-brand">Pilihan Nobar Malam Ini</p>
              <h4 className="text-base font-semibold text-ink">{pickedMovie.title}</h4>
              <p className="text-xs text-ink-muted">
                {MOOD_LABELS[pickedMovie.mood]} · {pickedMovie.durationLabel}
                {pickedMovie.notes ? ` · ${pickedMovie.notes}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handlePickRandom}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-muted rounded-lg transition-colors self-start sm:self-auto"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Acak Ulang</span>
          </button>
        </div>
      )}

      {/* Add Form */}
      <form
        onSubmit={handleAddMovie}
        className="bg-surface-hover border border-line rounded-xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3"
      >
        <div className="sm:col-span-4">
          <label className="sr-only" htmlFor="fun-movie-title">
            Judul film
          </label>
          <input
            id="fun-movie-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tambah judul film atau serial..."
            className="w-full min-h-[40px] px-3 text-sm bg-surface border border-line rounded-lg text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-brand/30"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="sr-only" htmlFor="fun-movie-mood">
            Suasana film
          </label>
          <select
            id="fun-movie-mood"
            value={mood}
            onChange={(e) => setMood(e.target.value as FamilyMovieItem['mood'])}
            className="w-full min-h-[40px] px-2.5 text-sm bg-surface border border-line rounded-lg text-ink focus:outline-none focus:ring-2 focus:ring-brand/30"
          >
            <option value="keluarga">Keluarga</option>
            <option value="anak">Anak</option>
            <option value="komedi">Komedi</option>
            <option value="dokumenter">Dokumenter</option>
            <option value="anime">Anime</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="sr-only" htmlFor="fun-movie-duration">
            Durasi
          </label>
          <input
            id="fun-movie-duration"
            type="text"
            value={durationLabel}
            onChange={(e) => setDurationLabel(e.target.value)}
            placeholder="90 mnt"
            className="w-full min-h-[40px] px-3 text-sm bg-surface border border-line rounded-lg text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-brand/30"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="sr-only" htmlFor="fun-movie-notes">
            Catatan singkat
          </label>
          <input
            id="fun-movie-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Catatan (opsional)"
            className="w-full min-h-[40px] px-3 text-sm bg-surface border border-line rounded-lg text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-brand/30"
          />
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={!title.trim()}
            className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah</span>
          </button>
        </div>
      </form>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {MOOD_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setMoodFilter(opt.id)}
              className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg border transition-colors ${
                moodFilter === opt.id
                  ? 'bg-brand text-white border-brand'
                  : 'bg-surface border-line text-ink-muted hover:text-ink'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4 text-xs text-ink-muted">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyUnwatched}
              onChange={(e) => setOnlyUnwatched(e.target.checked)}
              className="accent-brand w-4 h-4 rounded"
            />
            <span>Belum ditonton saja</span>
          </label>
          <span className="tabular-nums shrink-0">
            {watchedCount}/{movies.length} selesai
          </span>
        </div>
      </div>

      {/* Movie List */}
      {filteredMovies.length === 0 ? (
        <div className="py-10 text-center bg-surface-hover border border-line rounded-xl text-sm text-ink-muted">
          Belum ada daftar tontonan untuk filter ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredMovies.map((movie) => (
            <div
              key={movie.id}
              className={`rounded-xl border p-4 space-y-3 transition-colors ${
                pickedId === movie.id
                  ? 'bg-brand-soft/30 border-brand/45'
                  : 'bg-surface-hover border-line'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => handleToggleWatched(movie.id)}
                    aria-label={movie.watched ? 'Tandai belum ditonton' : 'Tandai sudah ditonton'}
                    className="mt-0.5 text-ink-subtle hover:text-brand transition-colors shrink-0"
                  >
                    {movie.watched ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Circle className="w-5 h-5" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-semibold truncate ${
                        movie.watched ? 'text-ink-subtle line-through' : 'text-ink'
                      }`}
                    >
                      {movie.title}
                    </p>
                    <p className="text-xs text-ink-muted flex items-center gap-1.5 mt-0.5">
                      <span>{MOOD_LABELS[movie.mood]}</span>
                      <span>·</span>
                      <Clock className="w-3 h-3" />
                      <span>{movie.durationLabel}</span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDelete(movie.id)}
                  aria-label={`Hapus ${movie.title}`}
                  className="p-2 text-ink-subtle hover:text-rose-600 rounded-lg hover:bg-surface transition-colors shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {movie.notes && (
                <p className="text-xs text-ink-subtle leading-relaxed pl-7">{movie.notes}</p>
              )}

              <div className="flex items-center justify-between gap-2 pl-7 pt-1 border-t border-line-subtle">
                <div className="flex items-center gap-1" aria-label="Rating bintang">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => handleSetRating(movie.id, star)}
                      aria-label={`Beri ${star} bintang`}
                      className="p-1 rounded hover:bg-surface transition-colors"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          star <= movie.rating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-ink-subtle'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-ink-subtle">
                  {movie.watched ? 'Sudah ditonton' : 'Siap nobar'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
