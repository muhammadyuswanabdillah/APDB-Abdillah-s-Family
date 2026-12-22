import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Check, Copy, Home, LogOut, ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react';
import {
  createHousehold,
  deleteHousehold,
  fetchMyHouseholds,
  HouseholdDoc,
  HouseholdRole,
  joinHouseholdByCode,
  leaveHousehold,
  updateHouseholdMemberRole,
} from '../lib/householdService';

interface HouseholdWorkspacePanelProps {
  uid: string;
  defaultName: string;
}

export function HouseholdWorkspacePanel({ uid, defaultName }: HouseholdWorkspacePanelProps) {
  const [households, setHouseholds] = useState<HouseholdDoc[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [newName, setNewName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadHouseholds = useCallback(async () => {
    if (!uid) return;
    setLoading(true);
    try {
      const list = await fetchMyHouseholds(uid);
      setHouseholds(list);
    } catch {
      // Rules may not be deployed yet; fail quietly until user acts
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    void loadHouseholds();
  }, [loadHouseholds]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    const targetName = (newName.trim() || defaultName || 'Rumah Tangga Keluarga').slice(0, 80);
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const created = await createHousehold(uid, targetName);
      setHouseholds((prev) => [created, ...prev]);
      setNewName('');
      setFeedback(`Household "${created.name}" berhasil dibuat dengan kode undangan ${created.inviteCode}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat household.');
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin(e: FormEvent) {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const joinedId = await joinHouseholdByCode(uid, joinCode);
      setJoinCode('');
      setFeedback(`Berhasil bergabung ke household ${joinedId}.`);
      await loadHouseholds();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal bergabung ke household.');
    } finally {
      setBusy(false);
    }
  }

  async function handleLeave(h: HouseholdDoc) {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      await leaveHousehold(h.householdId, uid);
      setHouseholds((prev) => prev.filter((item) => item.householdId !== h.householdId));
      setFeedback(`Anda telah keluar dari household "${h.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal keluar dari household.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(h: HouseholdDoc) {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      await deleteHousehold(h.householdId);
      setHouseholds((prev) => prev.filter((item) => item.householdId !== h.householdId));
      setFeedback(`Household "${h.name}" berhasil dihapus.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus household.');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleRole(h: HouseholdDoc, memberUid: string, currentRole: HouseholdRole) {
    const nextRole: HouseholdRole = currentRole === 'admin' ? 'member' : 'admin';
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      await updateHouseholdMemberRole(h.householdId, memberUid, nextRole);
      setHouseholds((prev) =>
        prev.map((item) =>
          item.householdId === h.householdId
            ? {
                ...item,
                memberRoles: { ...item.memberRoles, [memberUid]: nextRole },
              }
            : item,
        ),
      );
      setFeedback(`Peran anggota diperbarui menjadi ${nextRole}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui peran anggota.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(code);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-line-subtle pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Home className="w-5 h-5 text-brand shrink-0" />
            <h3 className="text-base font-semibold text-ink">
              Shared Household Workspace (Multi-Akun Opt-In)
            </h3>
          </div>
          <p className="text-xs text-ink-muted leading-relaxed">
            Hubungkan dua atau lebih akun Google keluarga ke satu identitas rumah tangga dengan kontrol peran <strong className="text-ink">admin</strong> dan <strong className="text-ink">member</strong> tanpa mengubah atau menghapus data pribadi masing-masing akun.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-subtle shrink-0">
          <ShieldCheck className="w-3.5 h-3.5 text-brand" />
          <span>Maks. 15 akun / household</span>
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <form onSubmit={handleCreate} className="p-4 bg-surface-hover border border-line rounded-xl space-y-3">
          <p className="text-xs font-semibold text-ink">Buat Household Baru</p>
          <div className="flex gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={`Mis. ${defaultName || 'Rumah Tangga Kami'}`}
              maxLength={80}
              className="flex-1 px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg shrink-0 disabled:opacity-50"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Buat</span>
            </button>
          </div>
        </form>

        <form onSubmit={handleJoin} className="p-4 bg-surface-hover border border-line rounded-xl space-y-3">
          <p className="text-xs font-semibold text-ink">Gabung via Kode Undangan</p>
          <div className="flex gap-2">
            <input
              type="text"
              required
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="Kode (mis. HH-A2B3C4D5)"
              maxLength={64}
              className="flex-1 px-3 py-2 min-h-[40px] text-xs font-mono text-ink bg-surface border border-line rounded-lg"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg shrink-0 disabled:opacity-50"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Gabung</span>
            </button>
          </div>
        </form>
      </div>

      {loading && households.length === 0 ? (
        <p className="text-xs text-ink-subtle">Memeriksa household yang terhubung...</p>
      ) : households.length > 0 ? (
        <div className="space-y-3">
          {households.map((h) => {
            const isOwner = h.ownerId === uid;
            const myRole = h.memberRoles?.[uid] || (isOwner ? 'admin' : 'member');
            const isAdmin = isOwner || myRole === 'admin';
            return (
              <div
                key={h.householdId}
                className="p-4 bg-surface border border-line rounded-xl space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-ink">{h.name}</p>
                    <p className="text-[11px] text-ink-subtle">
                      Peran Anda: <strong className="text-ink uppercase">{myRole}</strong>
                      {isOwner ? ' (Pemilik)' : ''} · {h.memberUids.length} anggota terhubung
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyCode(h.inviteCode)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-mono text-ink bg-surface-hover border border-line rounded-lg"
                      title="Salin kode undangan household"
                    >
                      {copiedId === h.inviteCode ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{h.inviteCode}</span>
                    </button>

                    {isOwner ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDelete(h)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-red-600 dark:text-red-400 border border-line hover:bg-surface-hover rounded-lg disabled:opacity-50"
                        title="Hapus household"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleLeave(h)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-ink border border-line hover:bg-surface-hover rounded-lg disabled:opacity-50"
                        title="Keluar dari household"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Keluar</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="divide-y divide-line-subtle border-t border-line-subtle pt-2">
                  {h.memberUids.map((mUid) => {
                    const role: HouseholdRole = h.memberRoles?.[mUid] || (mUid === h.ownerId ? 'admin' : 'member');
                    const isSelf = mUid === uid;
                    const isRowOwner = mUid === h.ownerId;
                    return (
                      <div key={mUid} className="py-2 flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <Users className="w-3.5 h-3.5 text-ink-subtle shrink-0" />
                          <span className="font-mono text-ink truncate">
                            {mUid.slice(0, 10)}…{isSelf ? ' (Anda)' : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[11px] font-semibold uppercase text-ink-muted">
                            {role}
                          </span>
                          {isAdmin && !isRowOwner && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleToggleRole(h, mUid, role)}
                              className="px-2.5 py-1 text-[11px] font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-md disabled:opacity-50"
                            >
                              Jadikan {role === 'admin' ? 'member' : 'admin'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-ink-subtle">
          Belum ada household yang terhubung. Buat household baru atau masukkan kode <code className="font-mono">HH-...</code> dari pasangan/keluarga.
        </p>
      )}

      {feedback && (
        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400" role="status">
          {feedback}
        </p>
      )}
      {error && (
        <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
