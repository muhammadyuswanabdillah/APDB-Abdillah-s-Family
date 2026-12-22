import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  History,
  Search,
  X,
} from 'lucide-react';
import { formatShortDate } from '../lib/constants';
import {
  FEATURE_GROUP_TABS,
  FeatureCatalogItem,
  FeatureDomainGroup,
  getSyncedFeatureCatalog,
} from '../lib/featuresCatalog';
import { FEATURE_GROUP_ICON_MAP, getFeatureIcon } from '../lib/publicFeatureIcons';

interface PublicFeatureCatalogProps {
  onStartLogin: () => void;
  signingIn?: boolean;
  selectedGroup?: 'all' | FeatureDomainGroup;
  onSelectGroup?: (group: 'all' | FeatureDomainGroup) => void;
  onlyLatest?: boolean;
  onSetOnlyLatest?: (value: boolean) => void;
  searchQuery?: string;
  onSearchQueryChange?: (value: string) => void;
}

export function PublicFeatureCatalog({
  onStartLogin,
  signingIn = false,
  selectedGroup: controlledGroup,
  onSelectGroup,
  onlyLatest: controlledOnlyLatest,
  onSetOnlyLatest,
  searchQuery: controlledSearchQuery,
  onSearchQueryChange,
}: PublicFeatureCatalogProps) {
  const catalog = useMemo(() => getSyncedFeatureCatalog(), []);
  const [localGroup, setLocalGroup] = useState<'all' | FeatureDomainGroup>('all');
  const [localOnlyLatest, setLocalOnlyLatest] = useState(false);
  const [localSearchQuery, setLocalSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string>(catalog.items[0]?.id || '');

  const selectedGroup = controlledGroup ?? localGroup;
  const setSelectedGroup = onSelectGroup ?? setLocalGroup;
  const onlyLatest = controlledOnlyLatest ?? localOnlyLatest;
  const setOnlyLatest = onSetOnlyLatest ?? setLocalOnlyLatest;
  const searchQuery = controlledSearchQuery ?? localSearchQuery;
  const setSearchQuery = onSearchQueryChange ?? setLocalSearchQuery;

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.items.filter((item) => {
      if (selectedGroup !== 'all' && item.group !== selectedGroup) return false;
      if (onlyLatest && !item.isNewUpdate) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.groupLabel.toLowerCase().includes(q) ||
        item.highlights.some((h) => h.toLowerCase().includes(q))
      );
    });
  }, [catalog.items, selectedGroup, onlyLatest, searchQuery]);

  const newUpdatesCount = useMemo(
    () => catalog.items.filter((item) => item.isNewUpdate).length,
    [catalog.items],
  );

  return (
    <section
      id="fitur"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 space-y-10 scroll-mt-20"
    >
      {/* Section Heading & Live Synced Update Metadata */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-line pb-6">
        <div className="max-w-2xl space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-brand-ink font-medium">
            <span>Menu Fitur Lengkap</span>
            <span aria-hidden="true" className="text-ink-subtle">
              ·
            </span>
            <span className="font-mono tabular-nums text-ink-muted">
              Rilis Aktif {catalog.latestVersion}
            </span>
            <span aria-hidden="true" className="text-ink-subtle">
              ·
            </span>
            <span className="text-ink-subtle">
              Diperbarui {formatShortDate(catalog.latestDate)}
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            Rincian seluruh fitur siap pakai dan pembaruan terbaru dalam satu direktori.
          </h2>
          <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
            Setiap pembaruan sistem dan modul baru otomatis ditambahkan ke daftar ini sehingga Anda dapat meninjau seluruh kemampuan aplikasi sebelum masuk akun.
          </p>
        </div>

        <button
          type="button"
          onClick={onStartLogin}
          disabled={signingIn}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-brand hover:bg-brand-hover disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-auto"
        >
          <span>{signingIn ? 'Menghubungkan...' : 'Masuk & Gunakan Semua Fitur'}</span>
          <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>
      </div>

      {/* Interactive Feature Directory Toolbar */}
      <div className="bg-surface border border-line rounded-2xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-line-subtle pb-5">
          {/* Interactive Segmented Domain Tabs */}
          <div
            role="tablist"
            aria-label="Filter kelompok fitur aplikasi"
            className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg overflow-x-auto no-scrollbar"
          >
            {FEATURE_GROUP_TABS.map((tab) => {
              const active = selectedGroup === tab.id;
              const TabIcon = FEATURE_GROUP_ICON_MAP[tab.id];
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedGroup(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-surface text-ink shadow-xs font-semibold'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <TabIcon
                    className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-brand' : 'text-ink-subtle'}`}
                    aria-hidden="true"
                  />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            {/* Latest Update Filter Toggle */}
            <button
              type="button"
              aria-pressed={onlyLatest}
              onClick={() => setOnlyLatest(!onlyLatest)}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                onlyLatest
                  ? 'bg-brand-soft border-brand/40 text-brand-ink font-semibold'
                  : 'bg-surface border-line text-ink-muted hover:text-ink hover:bg-surface-hover'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Terbaru Saja ({newUpdatesCount})</span>
            </button>

            {/* Search Input */}
            <div className="relative w-full sm:w-64">
              <Search
                className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari rincian fitur..."
                aria-label="Cari rincian fitur aplikasi"
                className="w-full pl-9 pr-8 py-2 min-h-[40px] text-xs sm:text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-ink-subtle hover:text-ink cursor-pointer"
                  aria-label="Hapus kata kunci fitur"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Directory List */}
        {filteredItems.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <p className="text-sm font-medium text-ink">
              Tidak ada fitur yang cocok dengan pencarian &ldquo;{searchQuery}&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedGroup('all');
                setOnlyLatest(false);
              }}
              className="text-xs font-semibold text-brand-ink hover:underline cursor-pointer"
            >
              Tampilkan seluruh {catalog.items.length} fitur
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            {filteredItems.map((feature: FeatureCatalogItem, idx) => {
              const isExpanded = expandedId === feature.id;
              const FeatureIcon = getFeatureIcon(feature);
              return (
                <div
                  key={feature.id}
                  className={`rounded-xl border transition-colors ${
                    isExpanded
                      ? 'bg-brand-soft/30 border-brand/35'
                      : 'bg-surface border-line-subtle hover:border-line hover:bg-surface-hover/50'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedId(isExpanded ? '' : feature.id)}
                    className="w-full text-left p-4 sm:p-5 flex items-start gap-3.5 cursor-pointer"
                  >
                    <span
                      className={`w-10 h-10 rounded-lg inline-flex items-center justify-center shrink-0 border transition-colors mt-0.5 ${
                        isExpanded
                          ? 'bg-brand text-white border-brand'
                          : 'bg-surface-muted text-brand border-line-subtle'
                      }`}
                      aria-hidden="true"
                    >
                      <FeatureIcon className="w-4.5 h-4.5" />
                    </span>

                    <div className="space-y-1.5 min-w-0 flex-1">
                      {/* Zero-pill unboxed metadata */}
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink-subtle">
                        <span className="font-mono font-semibold text-ink-muted tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{feature.groupLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{feature.addedVersion}</span>
                        {feature.isNewUpdate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-brand-ink">Terbaru</span>
                          </>
                        )}
                      </div>

                      <h3 className="text-sm sm:text-base font-semibold text-ink leading-snug">
                        {feature.name}
                      </h3>

                      <p className="text-xs text-ink-muted leading-relaxed">{feature.summary}</p>
                    </div>

                    <span className="mt-1 p-1 text-ink-subtle shrink-0" aria-hidden="true">
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-brand" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-2 border-t border-line-subtle space-y-3">
                      <ul className="space-y-2">
                        {feature.highlights.map((bullet) => (
                          <li
                            key={bullet}
                            className="flex items-start gap-2 text-xs text-ink leading-relaxed"
                          >
                            <Check
                              className="w-3.5 h-3.5 text-brand shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-subtle">
                        <span>Diperbarui {formatShortDate(feature.updatedDate)}</span>
                        <button
                          type="button"
                          onClick={onStartLogin}
                          disabled={signingIn}
                          className="font-semibold text-brand-ink hover:underline cursor-pointer"
                        >
                          Buka Fitur Ini di Aplikasi
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Recent Release Log Strip */}
        <div className="pt-5 border-t border-line-subtle space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink">
              <History className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
              <span>Riwayat Rilis &amp; Penambahan Fitur Terbaru</span>
            </div>
            <span className="text-xs text-ink-subtle font-mono tabular-nums">
              Total {catalog.items.length} modul tercatat
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {catalog.recentUpdates.map((rel) => (
              <div
                key={rel.id}
                className="rounded-lg bg-surface-hover border border-line-subtle p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-ink-subtle">
                  <span className="font-semibold text-brand-ink">{rel.version}</span>
                  <span>{formatShortDate(rel.date)}</span>
                </div>
                <p className="text-xs font-semibold text-ink leading-snug line-clamp-2">
                  {rel.title}
                </p>
                <p className="text-[11px] text-ink-muted leading-relaxed line-clamp-2">
                  {rel.summary}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
