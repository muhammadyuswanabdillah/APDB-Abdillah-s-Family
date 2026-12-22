import { FormEvent, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { CheckCircle2, Circle, PiggyBank, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { formatRupiah, getTodayDateString } from '../lib/constants';
import {
  createStarterKidsMissionStore,
  getSavedKidsMissionStore,
  KidMissionCategory,
  KidMissionItem,
  KidProfile,
  KidsMissionStore,
  MISSION_CATEGORY_LABELS,
  saveKidsMissionStore,
} from '../lib/kidsMissionStorage';
import { SUBTLE_HOVER_SPRING } from '../lib/motionPresets';
import { SavingsGoal } from '../types/finance';

interface KidsMissionPanelProps {
  uid: string;
  goals?: SavingsGoal[];
  onRecordGoalContribution?: (goal: SavingsGoal, addAmount: number) => void;
}

export function KidsMissionPanel({
  uid,
  goals = [],
  onRecordGoalContribution,
}: KidsMissionPanelProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [store, setStore] = useState<KidsMissionStore>(() => getSavedKidsMissionStore(uid));
  const [selectedKidId, setSelectedKidId] = useState<string>(
    () => getSavedKidsMissionStore(uid).kids[0]?.id || '',
  );
  const [showKidForm, setShowKidForm] = useState(false);
  const [kidName, setKidName] = useState('');
  const [kidWeeklyTarget, setKidWeeklyTarget] = useState('50000');
  const [kidGoalId, setKidGoalId] = useState(goals[0]?.id || '');

  const [missionTitle, setMissionTitle] = useState('');
  const [missionCat, setMissionCat] = useState<KidMissionCategory>('rumah');
  const [missionReward, setMissionReward] = useState('5000');
  const [notice, setNotice] = useState<string | null>(null);

  function persist(next: KidsMissionStore) {
    setStore(next);
    saveKidsMissionStore(uid, next);
  }

  const activeKid = useMemo(
    () => store.kids.find((k) => k.id === selectedKidId) || store.kids[0] || null,
    [store.kids, selectedKidId],
  );

  const kidMissions = useMemo(
    () => (activeKid ? store.missions.filter((m) => m.kidId === activeKid.id) : []),
    [store.missions, activeKid],
  );

  const earnedPendingClaim = useMemo(
    () =>
      kidMissions
        .filter((m) => m.status === 'completed')
        .reduce((sum, m) => sum + m.rewardAmount, 0),
    [kidMissions],
  );

  const claimedTotal = useMemo(
    () =>
      kidMissions
        .filter((m) => m.status === 'claimed')
        .reduce((sum, m) => sum + m.rewardAmount, 0),
    [kidMissions],
  );

  const linkedGoal = useMemo(
    () => goals.find((g) => g.id === activeKid?.linkedGoalId) || null,
    [goals, activeKid],
  );

  function handleSeedStarter() {
    const starter = createStarterKidsMissionStore(goals[0]?.id || '');
    persist(starter);
    setSelectedKidId(starter.kids[0]?.id || '');
  }

  function handleAddKid(e: FormEvent) {
    e.preventDefault();
    if (!kidName.trim()) return;
    const created: KidProfile = {
      id: `kid-${Date.now()}`,
      name: kidName.trim().slice(0, 40),
      weeklyAllowanceTarget: Math.max(10000, Math.round(Number(kidWeeklyTarget) || 50000)),
      linkedGoalId: kidGoalId,
    };
    persist({ ...store, kids: [...store.kids, created] });
    setSelectedKidId(created.id);
    setKidName('');
    setShowKidForm(false);
  }

  function handleAddMission(e: FormEvent) {
    e.preventDefault();
    if (!activeKid || !missionTitle.trim()) return;
    const created: KidMissionItem = {
      id: `misi-${Date.now()}`,
      kidId: activeKid.id,
      title: missionTitle.trim().slice(0, 100),
      category: missionCat,
      rewardAmount: Math.max(1000, Math.round(Number(missionReward) || 5000)),
      status: 'pending',
      completedDate: '',
    };
    persist({ ...store, missions: [created, ...store.missions] });
    setMissionTitle('');
  }

  function handleToggleMission(item: KidMissionItem) {
    if (item.status === 'claimed') return;
    const nextStatus = item.status === 'pending' ? 'completed' : 'pending';
    persist({
      ...store,
      missions: store.missions.map((m) =>
        m.id === item.id
          ? { ...m, status: nextStatus, completedDate: nextStatus === 'completed' ? getTodayDateString() : '' }
          : m,
      ),
    });
  }

  function handleClaimToGoal() {
    if (!activeKid || earnedPendingClaim <= 0) return;
    const amountToClaim = earnedPendingClaim;
    if (linkedGoal && onRecordGoalContribution) {
      onRecordGoalContribution(linkedGoal, amountToClaim);
      setNotice(
        `${formatRupiah(amountToClaim)} disetor otomatis ke Target "${linkedGoal.title}".`,
      );
    } else {
      setNotice(
        `${formatRupiah(amountToClaim)} ditandai masuk celengan ${activeKid.name}.`,
      );
    }
    persist({
      ...store,
      missions: store.missions.map((m) =>
        m.kidId === activeKid.id && m.status === 'completed'
          ? { ...m, status: 'claimed' }
          : m,
      ),
    });
    window.setTimeout(() => setNotice(null), 4000);
  }

  function handleResetWeek() {
    if (!activeKid) return;
    persist({
      ...store,
      missions: store.missions.map((m) =>
        m.kidId === activeKid.id ? { ...m, status: 'pending', completedDate: '' } : m,
      ),
    });
  }

  function handleDeleteMission(id: string) {
    persist({ ...store, missions: store.missions.filter((m) => m.id !== id) });
  }

  const progressPct =
    activeKid && activeKid.weeklyAllowanceTarget > 0
      ? Math.min(100, Math.round(((earnedPendingClaim + claimedTotal) / activeKid.weeklyAllowanceTarget) * 100))
      : 0;

  return (
    <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line-subtle pb-4">
        <div>
          <h3 className="text-base font-semibold text-ink">
            Papan Misi &amp; Uang Saku Anak
          </h3>
          <p className="text-xs text-ink-subtle mt-0.5">
            Hubungkan tugas kebaikan &amp; belajar harian anak langsung dengan celengan Target Tabungan keluarga.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {store.kids.length === 0 && (
            <button
              type="button"
              onClick={handleSeedStarter}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-line bg-surface hover:bg-surface-hover text-ink"
            >
              Isi Contoh Misi
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowKidForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-brand text-white hover:bg-brand-hover"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Anak</span>
          </button>
        </div>
      </div>

      {showKidForm && (
        <form onSubmit={handleAddKid} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input
            type="text"
            required
            value={kidName}
            onChange={(e) => setKidName(e.target.value)}
            placeholder="Nama panggilan anak"
            className="px-3 py-2 text-xs rounded-lg border border-line bg-surface text-ink"
          />
          <input
            type="number"
            min="10000"
            value={kidWeeklyTarget}
            onChange={(e) => setKidWeeklyTarget(e.target.value)}
            placeholder="Target mingguan (Rp)"
            className="px-3 py-2 text-xs rounded-lg border border-line bg-surface text-ink font-mono"
          />
          <select
            value={kidGoalId}
            onChange={(e) => setKidGoalId(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-line bg-surface text-ink"
          >
            <option value="">Tanpa tautan Target Tabungan</option>
            {goals.map((g) => (
              <option key={g.id} value={g.id}>
                Celengan: {g.title}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-brand text-white hover:bg-brand-hover"
          >
            Simpan Profil
          </button>
        </form>
      )}

      {notice && (
        <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">{notice}</p>
      )}

      {!activeKid ? (
        <div className="py-8 text-center space-y-1.5">
          <PiggyBank className="w-8 h-8 mx-auto text-ink-subtle opacity-60" />
          <p className="text-sm font-medium text-ink">Belum ada papan misi anak</p>
          <p className="text-xs text-ink-subtle">
            Tambahkan profil anak atau gunakan contoh misi untuk melatih kebiasaan menabung sejak dini.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {store.kids.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setSelectedKidId(k.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                    k.id === activeKid.id
                      ? 'bg-brand text-white'
                      : 'bg-surface-hover text-ink-muted hover:text-ink'
                  }`}
                >
                  {k.name}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetWeek}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-ink-muted hover:text-ink"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Pekan</span>
              </button>
              <button
                type="button"
                disabled={earnedPendingClaim <= 0}
                onClick={handleClaimToGoal}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-45"
              >
                <PiggyBank className="w-3.5 h-3.5" />
                <span>Setor {formatRupiah(earnedPendingClaim)}</span>
              </button>
            </div>
          </div>

          {/* Progress summary */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-ink-muted">
                Progres {activeKid.name}
                {linkedGoal ? ` · Celengan: ${linkedGoal.title}` : ''}
              </span>
              <span className="font-mono font-semibold tabular-nums text-ink">
                {formatRupiah(earnedPendingClaim + claimedTotal)} / {formatRupiah(activeKid.weeklyAllowanceTarget)} ({progressPct}%)
              </span>
            </div>
            <div className="h-2 rounded-full bg-surface-hover overflow-hidden">
              <motion.div
                initial={false}
                animate={{ width: `${progressPct}%` }}
                transition={shouldReduceMotion ? { duration: 0 } : SUBTLE_HOVER_SPRING}
                className="h-full bg-emerald-600 dark:bg-emerald-500 rounded-full"
              />
            </div>
          </div>

          {/* Add new mission */}
          <form onSubmit={handleAddMission} className="grid grid-cols-1 sm:grid-cols-6 gap-2">
            <input
              type="text"
              value={missionTitle}
              onChange={(e) => setMissionTitle(e.target.value)}
              placeholder="Tambah misi baru (mis. bereskan mainan)"
              className="sm:col-span-3 px-3 py-2 text-xs rounded-lg border border-line bg-surface text-ink"
            />
            <select
              value={missionCat}
              onChange={(e) => setMissionCat(e.target.value as KidMissionCategory)}
              className="px-3 py-2 text-xs rounded-lg border border-line bg-surface text-ink"
            >
              {Object.entries(MISSION_CATEGORY_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="1000"
              value={missionReward}
              onChange={(e) => setMissionReward(e.target.value)}
              placeholder="Hadiah Rp"
              className="px-3 py-2 text-xs rounded-lg border border-line bg-surface text-ink font-mono"
            />
            <button
              type="submit"
              disabled={!missionTitle.trim()}
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-line bg-surface hover:bg-surface-hover text-ink disabled:opacity-45"
            >
              + Misi
            </button>
          </form>

          {/* Mission list */}
          <ul className="divide-y divide-line-subtle border-y border-line-subtle">
            {kidMissions.map((m) => {
              const done = m.status === 'completed' || m.status === 'claimed';
              return (
                <li key={m.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <button
                    type="button"
                    disabled={m.status === 'claimed'}
                    onClick={() => handleToggleMission(m)}
                    className="flex items-center gap-2.5 text-left min-w-0 flex-1 disabled:opacity-75"
                  >
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-ink-subtle shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className={`font-medium truncate ${done ? 'line-through text-ink-subtle' : 'text-ink'}`}>
                        {m.title}
                      </p>
                      <p className="text-[11px] text-ink-subtle">
                        {MISSION_CATEGORY_LABELS[m.category]}
                        {m.status === 'claimed' ? ' · Sudah masuk celengan' : ''}
                      </p>
                    </div>
                  </button>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      +{formatRupiah(m.rewardAmount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteMission(m.id)}
                      className="p-1 text-ink-subtle hover:text-red-600 dark:hover:text-red-400"
                      aria-label="Hapus misi"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
