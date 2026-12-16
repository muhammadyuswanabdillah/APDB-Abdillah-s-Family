import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  GitBranch,
  GitCommitHorizontal,
  History,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  BUILTIN_CHANGELOG_ENTRIES,
  getCustomChangelogEntries,
  saveCustomChangelogEntries,
} from '../lib/changelogData';
import { formatShortDate, getTodayDateString } from '../lib/constants';
import {
  fetchGithubBranches,
  formatGithubTimestamp,
  getDefaultGithubSyncConfig,
  GithubBranchItem,
  GithubPollIntervalSec,
  GithubSyncConfig,
  GithubSyncStatus,
  isSafeGithubUrl,
  parseGithubRepoInput,
} from '../lib/githubSync';
import { ChangelogCategory, ChangelogEntry } from '../types/finance';

const CATEGORY_LABELS: Record<ChangelogCategory, string> = {
  fitur: 'Fitur Baru',
  peningkatan: 'Peningkatan',
  keamanan: 'Keamanan',
  perbaikan: 'Perbaikan',
};

const CATEGORY_TEXT_COLORS: Record<ChangelogCategory, string> = {
  fitur: 'text-emerald-700 dark:text-emerald-400',
  peningkatan: 'text-blue-700 dark:text-blue-400',
  keamanan: 'text-amber-700 dark:text-amber-400',
  perbaikan: 'text-rose-700 dark:text-rose-400',
};

interface ChangelogViewProps {
  githubConfig?: GithubSyncConfig;
  githubStatus?: GithubSyncStatus | null;
  githubChecking?: boolean;
  githubError?: string | null;
  onUpdateGithubConfig?: (next: GithubSyncConfig, triggerCheck?: boolean) => void;
  onCheckGithubNow?: () => Promise<void>;
  onMarkGithubSynced?: (sha?: string) => void;
}

export function ChangelogView({
  githubConfig,
  githubStatus,
  githubChecking = false,
  githubError = null,
  onUpdateGithubConfig,
  onCheckGithubNow,
  onMarkGithubSynced,
}: ChangelogViewProps) {
  const effectiveConfig = githubConfig ?? getDefaultGithubSyncConfig();
  const [repoInput, setRepoInput] = useState(
    effectiveConfig.owner && effectiveConfig.repo
      ? `${effectiveConfig.owner}/${effectiveConfig.repo}`
      : '',
  );
  const [branchInput, setBranchInput] = useState(effectiveConfig.branch || 'main');
  const [branches, setBranches] = useState<GithubBranchItem[]>([]);
  const [loadingBranches, setLoadingBranches] = useState(false);
  const [localSyncMsg, setLocalSyncMsg] = useState<string | null>(null);
  const [localSyncErr, setLocalSyncErr] = useState<string | null>(null);

  const [customEntries, setCustomEntries] = useState<ChangelogEntry[]>(() =>
    getCustomChangelogEntries(),
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ChangelogCategory | 'all'>('all');
  const [pageSize, setPageSize] = useState<number>(5);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Optional form for recording custom family update notes
  const [showAddForm, setShowAddForm] = useState(false);
  const [versionInput, setVersionInput] = useState('');
  const [dateInput, setDateInput] = useState(getTodayDateString());
  const [titleInput, setTitleInput] = useState('');
  const [categoryInput, setCategoryInput] = useState<ChangelogCategory>('fitur');
  const [summaryInput, setSummaryInput] = useState('');
  const [detailsInput, setDetailsInput] = useState('');

  useEffect(() => {
    const slug =
      effectiveConfig.owner && effectiveConfig.repo
        ? `${effectiveConfig.owner}/${effectiveConfig.repo}`
        : '';
    setRepoInput(slug);
    setBranchInput(effectiveConfig.branch || 'main');
  }, [effectiveConfig.owner, effectiveConfig.repo, effectiveConfig.branch]);

  const hasRepoConfigured = Boolean(effectiveConfig.owner && effectiveConfig.repo);
  const hasPendingCommits = Boolean(
    githubStatus?.headSha &&
      effectiveConfig.syncedSha &&
      githubStatus.headSha !== effectiveConfig.syncedSha,
  );
  const newCommits = useMemo(() => {
    if (!githubStatus?.commits?.length) return [];
    if (!effectiveConfig.syncedSha) return [];
    const idx = githubStatus.commits.findIndex(
      (c) => c.sha === effectiveConfig.syncedSha,
    );
    return idx === -1 ? githubStatus.commits : githubStatus.commits.slice(0, idx);
  }, [effectiveConfig.syncedSha, githubStatus?.commits]);

  const pendingCommitCount =
    githubStatus?.comparison?.aheadBy && githubStatus.comparison.aheadBy > 0
      ? githubStatus.comparison.aheadBy
      : newCommits.length > 0
        ? newCommits.length
        : hasPendingCommits
          ? 1
          : 0;

  async function handleSaveRepoAndCheck(e: React.FormEvent) {
    e.preventDefault();
    setLocalSyncErr(null);
    setLocalSyncMsg(null);
    const parsed = parseGithubRepoInput(repoInput);
    if (!parsed) {
      setLocalSyncErr(
        'Masukkan repository valid dengan format "pemilik/nama-repo" atau URL https://github.com/pemilik/nama-repo.',
      );
      return;
    }

    const nextBranch = branchInput.trim() || 'main';
    const nextConfig: GithubSyncConfig = {
      ...effectiveConfig,
      owner: parsed.owner,
      repo: parsed.repo,
      branch: nextBranch,
      syncedSha:
        effectiveConfig.owner === parsed.owner &&
        effectiveConfig.repo === parsed.repo &&
        effectiveConfig.branch === nextBranch
          ? effectiveConfig.syncedSha
          : '',
      syncedAt:
        effectiveConfig.owner === parsed.owner &&
        effectiveConfig.repo === parsed.repo &&
        effectiveConfig.branch === nextBranch
          ? effectiveConfig.syncedAt
          : '',
    };
    onUpdateGithubConfig?.(nextConfig, true);
  }

  async function handleLoadBranches() {
    setLocalSyncErr(null);
    const parsed = parseGithubRepoInput(repoInput);
    if (!parsed) {
      setLocalSyncErr('Isi nama repository (pemilik/nama-repo) terlebih dahulu untuk memuat branch.');
      return;
    }
    setLoadingBranches(true);
    try {
      const list = await fetchGithubBranches(parsed.owner, parsed.repo);
      setBranches(list);
      if (list.length > 0 && !list.some((b) => b.name === branchInput.trim())) {
        setBranchInput(list[0].name);
      }
      setLocalSyncMsg(`Berhasil memuat ${list.length} branch dari ${parsed.owner}/${parsed.repo}.`);
    } catch (err) {
      setLocalSyncErr(
        err instanceof Error ? err.message : 'Gagal memuat daftar branch GitHub.',
      );
    } finally {
      setLoadingBranches(false);
    }
  }

  function handleSyncCommitsToChangelog() {
    if (!githubStatus?.headSha) return;
    const commitsToLog =
      newCommits.length > 0 ? newCommits : githubStatus.commits.slice(0, 3);
    if (commitsToLog.length > 0) {
      const entryDate =
        commitsToLog[0].date && /^\d{4}-\d{2}-\d{2}/.test(commitsToLog[0].date)
          ? commitsToLog[0].date.slice(0, 10)
          : getTodayDateString();
      const newEntry: ChangelogEntry = {
        id: `gh-${githubStatus.shortSha}-${Date.now()}`,
        version: `git:${githubStatus.shortSha}`,
        date: entryDate,
        title: `Sinkronisasi GitHub (${githubStatus.repo.fullName} · ${githubStatus.branch})`,
        category: 'peningkatan',
        summary: `${commitsToLog.length} pembaruan commit disinkronkan dari remote branch ${githubStatus.branch}.`,
        items: commitsToLog.map(
          (c) => `[${c.shortSha}] ${c.title} (${c.authorName})`,
        ),
        isCustom: true,
      };
      const nextEntries = [newEntry, ...customEntries];
      setCustomEntries(nextEntries);
      saveCustomChangelogEntries(nextEntries);
      setCurrentPage(1);
    }
    onMarkGithubSynced?.(githubStatus.headSha);
    setLocalSyncMsg(
      `Berhasil menyinkronkan commit ${githubStatus.shortSha} ke Log Update.`,
    );
  }

  async function handleRefreshAppBundle() {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update().catch(() => undefined)));
      }
    } catch {
      // ignore SW update error
    }
    window.location.reload();
  }

  const allEntries = useMemo(() => {
    const merged = [...customEntries, ...BUILTIN_CHANGELOG_ENTRIES];
    return merged.sort((a, b) => b.date.localeCompare(a.date));
  }, [customEntries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allEntries.filter((entry) => {
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.version.toLowerCase().includes(q) ||
        entry.date.toLowerCase().includes(q) ||
        formatShortDate(entry.date).toLowerCase().includes(q) ||
        entry.title.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        entry.items.some((i) => i.toLowerCase().includes(q))
      );
    });
  }, [allEntries, searchQuery, categoryFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / pageSize));

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, categoryFilter, pageSize]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedEntries = useMemo(() => {
    const startIdx = (currentPage - 1) * pageSize;
    return filteredEntries.slice(startIdx, startIdx + pageSize);
  }, [filteredEntries, currentPage, pageSize]);

  const startItem = filteredEntries.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, filteredEntries.length);

  function handleAddCustomEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!titleInput.trim() || !summaryInput.trim()) return;
    const parsedItems = detailsInput
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const newEntry: ChangelogEntry = {
      id: `custom-${Date.now()}`,
      version: versionInput.trim() || 'Catatan',
      date: dateInput || getTodayDateString(),
      title: titleInput.trim(),
      category: categoryInput,
      summary: summaryInput.trim(),
      items: parsedItems.length > 0 ? parsedItems : [summaryInput.trim()],
      isCustom: true,
    };

    const next = [newEntry, ...customEntries];
    setCustomEntries(next);
    saveCustomChangelogEntries(next);

    setVersionInput('');
    setTitleInput('');
    setSummaryInput('');
    setDetailsInput('');
    setShowAddForm(false);
    setCurrentPage(1);
  }

  function handleDeleteCustomEntry(id: string) {
    const next = customEntries.filter((e) => e.id !== id);
    setCustomEntries(next);
    saveCustomChangelogEntries(next);
  }

  const pageNumbers = useMemo(() => {
    const pages: Array<number | 'ellipsis'> = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i += 1) pages.push(i);
      return pages;
    }
    pages.push(1);
    if (currentPage > 3) pages.push('ellipsis');
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let i = start; i <= end; i += 1) pages.push(i);
    if (currentPage < totalPages - 2) pages.push('ellipsis');
    pages.push(totalPages);
    return pages;
  }, [totalPages, currentPage]);

  return (
    <div className="space-y-6">
      {/* Real-Time GitHub Repository & Commit Sync Panel */}
      <section
        className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5"
        aria-label="Sinkronisasi repository GitHub dan pemantauan commit remote branch"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-line-subtle pb-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <GitBranch className="w-5 h-5 text-brand shrink-0" aria-hidden="true" />
              <h2 className="text-base font-semibold text-ink truncate">
                Sinkronisasi Repository GitHub (Remote Branch)
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-ink-muted">
              Pantau commit baru di branch GitHub secara real-time atau periksa pembaruan manual langsung dari aplikasi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {hasRepoConfigured && (
              <button
                type="button"
                disabled={githubChecking}
                onClick={() => void onCheckGithubNow?.()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-medium text-white bg-brand hover:bg-brand-hover disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 shrink-0 ${githubChecking ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{githubChecking ? 'Memeriksa...' : 'Periksa Pembaruan Commit'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleRefreshAppBundle()}
              title="Periksa ulang service worker & muat versi terbaru aplikasi"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[42px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Muat Ulang App</span>
            </button>
          </div>
        </div>

        {/* Repository & Branch Configuration Form */}
        <form onSubmit={handleSaveRepoAndCheck} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-6 space-y-1">
              <label htmlFor="gh-repo-input" className="block text-xs font-medium text-ink-muted">
                Repository GitHub (pemilik/repo atau URL)
              </label>
              <input
                id="gh-repo-input"
                type="text"
                value={repoInput}
                onChange={(e) => setRepoInput(e.target.value)}
                placeholder="mis. username/kas-keluarga atau https://github.com/username/repo"
                className="w-full px-3 py-2 min-h-[42px] text-xs sm:text-sm text-ink bg-surface border border-line rounded-lg font-mono focus:outline-none focus:border-brand"
              />
            </div>

            <div className="md:col-span-4 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="gh-branch-input" className="block text-xs font-medium text-ink-muted">
                  Remote Branch
                </label>
                <button
                  type="button"
                  disabled={loadingBranches}
                  onClick={() => void handleLoadBranches()}
                  className="text-[11px] font-medium text-brand-ink hover:underline disabled:opacity-50 whitespace-nowrap"
                >
                  {loadingBranches ? 'Memuat...' : 'Muat Daftar Branch'}
                </button>
              </div>
              {branches.length > 0 ? (
                <select
                  id="gh-branch-input"
                  value={branchInput}
                  onChange={(e) => setBranchInput(e.target.value)}
                  className="w-full px-3 py-2 min-h-[42px] text-xs sm:text-sm text-ink bg-surface border border-line rounded-lg font-mono focus:outline-none focus:border-brand"
                >
                  {branches.map((b) => (
                    <option key={b.name} value={b.name}>
                      {b.name} ({b.sha.slice(0, 7)})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="gh-branch-input"
                  type="text"
                  value={branchInput}
                  onChange={(e) => setBranchInput(e.target.value)}
                  placeholder="main"
                  className="w-full px-3 py-2 min-h-[42px] text-xs sm:text-sm text-ink bg-surface border border-line rounded-lg font-mono focus:outline-none focus:border-brand"
                />
              )}
            </div>

            <div className="md:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={githubChecking}
                className="w-full px-4 py-2 min-h-[42px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 disabled:opacity-50 rounded-lg transition-opacity whitespace-nowrap"
              >
                Hubungkan
              </button>
            </div>
          </div>

          {/* Real-time Polling Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-ink-muted cursor-pointer select-none">
              <input
                type="checkbox"
                checked={effectiveConfig.autoSync}
                onChange={(e) =>
                  onUpdateGithubConfig?.(
                    { ...effectiveConfig, autoSync: e.target.checked },
                    false,
                  )
                }
                className="rounded border-line text-brand focus:ring-brand"
              />
              <span>Pantau pembaruan commit secara otomatis (real-time)</span>
            </label>

            {effectiveConfig.autoSync && (
              <div className="flex items-center gap-1 p-1 bg-surface-muted border border-line-subtle rounded-lg">
                {(
                  [
                    { sec: 30, label: '30 dtk' },
                    { sec: 60, label: '1 mnt' },
                    { sec: 300, label: '5 mnt' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.sec}
                    type="button"
                    aria-pressed={effectiveConfig.intervalSeconds === opt.sec}
                    onClick={() =>
                      onUpdateGithubConfig?.(
                        {
                          ...effectiveConfig,
                          intervalSeconds: opt.sec as GithubPollIntervalSec,
                        },
                        false,
                      )
                    }
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                      effectiveConfig.intervalSeconds === opt.sec
                        ? 'bg-surface text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </form>

        {(localSyncErr || githubError) && (
          <p className="text-xs text-red-600 dark:text-red-400 font-medium" role="alert">
            {localSyncErr || githubError}
          </p>
        )}

        {localSyncMsg && (
          <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
            {localSyncMsg}
          </p>
        )}

        {/* Sync Status Banner & Commit Stream */}
        {githubStatus && (
          <div className="space-y-4 pt-2 border-t border-line-subtle">
            <div
              className={`rounded-lg border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                hasPendingCommits
                  ? 'border-amber-500/45 bg-amber-50/50 dark:bg-amber-950/20'
                  : 'border-line-subtle bg-surface-hover'
              }`}
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ink">
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      hasPendingCommits
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    {hasPendingCommits
                      ? `Tersedia ${pendingCommitCount} commit baru di ${githubStatus.repo.fullName} (${githubStatus.branch})`
                      : `Repository ${githubStatus.repo.fullName} (${githubStatus.branch}) sudah sinkron`}
                  </span>
                </div>
                <p className="text-[11px] text-ink-subtle font-mono tabular-nums">
                  HEAD: {githubStatus.shortSha || '-'}
                  {effectiveConfig.syncedSha
                    ? ` · Tersinkron: ${effectiveConfig.syncedSha.slice(0, 7)}`
                    : ' · Titik sinkron awal'}
                  {githubStatus.comparison?.filesChanged
                    ? ` · ${githubStatus.comparison.filesChanged} berkas berubah`
                    : ''}
                  {` · Diperiksa ${formatGithubTimestamp(githubStatus.checkedAt)}`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {hasPendingCommits ? (
                  <>
                    <button
                      type="button"
                      onClick={handleSyncCommitsToChangelog}
                      className="px-3.5 py-2 min-h-[38px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
                    >
                      Sinkronkan ke Log Update
                    </button>
                    <button
                      type="button"
                      onClick={() => onMarkGithubSynced?.(githubStatus.headSha)}
                      className="px-3 py-2 min-h-[38px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
                    >
                      Tandai Sinkron
                    </button>
                  </>
                ) : (
                  isSafeGithubUrl(githubStatus.repo.htmlUrl) && (
                    <a
                      href={githubStatus.repo.htmlUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-brand-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
                    >
                      <span>Buka Repository</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  )
                )}
              </div>
            </div>

            {githubStatus.commits.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-ink-subtle">
                  <span className="font-medium text-ink">
                    Riwayat Commit Terbaru · Branch <code className="font-mono">{githubStatus.branch}</code>
                  </span>
                  <span className="font-mono tabular-nums">
                    {githubStatus.commits.length} commit terakhir
                  </span>
                </div>

                <div className="border border-line-subtle rounded-lg divide-y divide-line-subtle">
                  {githubStatus.commits.slice(0, 6).map((commit) => {
                    const isNew =
                      Boolean(effectiveConfig.syncedSha) &&
                      newCommits.some((n) => n.sha === commit.sha);
                    return (
                      <div
                        key={commit.sha}
                        className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-surface-hover/60 transition-colors"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <GitCommitHorizontal
                              className="w-3.5 h-3.5 text-ink-subtle shrink-0"
                              aria-hidden="true"
                            />
                            <span className="font-mono text-[11px] font-semibold text-brand-ink shrink-0">
                              {commit.shortSha}
                            </span>
                            <span className="text-xs font-medium text-ink truncate">
                              {commit.title}
                            </span>
                            {isNew && (
                              <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                                · Baru
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-ink-subtle pl-5 tabular-nums">
                            {commit.authorName} · {formatGithubTimestamp(commit.date)}
                          </p>
                        </div>

                        {isSafeGithubUrl(commit.htmlUrl) && (
                          <a
                            href={commit.htmlUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-ink hover:underline pl-5 sm:pl-0 shrink-0 whitespace-nowrap"
                          >
                            <span>Detail Commit</span>
                            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Header & Controls */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line-subtle pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <History className="w-5 h-5 text-brand shrink-0" />
              <h2 className="text-base font-semibold text-ink">
                Log Update Aplikasi
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-ink-muted">
              Catatan lengkap seluruh pembaruan dan perbaikan sejak awal aplikasi dibuat ({allEntries.length} catatan versi).
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors self-start sm:self-auto whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{showAddForm ? 'Tutup Form' : 'Catat Update Baru'}</span>
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleAddCustomEntry}
            className="p-4 bg-surface-hover border border-line rounded-xl space-y-3"
          >
            <p className="text-xs font-semibold text-ink">Tambah Catatan Update Keluarga</p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="text"
                value={versionInput}
                onChange={(e) => setVersionInput(e.target.value)}
                placeholder="Versi (mis. v2.2.1)"
                className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg font-mono"
              />
              <input
                type="date"
                required
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg font-mono"
              />
              <select
                value={categoryInput}
                onChange={(e) => setCategoryInput(e.target.value as ChangelogCategory)}
                className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
                aria-label="Kategori update"
              >
                <option value="fitur">Fitur Baru</option>
                <option value="peningkatan">Peningkatan</option>
                <option value="keamanan">Keamanan</option>
                <option value="perbaikan">Perbaikan</option>
              </select>
              <input
                type="text"
                required
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="Judul pembaruan..."
                className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
              />
            </div>
            <input
              type="text"
              required
              value={summaryInput}
              onChange={(e) => setSummaryInput(e.target.value)}
              placeholder="Ringkasan singkat perubahan..."
              className="w-full px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
            />
            <textarea
              rows={3}
              value={detailsInput}
              onChange={(e) => setDetailsInput(e.target.value)}
              placeholder="Daftar poin perubahan (pisahkan tiap poin dengan baris baru)..."
              className="w-full px-3 py-2 text-xs text-ink bg-surface border border-line rounded-lg"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 min-h-[40px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg"
              >
                Simpan ke Log Update
              </button>
            </div>
          </form>
        )}

        {/* Search & Filter Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari versi, tanggal, atau isi pembaruan..."
              className="w-full pl-9 pr-9 py-2.5 min-h-[44px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-ink-subtle hover:text-ink"
                aria-label="Hapus kata kunci"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-surface-muted rounded-lg">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'fitur', label: 'Fitur Baru' },
                  { id: 'peningkatan', label: 'Peningkatan' },
                  { id: 'keamanan', label: 'Keamanan' },
                  { id: 'perbaikan', label: 'Perbaikan' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    categoryFilter === tab.id
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              aria-label="Jumlah log per halaman"
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
            >
              <option value={5}>5 / halaman</option>
              <option value={10}>10 / halaman</option>
            </select>
          </div>
        </div>
      </section>

      {/* Changelog List */}
      {paginatedEntries.length === 0 ? (
        <section className="bg-surface border border-line rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-ink-muted">
            Tidak ditemukan catatan pembaruan yang sesuai dengan filter atau pencarian Anda.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setCategoryFilter('all');
            }}
            className="px-4 py-2 min-h-[40px] text-xs font-medium text-brand-ink bg-brand-soft rounded-lg"
          >
            Reset Pencarian
          </button>
        </section>
      ) : (
        <section className="bg-surface border border-line rounded-xl divide-y divide-line">
          {paginatedEntries.map((entry) => (
            <article key={entry.id} className="p-5 sm:p-6 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-subtle font-mono tabular-nums">
                    <span className="font-semibold text-ink">{entry.version}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatShortDate(entry.date)}</span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-sans font-semibold ${CATEGORY_TEXT_COLORS[entry.category]}`}>
                      {CATEGORY_LABELS[entry.category]}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-ink">{entry.title}</h3>
                </div>

                {entry.isCustom && (
                  <button
                    type="button"
                    onClick={() => handleDeleteCustomEntry(entry.id)}
                    className="p-2 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg self-start shrink-0"
                    aria-label={`Hapus catatan ${entry.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                {entry.summary}
              </p>

              <ul className="space-y-1.5 pt-1">
                {entry.items.map((item, idx) => (
                  <li
                    key={`${entry.id}-item-${idx}`}
                    className="flex items-start gap-2.5 text-xs sm:text-sm text-ink-muted"
                  >
                    <span className="font-mono text-xs tabular-nums text-ink-subtle pt-0.5 shrink-0">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </section>
      )}

      {/* Pagination Bar */}
      {filteredEntries.length > 0 && (
        <section className="bg-surface border border-line rounded-xl px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-ink-subtle tabular-nums">
            Menampilkan <span className="font-semibold text-ink">{startItem}–{endItem}</span> dari{' '}
            <span className="font-semibold text-ink">{filteredEntries.length}</span> pembaruan
          </p>

          <nav aria-label="Navigasi halaman log update" className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
              className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] text-xs font-medium text-ink-muted hover:text-ink bg-surface border border-line rounded-lg disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Sebelumnya</span>
            </button>

            {pageNumbers.map((item, idx) =>
              item === 'ellipsis' ? (
                <span key={`el-${idx}`} className="px-2 text-xs text-ink-subtle">
                  ...
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  onClick={() => setCurrentPage(item)}
                  aria-current={currentPage === item ? 'page' : undefined}
                  className={`min-w-[38px] min-h-[40px] px-2.5 text-xs font-mono font-semibold tabular-nums rounded-lg border transition-colors ${
                    currentPage === item
                      ? 'bg-brand text-white border-brand'
                      : 'bg-surface text-ink-muted border-line hover:text-ink hover:bg-surface-hover'
                  }`}
                >
                  {item}
                </button>
              ),
            )}

            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages}
              className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] text-xs font-medium text-ink-muted hover:text-ink bg-surface border border-line rounded-lg disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <span>Berikutnya</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </nav>
        </section>
      )}
    </div>
  );
}
