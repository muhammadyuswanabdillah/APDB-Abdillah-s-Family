import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Play, RotateCcw, Shuffle, Trophy, Users } from 'lucide-react';
import { ambientSoundEngine } from '../../lib/ambientSoundEngine';
import { getSavedArisanGroups } from '../../lib/arisanStorage';

interface RaffleArisanSpinnerPanelProps {
  uid: string;
}

const DEFAULT_ENTRIES = ['Ayah', 'Ibu', 'Kakak', 'Adik', 'Nenek', 'Kakek'];

export function RaffleArisanSpinnerPanel({ uid }: RaffleArisanSpinnerPanelProps) {
  const [rawText, setRawText] = useState(DEFAULT_ENTRIES.join('\n'));
  const [rolling, setRolling] = useState(false);
  const [displayItem, setDisplayItem] = useState<string>('Siap dikocok');
  const [winner, setWinner] = useState<string | null>(null);
  const [removeAfterWin, setRemoveAfterWin] = useState(true);
  const [winnersLog, setWinnersLog] = useState<Array<{ id: string; name: string; round: number }>>([]);
  const [arisanNotice, setArisanNotice] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const entries = rawText
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  function handlePullArisan() {
    if (rolling) return;
    const groups = getSavedArisanGroups(uid);
    const activeNames: string[] = [];
    for (const g of groups) {
      if (Array.isArray(g.participants)) {
        for (const m of g.participants) {
          if (!m.hasWon && m.name?.trim()) {
            activeNames.push(m.name.trim());
          }
        }
      }
    }
    if (activeNames.length === 0) {
      setArisanNotice('Belum ada peserta arisan aktif di menu Hutang & Piutang → Split Bill & Arisan. Anda bisa mengetik nama manual di bawah.');
      return;
    }
    setRawText(activeNames.join('\n'));
    setArisanNotice(`${activeNames.length} peserta arisan yang belum menang berhasil dimuat.`);
    setWinner(null);
  }

  function handleStartDraw() {
    if (rolling || entries.length === 0) return;
    setRolling(true);
    setWinner(null);
    setArisanNotice(null);

    let step = 0;
    const totalSteps = 22 + Math.floor(Math.random() * 8);
    let currentIndex = Math.floor(Math.random() * entries.length);

    const tick = () => {
      currentIndex = (currentIndex + 1 + Math.floor(Math.random() * 2)) % entries.length;
      setDisplayItem(entries[currentIndex]);
      if (step % 2 === 0) ambientSoundEngine.playShortChime('tick');
      step += 1;

      if (step >= totalSteps) {
        const chosen = entries[currentIndex];
        setWinner(chosen);
        setRolling(false);
        ambientSoundEngine.playShortChime('win');
        setWinnersLog((prev) => {
          const round = prev.length + 1;
          return [{ id: `win-${Date.now()}`, name: chosen, round }, ...prev].slice(0, 12);
        });
        if (removeAfterWin && entries.length > 1) {
          const idxToRemove = entries.indexOf(chosen);
          const remaining = entries.filter((_, i) => i !== idxToRemove);
          setRawText(remaining.join('\n'));
        }
        return;
      }

      const progress = step / totalSteps;
      const delayMs = 55 + Math.pow(progress, 2.2) * 260;
      timerRef.current = window.setTimeout(tick, delayMs);
    };

    tick();
  }

  function handleResetList() {
    if (rolling) return;
    setRawText(DEFAULT_ENTRIES.join('\n'));
    setWinner(null);
    setDisplayItem('Siap dikocok');
    setWinnersLog([]);
    setArisanNotice(null);
  }

  return (
    <div className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line-subtle pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Shuffle className="w-5 h-5 text-brand shrink-0" />
            <h3 className="text-base font-semibold text-ink">Mesin Kocok Undian &amp; Arisan</h3>
          </div>
          <p className="text-xs text-ink-muted">
            Kocok nama pemenang arisan keluarga, tukar kado, atau nomor undian secara adil dengan animasi gulir cepat.
          </p>
        </div>

        <button
          type="button"
          onClick={handlePullArisan}
          disabled={rolling}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg shrink-0 disabled:opacity-50 cursor-pointer"
        >
          <Users className="w-3.5 h-3.5" />
          <span>Tarik Peserta Arisan</span>
        </button>
      </div>

      {arisanNotice && (
        <p className="text-xs text-brand-ink font-medium">{arisanNotice}</p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="raffle-names" className="font-semibold text-ink">
              Daftar Peserta ({entries.length} nama)
            </label>
            <button
              type="button"
              onClick={handleResetList}
              disabled={rolling}
              className="inline-flex items-center gap-1 text-ink-subtle hover:text-ink cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>
          <textarea
            id="raffle-names"
            rows={7}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            disabled={rolling}
            placeholder="Satu nama atau nomor per baris..."
            className="w-full px-3.5 py-2.5 text-sm text-ink bg-surface border border-line rounded-xl leading-relaxed"
          />
          <label className="flex items-center gap-2 text-xs text-ink-muted cursor-pointer">
            <input
              type="checkbox"
              checked={removeAfterWin}
              onChange={(e) => setRemoveAfterWin(e.target.checked)}
              className="w-4 h-4 accent-brand"
            />
            <span>Keluarkan nama pemenang otomatis untuk putaran berikutnya</span>
          </label>
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-xl border border-line bg-surface-hover p-8 text-center space-y-5">
            <p className="text-xs font-medium text-ink-subtle">
              {rolling ? 'Mengocok peserta...' : winner ? 'Pemenang Terpilih!' : 'Panggung Undian'}
            </p>

            <motion.div
              key={displayItem + (winner || '')}
              initial={{ scale: 0.94, opacity: 0.7 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.14 }}
              className={`min-h-[72px] flex items-center justify-center rounded-xl border px-4 py-3 text-2xl sm:text-3xl font-bold tracking-tight ${
                winner
                  ? 'border-brand bg-brand-soft text-brand-ink'
                  : 'border-line bg-surface text-ink'
              }`}
            >
              {winner ? (
                <span className="inline-flex items-center gap-2.5">
                  <Trophy className="w-6 h-6 text-amber-500 shrink-0" />
                  <span>{winner}</span>
                </span>
              ) : (
                <span>{displayItem}</span>
              )}
            </motion.div>

            <button
              type="button"
              onClick={handleStartDraw}
              disabled={rolling || entries.length === 0}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] text-sm font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg disabled:opacity-50 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>{rolling ? 'Sedang Mengocok...' : 'Kocok Pemenang'}</span>
            </button>
          </div>

          {winnersLog.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-ink">Urutan Pemenang Sesi Ini</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {winnersLog.map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between px-3.5 py-2 rounded-lg border border-line-subtle bg-surface-hover text-xs"
                  >
                    <span className="font-semibold text-ink truncate">{w.name}</span>
                    <span className="font-mono text-[11px] text-ink-subtle tabular-nums shrink-0">
                      Putaran #{w.round}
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
