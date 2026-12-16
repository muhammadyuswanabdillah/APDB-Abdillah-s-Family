import { auth } from './firebase';

export type GithubPollIntervalSec = 30 | 60 | 300;

export interface GithubCommitItem {
  sha: string;
  shortSha: string;
  title: string;
  message: string;
  authorName: string;
  authorLogin?: string;
  date: string;
  htmlUrl: string;
}

export interface GithubBranchItem {
  name: string;
  sha: string;
}

export interface GithubSyncComparison {
  aheadBy: number;
  behindBy: number;
  status: string;
  filesChanged: number;
}

export interface GithubSyncStatus {
  repo: {
    owner: string;
    repo: string;
    fullName: string;
    defaultBranch: string;
    isPrivate: boolean;
    htmlUrl: string;
    pushedAt: string;
  };
  branch: string;
  headSha: string;
  shortSha: string;
  commits: GithubCommitItem[];
  comparison: GithubSyncComparison | null;
  rateLimit: {
    remaining: number | null;
    limit: number | null;
  };
  checkedAt: string;
}

export interface GithubSyncConfig {
  owner: string;
  repo: string;
  branch: string;
  autoSync: boolean;
  intervalSeconds: GithubPollIntervalSec;
  syncedSha: string;
  syncedAt: string;
}

const STORAGE_PREFIX = 'kas_keluarga_github_sync_v1_';
const OWNER_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;
const REPO_REGEX = /^[a-zA-Z0-9._-]{1,100}$/;

export function getDefaultGithubSyncConfig(): GithubSyncConfig {
  return {
    owner: '',
    repo: '',
    branch: 'main',
    autoSync: true,
    intervalSeconds: 60,
    syncedSha: '',
    syncedAt: '',
  };
}

export function loadGithubSyncConfig(uid?: string): GithubSyncConfig {
  const key = `${STORAGE_PREFIX}${uid || 'default'}`;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return getDefaultGithubSyncConfig();
    const parsed = JSON.parse(raw) as Partial<GithubSyncConfig>;
    const interval: GithubPollIntervalSec =
      parsed.intervalSeconds === 30 ||
      parsed.intervalSeconds === 60 ||
      parsed.intervalSeconds === 300
        ? parsed.intervalSeconds
        : 60;
    return {
      owner: typeof parsed.owner === 'string' ? parsed.owner : '',
      repo: typeof parsed.repo === 'string' ? parsed.repo : '',
      branch: typeof parsed.branch === 'string' && parsed.branch ? parsed.branch : 'main',
      autoSync: parsed.autoSync !== false,
      intervalSeconds: interval,
      syncedSha: typeof parsed.syncedSha === 'string' ? parsed.syncedSha : '',
      syncedAt: typeof parsed.syncedAt === 'string' ? parsed.syncedAt : '',
    };
  } catch {
    return getDefaultGithubSyncConfig();
  }
}

export function saveGithubSyncConfig(uid: string | undefined, config: GithubSyncConfig): void {
  const key = `${STORAGE_PREFIX}${uid || 'default'}`;
  try {
    localStorage.setItem(key, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function parseGithubRepoInput(
  rawInput: string,
): { owner: string; repo: string } | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  let pathPart = trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.hostname !== 'github.com' && parsed.hostname !== 'www.github.com') {
        return null;
      }
      pathPart = parsed.pathname;
    } catch {
      return null;
    }
  } else if (trimmed.toLowerCase().startsWith('github.com/')) {
    pathPart = trimmed.slice('github.com/'.length);
  }

  const segments = pathPart
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .filter(Boolean);
  if (segments.length < 2) return null;

  const owner = segments[0];
  const repo = segments[1].replace(/\.git$/i, '');

  if (!OWNER_REGEX.test(owner) || !REPO_REGEX.test(repo) || repo === '.' || repo === '..') {
    return null;
  }

  return { owner, repo };
}

export function isSafeGithubUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'github.com' || parsed.hostname === 'www.github.com')
    );
  } catch {
    return false;
  }
}

export function formatGithubTimestamp(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

async function getBearerHeaders(): Promise<Record<string, string>> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) {
    throw new Error('Silakan masuk dengan akun Google terlebih dahulu.');
  }
  return {
    Authorization: `Bearer ${token}`,
  };
}

export async function fetchGithubBranches(
  owner: string,
  repo: string,
): Promise<GithubBranchItem[]> {
  const headers = await getBearerHeaders();
  const qs = new URLSearchParams({ owner, repo });
  const res = await fetch(`/api/github/branches?${qs.toString()}`, { headers });
  const payload = (await res.json().catch(() => ({}))) as {
    branches?: GithubBranchItem[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(payload.error || `Gagal memuat daftar branch (${res.status}).`);
  }
  return Array.isArray(payload.branches) ? payload.branches : [];
}

export async function fetchGithubSyncStatus(params: {
  owner: string;
  repo: string;
  branch?: string;
  sinceSha?: string;
}): Promise<GithubSyncStatus> {
  const headers = await getBearerHeaders();
  const qs = new URLSearchParams({
    owner: params.owner,
    repo: params.repo,
  });
  if (params.branch?.trim()) {
    qs.set('branch', params.branch.trim());
  }
  if (params.sinceSha?.trim()) {
    qs.set('sinceSha', params.sinceSha.trim());
  }
  const res = await fetch(`/api/github/status?${qs.toString()}`, { headers });
  const payload = (await res.json().catch(() => ({}))) as GithubSyncStatus & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(payload.error || `Gagal memeriksa pembaruan GitHub (${res.status}).`);
  }
  return payload;
}
