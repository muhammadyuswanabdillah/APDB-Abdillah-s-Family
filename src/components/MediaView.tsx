import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  BookmarkPlus,
  Check,
  Disc3,
  ExternalLink,
  Film,
  FolderOpen,
  Gamepad2,
  Loader2,
  Music,
  Pause,
  Play,
  Plus,
  Radio,
  Search,
  SkipBack,
  SkipForward,
  Square,
  Trash2,
  Tv,
  Upload,
  Video,
  Volume2,
  VolumeX,
  X,
  ListPlus,
  ListVideo,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import { AudioEqualizerPanel } from './AudioEqualizerPanel';
import { DeviceMediaPlayer } from './DeviceMediaPlayer';
import { FamilyFunHub } from './FamilyFunHub';
import { SleepTimerBar } from './SleepTimerBar';
import {
  buildYouTubeEmbedUrl,
  buildYouTubeExternalUrl,
  BUILTIN_STREAMING_LINKS,
  fetchYouTubeOEmbedMeta,
  getCustomStreamingLinks,
  parseM3uPlaylist,
  parseYouTubeChannelId,
  parseYouTubePlaylistId,
  parseYouTubeVideoId,
  resolveInAppPlayback,
  sanitizeExternalHttpUrl,
  saveCustomStreamingLinks,
} from '../lib/mediaData';
import {
  AudioEqualizerSettings,
  DeviceMediaItem,
  DeviceMediaKind,
  MediaTabKind,
  MusicTrack,
  RadioStation,
  StreamingCategory,
  StreamingLinkItem,
  YouTubeItem,
} from '../types/finance';

export interface ActiveAudioState {
  sourceKind: 'music' | 'radio' | null;
  track: MusicTrack | null;
  station: RadioStation | null;
  isPlaying: boolean;
  buffering: boolean;
  error: string | null;
  volume: number;
  muted: boolean;
  elapsedSec: number;
}

export interface DeviceMediaBackgroundState {
  isPlaying: boolean;
  activeTitle: string | null;
  activeKind: DeviceMediaKind | null;
  count: number;
}

export interface DeviceMediaController {
  togglePlayPause: () => void;
  stop: () => void;
  next: () => void;
  prev: () => void;
}

export interface SleepTimerStateProp {
  activeDurationMin: number | null;
  remainingSec: number;
  isActive: boolean;
  finishedNotice: boolean;
  stopSignal: number;
}

interface MediaViewProps {
  audioState: ActiveAudioState;
  musicTracks: MusicTrack[];
  radioStations: RadioStation[];
  youtubeItems: YouTubeItem[];
  activeYoutubeId: string;
  eqSettings: AudioEqualizerSettings;
  onChangeEqSettings: (next: AudioEqualizerSettings) => void;
  getAmbientFrequencyData: (target: Uint8Array) => boolean;
  sleepTimer: SleepTimerStateProp;
  onStartSleepTimer: (minutes: number) => void;
  onExtendSleepTimer: (extraMinutes: number) => void;
  onCancelSleepTimer: () => void;
  onDismissSleepFinished: () => void;
  onPlayTrack: (track: MusicTrack) => void;
  onPlayStation: (station: RadioStation) => void;
  onTogglePlayPause: () => void;
  onStopAudio: () => void;
  onNextTrack: () => void;
  onPrevTrack: () => void;
  onChangeVolume: (vol: number) => void;
  onToggleMute: () => void;
  onAddMusicTrack: (track: MusicTrack) => void;
  onDeleteMusicTrack: (id: string) => void;
  onAddRadioStation: (station: RadioStation) => void;
  onDeleteRadioStation: (id: string) => void;
  onSelectYoutube: (videoId: string) => void;
  onAddYoutubeItem: (item: YouTubeItem) => void;
  onDeleteYoutubeItem: (id: string) => void;
  onDeviceMediaStateChange?: (state: DeviceMediaBackgroundState) => void;
  onRegisterDeviceMediaController?: (controller: DeviceMediaController | null) => void;
}

function formatSeconds(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function MediaView({
  audioState,
  musicTracks,
  radioStations,
  youtubeItems,
  activeYoutubeId,
  eqSettings,
  onChangeEqSettings,
  getAmbientFrequencyData,
  sleepTimer,
  onStartSleepTimer,
  onExtendSleepTimer,
  onCancelSleepTimer,
  onDismissSleepFinished,
  onPlayTrack,
  onPlayStation,
  onTogglePlayPause,
  onStopAudio,
  onNextTrack,
  onPrevTrack,
  onChangeVolume,
  onToggleMute,
  onAddMusicTrack,
  onDeleteMusicTrack,
  onAddRadioStation,
  onDeleteRadioStation,
  onSelectYoutube,
  onAddYoutubeItem,
  onDeleteYoutubeItem,
  onDeviceMediaStateChange,
  onRegisterDeviceMediaController,
}: MediaViewProps) {
  const [subTab, setSubTab] = useState<MediaTabKind>('device');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Local device music & video queue
  const [deviceItems, setDeviceItems] = useState<DeviceMediaItem[]>([]);
  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);
  const deviceItemsRef = useRef<DeviceMediaItem[]>([]);
  deviceItemsRef.current = deviceItems;

  useEffect(() => {
    return () => {
      deviceItemsRef.current.forEach((item) => {
        if (item.objectUrl.startsWith('blob:')) {
          URL.revokeObjectURL(item.objectUrl);
        }
      });
    };
  }, []);

  const handleAddDeviceItems = useCallback((newItems: DeviceMediaItem[]) => {
    setDeviceItems((prev) => [...prev, ...newItems]);
  }, []);

  const handleRemoveDeviceItem = useCallback((id: string) => {
    setDeviceItems((prev) => {
      const target = prev.find((it) => it.id === id);
      if (target && target.objectUrl.startsWith('blob:')) {
        URL.revokeObjectURL(target.objectUrl);
      }
      const next = prev.filter((it) => it.id !== id);
      setActiveDeviceId((curr) => (curr === id ? next[0]?.id ?? null : curr));
      return next;
    });
  }, []);

  const handleClearDeviceItems = useCallback(() => {
    setDeviceItems((prev) => {
      prev.forEach((item) => {
        if (item.objectUrl.startsWith('blob:')) {
          URL.revokeObjectURL(item.objectUrl);
        }
      });
      return [];
    });
    setActiveDeviceId(null);
  }, []);

  const handleUpdateDeviceDuration = useCallback((id: string, durationSec: number) => {
    setDeviceItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, durationSec } : it)),
    );
  }, []);

  const [deviceAudioPlaying, setDeviceAudioPlaying] = useState(false);
  const [deviceMeta, setDeviceMeta] = useState<{
    title: string | null;
    kind: DeviceMediaKind | null;
    count: number;
  }>({ title: null, kind: null, count: 0 });
  const deviceAnalyserGetterRef = useRef<((target: Uint8Array) => boolean) | null>(null);

  useEffect(() => {
    onDeviceMediaStateChange?.({
      isPlaying: deviceAudioPlaying,
      activeTitle: deviceMeta.title,
      activeKind: deviceMeta.kind,
      count: deviceMeta.count,
    });
  }, [deviceAudioPlaying, deviceMeta.title, deviceMeta.kind, deviceMeta.count, onDeviceMediaStateChange]);

  const handleRegisterDeviceAnalyser = useCallback(
    (getter: ((target: Uint8Array) => boolean) | null) => {
      deviceAnalyserGetterRef.current = getter;
    },
    [],
  );

  const getActiveFrequencyData = useCallback(
    (target: Uint8Array) => {
      if (deviceAudioPlaying && deviceAnalyserGetterRef.current) {
        return deviceAnalyserGetterRef.current(target);
      }
      if (audioState.isPlaying) {
        return getAmbientFrequencyData(target);
      }
      return false;
    },
    [deviceAudioPlaying, audioState.isPlaying, getAmbientFrequencyData],
  );

  // Add music URL form
  const [showAddMusic, setShowAddMusic] = useState(false);
  const [musicTitle, setMusicTitle] = useState('');
  const [musicArtist, setMusicArtist] = useState('');
  const [musicUrl, setMusicUrl] = useState('');

  // Add radio station form
  const [showAddRadio, setShowAddRadio] = useState(false);
  const [radioName, setRadioName] = useState('');
  const [radioGenre, setRadioGenre] = useState('');
  const [radioUrl, setRadioUrl] = useState('');

  // YouTube input & playlist form
  const [ytInput, setYtInput] = useState('');
  const [ytTitle, setYtTitle] = useState('');
  const [ytChannel, setYtChannel] = useState('');
  const [ytError, setYtError] = useState<string | null>(null);
  const [ytNotice, setYtNotice] = useState<string | null>(null);
  const [ytSaving, setYtSaving] = useState(false);
  const [ytQueueSequential, setYtQueueSequential] = useState(true);

  // TV & Film Gratis states
  const [customStreamingLinks, setCustomStreamingLinks] = useState<StreamingLinkItem[]>(() =>
    getCustomStreamingLinks(),
  );
  const [streamFilterCat, setStreamFilterCat] = useState<'all' | StreamingCategory>('all');
  const [streamSearch, setStreamSearch] = useState('');
  const [activeEmbeddedStream, setActiveEmbeddedStream] = useState<StreamingLinkItem | null>(null);
  const [showAddStream, setShowAddStream] = useState(false);
  const [streamTitle, setStreamTitle] = useState('');
  const [streamProvider, setStreamProvider] = useState('');
  const [streamCategory, setStreamCategory] = useState<StreamingCategory>('tv_indonesia');
  const [streamUrl, setStreamUrl] = useState('');
  const [streamDesc, setStreamDesc] = useState('');
  const [streamFormError, setStreamFormError] = useState<string | null>(null);
  const [hlsError, setHlsError] = useState<string | null>(null);
  const [loadingPublicM3u, setLoadingPublicM3u] = useState(false);
  const [m3uFeedback, setM3uFeedback] = useState<string | null>(null);
  const [catalogCollection, setCatalogCollection] = useState<
    'all' | 'feature_films' | 'animationandcartoons' | 'comedy_films' | 'SciFi_Horror' | 'classic_tv'
  >('all');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogItems, setCatalogItems] = useState<StreamingLinkItem[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogLoadedOnce, setCatalogLoadedOnce] = useState(false);
  const videoPlayerRef = useRef<HTMLVideoElement | null>(null);
  const m3uFileInputRef = useRef<HTMLInputElement | null>(null);
  const playerBoxRef = useRef<HTMLDivElement | null>(null);

  const activePlayback = useMemo(
    () => (activeEmbeddedStream ? resolveInAppPlayback(activeEmbeddedStream) : null),
    [activeEmbeddedStream],
  );

  useEffect(() => {
    setHlsError(null);
    if (!activePlayback || activePlayback.kind !== 'hls') return;
    const videoEl = videoPlayerRef.current;
    if (!videoEl) return;

    let hlsInstance: Hls | null = null;
    if (Hls.isSupported()) {
      hlsInstance = new Hls({ enableWorker: true });
      hlsInstance.loadSource(activePlayback.src);
      hlsInstance.attachMedia(videoEl);
      hlsInstance.on(Hls.Events.MANIFEST_PARSED, () => {
        void videoEl.play().catch(() => {
          // autoplay may require click on native controls
        });
      });
      hlsInstance.on(Hls.Events.ERROR, (_evt, data) => {
        if (data.fatal) {
          setHlsError(
            'Siaran langsung (.m3u8) tidak merespons atau dibatasi CORS oleh server sumber.',
          );
        }
      });
    } else if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
      videoEl.src = activePlayback.src;
      void videoEl.play().catch(() => {
        // ignore autoplay block
      });
    } else {
      setHlsError('Browser Anda belum mendukung pemutaran HLS langsung.');
    }

    return () => {
      if (hlsInstance) {
        hlsInstance.destroy();
      }
      videoEl.removeAttribute('src');
      videoEl.load();
    };
  }, [activePlayback]);

  const allStreamingLinks = useMemo(
    () => [...customStreamingLinks, ...BUILTIN_STREAMING_LINKS],
    [customStreamingLinks],
  );

  const filteredStreamingLinks = useMemo(() => {
    const q = streamSearch.trim().toLowerCase();
    return allStreamingLinks.filter((item) => {
      if (streamFilterCat !== 'all' && item.category !== streamFilterCat) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.provider.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [allStreamingLinks, streamFilterCat, streamSearch]);

  const activeYouTubeItem =
    youtubeItems.find((y) => y.videoId === activeYoutubeId) || youtubeItems[0] || null;

  function handleLocalFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      const objectUrl = URL.createObjectURL(file);
      const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
      const newTrack: MusicTrack = {
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: cleanTitle,
        artist: 'File Lokal Perangkat',
        durationLabel: 'Audio Lokal',
        mode: 'audio',
        audioUrl: objectUrl,
        isCustom: true,
      };
      onAddMusicTrack(newTrack);
      onPlayTrack(newTrack);
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleSubmitMusicUrl(e: React.FormEvent) {
    e.preventDefault();
    if (!musicTitle.trim() || !musicUrl.trim()) return;
    const track: MusicTrack = {
      id: `url-${Date.now()}`,
      title: musicTitle.trim(),
      artist: musicArtist.trim() || 'Tautan Audio',
      durationLabel: 'Stream Audio',
      mode: 'audio',
      audioUrl: musicUrl.trim(),
      isCustom: true,
    };
    onAddMusicTrack(track);
    onPlayTrack(track);
    setMusicTitle('');
    setMusicArtist('');
    setMusicUrl('');
    setShowAddMusic(false);
  }

  function handleSubmitRadio(e: React.FormEvent) {
    e.preventDefault();
    if (!radioName.trim() || !radioUrl.trim()) return;
    const station: RadioStation = {
      id: `radio-custom-${Date.now()}`,
      name: radioName.trim(),
      genre: radioGenre.trim() || 'Radio Keluarga',
      country: 'Kustom',
      streamUrl: radioUrl.trim(),
      description: 'Stasiun radio streaming tambahan milik keluarga.',
      isCustom: true,
    };
    onAddRadioStation(station);
    onPlayStation(station);
    setRadioName('');
    setRadioGenre('');
    setRadioUrl('');
    setShowAddRadio(false);
  }

  async function submitYoutubeLinks(playImmediately: boolean) {
    setYtError(null);
    setYtNotice(null);

    const rawTokens = ytInput
      .split(/[\n,\s]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    if (rawTokens.length === 0) {
      setYtError('Masukkan tautan YouTube, link playlist, atau ID video terlebih dahulu.');
      return;
    }

    const parsedEntries: Array<{
      raw: string;
      videoId: string;
      playlistId?: string;
      channelId?: string;
      canonicalUrl: string;
    }> = [];

    for (const token of rawTokens) {
      const vid = parseYouTubeVideoId(token);
      const plId = parseYouTubePlaylistId(token);
      const chId = parseYouTubeChannelId(token);

      if (vid) {
        parsedEntries.push({
          raw: token,
          videoId: vid,
          playlistId: plId || undefined,
          canonicalUrl: plId
            ? `https://www.youtube.com/watch?v=${vid}&list=${plId}`
            : `https://www.youtube.com/watch?v=${vid}`,
        });
      } else if (plId) {
        parsedEntries.push({
          raw: token,
          videoId: `pl:${plId}`,
          playlistId: plId,
          canonicalUrl: `https://www.youtube.com/playlist?list=${plId}`,
        });
      } else if (chId) {
        parsedEntries.push({
          raw: token,
          videoId: `ch:${chId}`,
          channelId: chId,
          canonicalUrl: `https://www.youtube.com/channel/${chId}`,
        });
      }
    }

    if (parsedEntries.length === 0) {
      setYtError(
        'Tautan atau ID YouTube tidak dikenali. Contoh: https://youtu.be/jfKfPfyJRdk atau https://youtube.com/playlist?list=...',
      );
      return;
    }

    if (playImmediately && audioState.isPlaying) {
      onStopAudio();
    }

    setYtSaving(true);
    let addedCount = 0;
    let firstTargetId = parsedEntries[0].videoId;

    try {
      for (let i = 0; i < parsedEntries.length; i += 1) {
        const entry = parsedEntries[i];
        const existing = youtubeItems.find((item) => item.videoId === entry.videoId);
        if (existing) {
          if (i === 0) firstTargetId = existing.videoId;
          continue;
        }

        let resolvedTitle = parsedEntries.length === 1 ? ytTitle.trim() : '';
        let resolvedChannel = parsedEntries.length === 1 ? ytChannel.trim() : '';

        if (!resolvedTitle || !resolvedChannel) {
          const meta = await fetchYouTubeOEmbedMeta(entry.canonicalUrl);
          if (meta) {
            if (!resolvedTitle && meta.title) resolvedTitle = meta.title;
            if (!resolvedChannel && meta.author_name) resolvedChannel = meta.author_name;
          }
        }

        const fallbackTitle = entry.playlistId
          ? `Playlist YouTube (${entry.playlistId.slice(0, 10)})`
          : entry.channelId
            ? `Channel YouTube`
            : `Video YouTube (${entry.videoId})`;

        onAddYoutubeItem({
          id: `yt-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          title: resolvedTitle || fallbackTitle,
          channel: resolvedChannel || 'Playlist Keluarga',
          urlOrId: entry.raw,
          videoId: entry.videoId,
          playlistId: entry.playlistId,
          channelId: entry.channelId,
          category: entry.playlistId ? 'Playlist YouTube' : 'Tersimpan di Playlist',
          isCustom: true,
        });
        addedCount += 1;
      }

      if (playImmediately) {
        onSelectYoutube(firstTargetId);
      }

      setYtInput('');
      setYtTitle('');
      setYtChannel('');
      setYtNotice(
        addedCount > 0
          ? `${addedCount} tautan YouTube berhasil disimpan ke Playlist.`
          : 'Tautan tersebut sudah tersimpan di Playlist YouTube Anda.',
      );
    } finally {
      setYtSaving(false);
    }
  }

  function handlePlayOrSaveYoutube(e: React.FormEvent) {
    e.preventDefault();
    void submitYoutubeLinks(true);
  }

  function handleStepYoutubePlaylist(delta: -1 | 1) {
    if (youtubeItems.length === 0) return;
    const currentIdx = youtubeItems.findIndex((y) => y.videoId === activeYouTubeItem?.videoId);
    const nextIdx =
      currentIdx < 0
        ? 0
        : (currentIdx + delta + youtubeItems.length) % youtubeItems.length;
    if (audioState.isPlaying) onStopAudio();
    onSelectYoutube(youtubeItems[nextIdx].videoId);
  }

  function handleSubmitCustomStream(e: React.FormEvent) {
    e.preventDefault();
    setStreamFormError(null);
    const safeUrl = sanitizeExternalHttpUrl(streamUrl);
    if (!streamTitle.trim() || !safeUrl) {
      setStreamFormError('Masukkan judul dan URL web valid diawali https://');
      return;
    }
    const ytVid = parseYouTubeVideoId(safeUrl) || undefined;
    const newItem: StreamingLinkItem = {
      id: `stream-custom-${Date.now()}`,
      title: streamTitle.trim(),
      provider: streamProvider.trim() || 'Tautan Keluarga',
      category: streamCategory,
      region: 'Kustom',
      url: safeUrl,
      description:
        streamDesc.trim() || 'Tautan streaming TV / film gratis yang ditambahkan keluarga.',
      youtubeVideoId: ytVid,
      isCustom: true,
    };
    setCustomStreamingLinks((prev) => {
      const next = [newItem, ...prev];
      saveCustomStreamingLinks(next);
      return next;
    });
    setStreamTitle('');
    setStreamProvider('');
    setStreamUrl('');
    setStreamDesc('');
    setShowAddStream(false);
  }

  function handleDeleteCustomStream(id: string) {
    setCustomStreamingLinks((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveCustomStreamingLinks(next);
      return next;
    });
    if (activeEmbeddedStream?.id === id) {
      setActiveEmbeddedStream(null);
    }
  }

  function mergeM3uChannels(parsedItems: StreamingLinkItem[], sourceLabel: string) {
    if (parsedItems.length === 0) {
      setM3uFeedback(`Tidak ditemukan stream HTTPS (.m3u8) yang valid dari ${sourceLabel}.`);
      return;
    }
    let addedCount = 0;
    setCustomStreamingLinks((prev) => {
      const existingUrls = new Set(prev.map((x) => x.url));
      const fresh = parsedItems.filter((x) => !existingUrls.has(x.url));
      addedCount = fresh.length;
      const next = [...fresh, ...prev];
      saveCustomStreamingLinks(next);
      return next;
    });
    setM3uFeedback(
      addedCount > 0
        ? `${addedCount} saluran TV streaming langsung dari ${sourceLabel} berhasil dimuat ke pemutar internal.`
        : `Seluruh saluran dari ${sourceLabel} sudah ada di daftar Anda.`,
    );
    setStreamFilterCat('tv_indonesia');
  }

  async function handleLoadIndonesianPublicM3u() {
    setLoadingPublicM3u(true);
    setM3uFeedback(null);
    try {
      const res = await fetch('https://iptv-org.github.io/iptv/countries/id.m3u');
      if (!res.ok) throw new Error('Gagal mengunduh daftar saluran publik.');
      const text = await res.text();
      const parsed = parseM3uPlaylist(text, 60);
      mergeM3uChannels(parsed, 'TV Publik Indonesia (IPTV-Org)');
    } catch {
      setM3uFeedback(
        'Gagal memuat daftar TV publik otomatis. Anda tetap bisa mengunggah file .m3u atau menempel URL .m3u8 langsung.',
      );
    } finally {
      setLoadingPublicM3u(false);
    }
  }

  function handleLocalM3uUpload(files: FileList | null) {
    if (!files || files.length === 0) return;
    const file = files[0];
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseM3uPlaylist(content, 80);
      mergeM3uChannels(parsed, file.name);
    };
    reader.readAsText(file);
    if (m3uFileInputRef.current) {
      m3uFileInputRef.current.value = '';
    }
  }

  async function fetchFreeMoviesCatalog(
    nextCollection = catalogCollection,
    nextQuery = catalogQuery,
  ) {
    const token = await auth.currentUser?.getIdToken();
    if (!token) {
      setCatalogError('Sesi login tidak valid. Silakan masuk ulang.');
      return;
    }
    setCatalogLoading(true);
    setCatalogError(null);
    setCatalogLoadedOnce(true);
    try {
      const params = new URLSearchParams({
        collection: nextCollection,
        q: nextQuery.trim(),
      });
      const res = await fetch(`/api/free-movies?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as { items?: StreamingLinkItem[]; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memuat katalog film gratis.');
      }
      setCatalogItems(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      setCatalogError(
        err instanceof Error ? err.message : 'Gagal menghubungi layanan katalog film gratis.',
      );
    } finally {
      setCatalogLoading(false);
    }
  }

  function handlePlayInApp(item: StreamingLinkItem) {
    if (audioState.isPlaying) onStopAudio();
    setActiveEmbeddedStream(item);
    setTimeout(() => {
      playerBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  }

  function handleBookmarkCatalogMovie(item: StreamingLinkItem) {
    setCustomStreamingLinks((prev) => {
      if (prev.some((x) => x.url === item.url)) return prev;
      const saved: StreamingLinkItem = { ...item, isCustom: true };
      const next = [saved, ...prev];
      saveCustomStreamingLinks(next);
      return next;
    });
  }

  const currentlyPlayingTitle =
    audioState.sourceKind === 'music'
      ? audioState.track?.title
      : audioState.sourceKind === 'radio'
        ? audioState.station?.name
        : null;

  const currentlyPlayingSub =
    audioState.sourceKind === 'music'
      ? audioState.track?.artist
      : audioState.sourceKind === 'radio'
        ? `${audioState.station?.genre} · ${audioState.station?.country}`
        : null;

  return (
    <div className="space-y-6">
      {/* Top Player Header & Active Audio Deck */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
        <div
          className={`flex flex-col xl:flex-row xl:items-center justify-between gap-4 ${
            subTab !== 'device' || audioState.sourceKind !== null
              ? 'border-b border-line-subtle pb-4'
              : ''
          }`}
        >
          <div className="space-y-1 min-w-0 flex-1">
            <h2 className="text-base font-semibold text-ink">
              Pemutar Musik, Video Perangkat, Radio, YouTube & TV/Film
            </h2>
            <p className="text-xs sm:text-sm text-ink-muted">
              Putar file musik dan video langsung dari perangkat Anda, atau nikmati radio online, YouTube, dan TV keluarga.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:inline-flex sm:flex-nowrap items-center gap-1 p-1 bg-surface-muted rounded-lg self-start xl:self-auto shrink-0 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setSubTab('device')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subTab === 'device' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Perangkat</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('music')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subTab === 'music' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Music className="w-3.5 h-3.5 shrink-0" />
              <span>Musik</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('radio')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subTab === 'radio' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Radio className="w-3.5 h-3.5 shrink-0" />
              <span>Radio</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('youtube')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subTab === 'youtube' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Video className="w-3.5 h-3.5 shrink-0" />
              <span>YouTube</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('tv_film')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subTab === 'tv_film' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Tv className="w-3.5 h-3.5 shrink-0" />
              <span>TV & Film</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('fun')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subTab === 'fun' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
              <span>Seru & Game</span>
            </button>
          </div>
        </div>

        {/* Now Playing Console */}
        {((subTab !== 'device' && subTab !== 'fun') || audioState.sourceKind !== null) && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-surface-hover border border-line rounded-xl p-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-lg bg-brand-soft text-brand flex items-center justify-center shrink-0">
              {audioState.sourceKind === 'radio' ? (
                <Radio className="w-5 h-5" />
              ) : (
                <Disc3 className={`w-5 h-5 ${audioState.isPlaying ? 'animate-spin' : ''}`} />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink truncate">
                {currentlyPlayingTitle || 'Belum ada audio yang diputar'}
              </p>
              <p className="text-xs text-ink-subtle truncate">
                {audioState.buffering
                  ? 'Menghubungkan siaran audio...'
                  : currentlyPlayingSub || 'Pilih musik atau stasiun radio di bawah untuk memulai'}
                {audioState.isPlaying && audioState.elapsedSec > 0
                  ? ` · ${formatSeconds(audioState.elapsedSec)}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between md:justify-end gap-3">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onPrevTrack}
                disabled={audioState.sourceKind !== 'music'}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-line bg-surface text-ink-muted hover:text-ink disabled:opacity-40 transition-colors"
                aria-label="Lagu sebelumnya"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!audioState.sourceKind && musicTracks[0]) {
                    onPlayTrack(musicTracks[0]);
                  } else {
                    onTogglePlayPause();
                  }
                }}
                className="min-h-[40px] px-4 inline-flex items-center gap-1.5 rounded-lg bg-brand hover:bg-brand-hover text-white text-xs font-semibold transition-colors"
                aria-label={audioState.isPlaying ? 'Jeda audio' : 'Putar audio'}
              >
                {audioState.isPlaying ? (
                  <>
                    <Pause className="w-4 h-4" />
                    <span>Jeda</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>Putar</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onNextTrack}
                disabled={audioState.sourceKind !== 'music'}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-line bg-surface text-ink-muted hover:text-ink disabled:opacity-40 transition-colors"
                aria-label="Lagu berikutnya"
              >
                <SkipForward className="w-4 h-4" />
              </button>
              {audioState.sourceKind && (
                <button
                  type="button"
                  onClick={onStopAudio}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-line bg-surface text-ink-muted hover:text-red-600 dark:hover:text-red-400 transition-colors"
                  aria-label="Hentikan audio"
                  title="Hentikan"
                >
                  <Square className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleMute}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-ink-muted hover:text-ink rounded-lg transition-colors"
                aria-label={audioState.muted ? 'Bunyikan suara' : 'Bisukan suara'}
              >
                {audioState.muted || audioState.volume === 0 ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={audioState.muted ? 0 : audioState.volume}
                onChange={(e) => onChangeVolume(Number(e.target.value))}
                aria-label="Volume audio"
                className="w-24 accent-brand cursor-pointer"
              />
            </div>
          </div>
        </div>
        )}

        {audioState.error && (
          <div
            className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 rounded-lg px-4 py-2.5 text-xs"
            role="alert"
          >
            {audioState.error}
          </div>
        )}

        {(subTab === 'device' || subTab === 'music' || subTab === 'radio' || sleepTimer.isActive || sleepTimer.finishedNotice) && (
          <SleepTimerBar
            activeDurationMin={sleepTimer.activeDurationMin}
            remainingSec={sleepTimer.remainingSec}
            isTimerActive={sleepTimer.isActive}
            finishedNotice={sleepTimer.finishedNotice}
            isAnyAudioPlaying={audioState.isPlaying || deviceAudioPlaying}
            onStartTimer={onStartSleepTimer}
            onExtendTimer={onExtendSleepTimer}
            onCancelTimer={onCancelSleepTimer}
            onDismissFinished={onDismissSleepFinished}
          />
        )}
      </section>

      {/* TAB 0: PEMUTAR MUSIK & VIDEO PERANGKAT */}
      <div className={subTab === 'device' ? 'block space-y-6' : 'hidden'}>
        <DeviceMediaPlayer
          items={deviceItems}
          activeId={activeDeviceId}
          eqSettings={eqSettings}
          onAddItems={handleAddDeviceItems}
          onSelectActive={setActiveDeviceId}
          onRemoveItem={handleRemoveDeviceItem}
          onClearAll={handleClearDeviceItems}
          onUpdateDuration={handleUpdateDeviceDuration}
          onPauseBackgroundAudio={onStopAudio}
          isBackgroundAudioPlaying={audioState.isPlaying}
          onPlaybackStateChange={setDeviceAudioPlaying}
          onActiveItemMetaChange={setDeviceMeta}
          onRegisterAnalyser={handleRegisterDeviceAnalyser}
          onRegisterController={onRegisterDeviceMediaController}
          sleepStopSignal={sleepTimer.stopSignal}
        />
        <AudioEqualizerPanel
          settings={eqSettings}
          onChange={onChangeEqSettings}
          isLiveAudioPlaying={deviceAudioPlaying || audioState.isPlaying}
          getFrequencyData={getActiveFrequencyData}
        />
      </div>

      {(subTab === 'music' || subTab === 'radio') && (
        <AudioEqualizerPanel
          settings={eqSettings}
          onChange={onChangeEqSettings}
          isLiveAudioPlaying={deviceAudioPlaying || audioState.isPlaying}
          getFrequencyData={getActiveFrequencyData}
        />
      )}

      {/* TAB 1: MUSIK */}
      {subTab === 'music' && (
        <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line-subtle pb-4">
            <div>
              <h3 className="text-base font-semibold text-ink">Daftar Putar Musik</h3>
              <p className="text-xs text-ink-subtle mt-0.5">
                Soundscape relaksasi bawaan siap putar, atau unggah lagu MP3/WAV dari perangkat Anda.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                multiple
                onChange={(e) => handleLocalFiles(e.target.files)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-brand" />
                <span>Unggah Audio Lokal</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAddMusic((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAddMusic ? 'Tutup Form' : 'Tambah URL Musik'}</span>
              </button>
            </div>
          </div>

          {showAddMusic && (
            <form
              onSubmit={handleSubmitMusicUrl}
              className="p-4 bg-surface-hover border border-line rounded-xl grid grid-cols-1 sm:grid-cols-3 gap-3"
            >
              <input
                type="text"
                required
                value={musicTitle}
                onChange={(e) => setMusicTitle(e.target.value)}
                placeholder="Judul lagu..."
                className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
              />
              <input
                type="text"
                value={musicArtist}
                onChange={(e) => setMusicArtist(e.target.value)}
                placeholder="Artis / keterangan (opsional)"
                className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
              />
              <div className="flex gap-2">
                <input
                  type="url"
                  required
                  value={musicUrl}
                  onChange={(e) => setMusicUrl(e.target.value)}
                  placeholder="https://.../lagu.mp3"
                  className="flex-1 min-w-0 px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
                />
                <button
                  type="submit"
                  className="px-4 py-2 min-h-[40px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg whitespace-nowrap"
                >
                  Simpan
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-line-subtle">
            {musicTracks.map((track, idx) => {
              const isCurrent =
                audioState.sourceKind === 'music' && audioState.track?.id === track.id;
              const playingThis = isCurrent && audioState.isPlaying;
              return (
                <div
                  key={track.id}
                  className={`py-3 px-2 -mx-2 rounded-lg flex items-center justify-between gap-3 transition-colors ${
                    isCurrent ? 'bg-brand-soft/50' : 'hover:bg-surface-hover'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => (isCurrent ? onTogglePlayPause() : onPlayTrack(track))}
                    className="flex-1 min-w-0 flex items-center gap-3 text-left min-h-[44px]"
                  >
                    <span className="w-8 h-8 rounded-lg border border-line bg-surface flex items-center justify-center text-xs font-mono text-ink-subtle shrink-0">
                      {playingThis ? (
                        <Pause className="w-3.5 h-3.5 text-brand" />
                      ) : isCurrent ? (
                        <Play className="w-3.5 h-3.5 text-brand" />
                      ) : (
                        String(idx + 1).padStart(2, '0')
                      )}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium truncate ${
                          isCurrent ? 'text-brand-ink font-semibold' : 'text-ink'
                        }`}
                      >
                        {track.title}
                      </p>
                      <p className="text-xs text-ink-subtle truncate">
                        {track.artist} · {track.durationLabel}
                      </p>
                    </div>
                  </button>

                  {track.isCustom && (
                    <button
                      type="button"
                      onClick={() => onDeleteMusicTrack(track.id)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors shrink-0"
                      aria-label={`Hapus ${track.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 2: RADIO STREAMING */}
      {subTab === 'radio' && (
        <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line-subtle pb-4">
            <div>
              <h3 className="text-base font-semibold text-ink">Stasiun Radio Streaming</h3>
              <p className="text-xs text-ink-subtle mt-0.5">
                Dengarkan siaran radio langsung atau tambahkan URL streaming HTTPS radio favorit keluarga Anda.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddRadio((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors self-start sm:self-auto whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showAddRadio ? 'Tutup Form' : 'Tambah Stasiun Radio'}</span>
            </button>
          </div>

          {showAddRadio && (
            <form
              onSubmit={handleSubmitRadio}
              className="p-4 bg-surface-hover border border-line rounded-xl grid grid-cols-1 sm:grid-cols-3 gap-3"
            >
              <input
                type="text"
                required
                value={radioName}
                onChange={(e) => setRadioName(e.target.value)}
                placeholder="Nama stasiun (mis. Radio Keluarga)"
                className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
              />
              <input
                type="text"
                value={radioGenre}
                onChange={(e) => setRadioGenre(e.target.value)}
                placeholder="Genre (mis. Pop, Jazz, Berita)"
                className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
              />
              <div className="flex gap-2">
                <input
                  type="url"
                  required
                  value={radioUrl}
                  onChange={(e) => setRadioUrl(e.target.value)}
                  placeholder="https://.../stream"
                  className="flex-1 min-w-0 px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
                />
                <button
                  type="submit"
                  className="px-4 py-2 min-h-[40px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg whitespace-nowrap"
                >
                  Simpan
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {radioStations.map((station) => {
              const isCurrent =
                audioState.sourceKind === 'radio' && audioState.station?.id === station.id;
              const playingThis = isCurrent && audioState.isPlaying;
              return (
                <div
                  key={station.id}
                  className={`p-4 rounded-xl border transition-colors flex flex-col justify-between gap-3 ${
                    isCurrent
                      ? 'border-brand bg-brand-soft/40'
                      : 'border-line bg-surface hover:bg-surface-hover'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-ink truncate">{station.name}</h4>
                        <p className="text-xs text-ink-subtle">
                          {station.genre} · {station.country}
                        </p>
                      </div>
                      {station.isCustom && (
                        <button
                          type="button"
                          onClick={() => onDeleteRadioStation(station.id)}
                          className="p-1.5 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-md"
                          aria-label={`Hapus stasiun ${station.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-ink-muted leading-relaxed">{station.description}</p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-line-subtle">
                    <span className="text-[11px] font-mono text-ink-subtle truncate max-w-[180px]">
                      {playingThis ? 'Sedang mengudara' : isCurrent ? 'Dijeda' : 'Siap diputar'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        isCurrent ? onTogglePlayPause() : onPlayStation(station)
                      }
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-lg transition-colors ${
                        playingThis
                          ? 'bg-brand text-white'
                          : 'bg-surface border border-line text-ink hover:bg-surface-muted'
                      }`}
                    >
                      {playingThis ? (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>Jeda</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          <span>Dengarkan</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 3: YOUTUBE PLAYER */}
      {subTab === 'youtube' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-surface border border-line rounded-xl p-4 sm:p-5 space-y-4">
            {activeYouTubeItem ? (
              <>
                <div className="aspect-video w-full rounded-lg overflow-hidden bg-slate-950 border border-line">
                  <iframe
                    key={`${activeYouTubeItem.videoId}-${ytQueueSequential ? 'q' : 's'}`}
                    src={buildYouTubeEmbedUrl(activeYouTubeItem, youtubeItems, ytQueueSequential)}
                    title={activeYouTubeItem.title}
                    sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full border-0"
                  />
                </div>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-semibold text-ink">
                      {activeYouTubeItem.title}
                    </h3>
                    <p className="text-xs text-ink-subtle mt-0.5">
                      {activeYouTubeItem.channel} · {activeYouTubeItem.category}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleStepYoutubePlaylist(-1)}
                      disabled={youtubeItems.length <= 1}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-line bg-surface hover:bg-surface-hover text-ink-muted hover:text-ink disabled:opacity-40 transition-colors"
                      aria-label="Video playlist sebelumnya"
                      title="Sebelumnya"
                    >
                      <SkipBack className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStepYoutubePlaylist(1)}
                      disabled={youtubeItems.length <= 1}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-line bg-surface hover:bg-surface-hover text-ink-muted hover:text-ink disabled:opacity-40 transition-colors"
                      aria-label="Video playlist berikutnya"
                      title="Berikutnya"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setYtQueueSequential((v) => !v)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium rounded-lg border transition-colors ${
                        ytQueueSequential
                          ? 'bg-brand-soft text-brand-ink border-brand/30'
                          : 'bg-surface text-ink-muted border-line hover:bg-surface-hover'
                      }`}
                      title="Putar otomatis berurutan sesuai daftar playlist"
                    >
                      <ListVideo className="w-3.5 h-3.5 shrink-0" />
                      <span>{ytQueueSequential ? 'Putar Berurutan: Aktif' : 'Putar Berurutan: Mati'}</span>
                    </button>
                    <a
                      href={buildYouTubeExternalUrl(activeYouTubeItem)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Buka di YouTube</span>
                    </a>
                  </div>
                </div>
              </>
            ) : (
              <div className="py-16 text-center text-sm text-ink-subtle">
                Tempelkan tautan YouTube di sebelah kanan untuk memulai pemutaran dan menyimpannya ke playlist.
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-surface border border-line rounded-xl p-5 space-y-5">
            <form onSubmit={handlePlayOrSaveYoutube} className="space-y-3 border-b border-line-subtle pb-4">
              <div>
                <h3 className="text-sm font-semibold text-ink">Tambah Link YouTube ke Playlist</h3>
                <p className="text-[11px] text-ink-subtle mt-0.5">
                  Mendukung tautan video, Shorts, playlist YouTube, atau banyak tautan sekaligus (pisahkan baris). Semua tautan otomatis tersimpan di perangkat.
                </p>
              </div>
              <textarea
                rows={2}
                required
                value={ytInput}
                onChange={(e) => setYtInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !ytInput.includes('\n')) {
                    e.preventDefault();
                    void submitYoutubeLinks(true);
                  }
                }}
                placeholder="Tempel URL video / playlist YouTube atau ID Video..."
                className="w-full px-3 py-2 text-xs text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand resize-y"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={ytTitle}
                  onChange={(e) => setYtTitle(e.target.value)}
                  placeholder="Judul (otomatis jika kosong)"
                  className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
                />
                <input
                  type="text"
                  value={ytChannel}
                  onChange={(e) => setYtChannel(e.target.value)}
                  placeholder="Channel (otomatis jika kosong)"
                  className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
                />
              </div>
              {ytError && (
                <p className="text-xs text-red-600 dark:text-red-400" role="alert">
                  {ytError}
                </p>
              )}
              {ytNotice && (
                <p className="text-xs text-emerald-700 dark:text-emerald-400" role="status">
                  {ytNotice}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="submit"
                  disabled={ytSaving}
                  className="w-full px-3.5 py-2.5 min-h-[42px] inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors disabled:opacity-60"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{ytSaving ? 'Menyimpan...' : 'Simpan & Putar'}</span>
                </button>
                <button
                  type="button"
                  disabled={ytSaving}
                  onClick={() => void submitYoutubeLinks(false)}
                  className="w-full px-3.5 py-2.5 min-h-[42px] inline-flex items-center justify-center gap-1.5 text-xs font-medium text-ink bg-surface-muted hover:bg-surface-hover border border-line rounded-lg transition-colors disabled:opacity-60"
                >
                  <ListPlus className="w-3.5 h-3.5 text-brand" />
                  <span>Simpan ke Playlist</span>
                </button>
              </div>
            </form>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-ink-muted">
                  Playlist YouTube Tersimpan
                </p>
                <span className="text-[11px] font-mono tabular-nums text-ink-subtle">
                  {youtubeItems.length} item
                </span>
              </div>
              <div className="divide-y divide-line-subtle max-h-[380px] overflow-y-auto pr-1">
                {youtubeItems.map((item) => {
                  const active = activeYouTubeItem?.videoId === item.videoId;
                  return (
                    <div
                      key={item.id}
                      className={`py-2.5 px-2 -mx-2 rounded-lg flex items-center justify-between gap-2 ${
                        active ? 'bg-brand-soft/50' : 'hover:bg-surface-hover'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (audioState.isPlaying) onStopAudio();
                          onSelectYoutube(item.videoId);
                        }}
                        className="flex-1 min-w-0 text-left"
                      >
                        <p
                          className={`text-xs font-semibold truncate ${
                            active ? 'text-brand-ink' : 'text-ink'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="text-[11px] text-ink-subtle truncate">
                          {item.channel} · {item.category}
                          {item.isCustom ? ' · Tersimpan' : ''}
                        </p>
                      </button>
                      {item.isCustom && (
                        <button
                          type="button"
                          onClick={() => onDeleteYoutubeItem(item.id)}
                          className="p-2 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-md shrink-0"
                          aria-label={`Hapus ${item.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 4: TV & FILM STREAMING GRATIS */}
      {subTab === 'tv_film' && (
        <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-line-subtle pb-4">
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-semibold text-ink">
                Pemutar & Tautan TV & Film Gratis
              </h3>
              <p className="text-xs text-ink-subtle mt-0.5">
                Putar film klasik, anime resmi, YouTube Live, dan saluran TV HLS (.m3u8) langsung di aplikasi tanpa pindah situs, atau buka portal TV nasional resmi.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <input
                ref={m3uFileInputRef}
                type="file"
                accept=".m3u,.m3u8,text/plain"
                onChange={(e) => handleLocalM3uUpload(e.target.files)}
                className="hidden"
              />
              <button
                type="button"
                disabled={loadingPublicM3u}
                onClick={() => void handleLoadIndonesianPublicM3u()}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap disabled:opacity-60"
              >
                {loadingPublicM3u ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Tv className="w-3.5 h-3.5" />
                )}
                <span>Muat TV Publik Indonesia (.m3u)</span>
              </button>
              <button
                type="button"
                onClick={() => m3uFileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-brand" />
                <span>Impor .m3u</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setStreamFormError(null);
                  setShowAddStream((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAddStream ? 'Tutup Form' : 'Tambah Link / .m3u8'}</span>
              </button>
            </div>
          </div>

          {m3uFeedback && (
            <p className="text-xs text-ink bg-surface-hover border border-line rounded-lg px-4 py-2.5">
              {m3uFeedback}
            </p>
          )}

          {showAddStream && (
            <form
              onSubmit={handleSubmitCustomStream}
              className="p-4 bg-surface-hover border border-line rounded-xl space-y-3"
            >
              <p className="text-xs text-ink-muted">
                Mendukung URL langsung <span className="font-mono">.m3u8</span> (Live TV HLS),{' '}
                <span className="font-mono">.mp4</span>, tautan <span className="font-mono">archive.org/details/...</span>, atau YouTube Live — semuanya diputar langsung di dalam aplikasi.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={streamTitle}
                  onChange={(e) => setStreamTitle(e.target.value)}
                  placeholder="Nama saluran / judul film..."
                  className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
                />
                <input
                  type="text"
                  value={streamProvider}
                  onChange={(e) => setStreamProvider(e.target.value)}
                  placeholder="Platform (mis. HLS TV, Archive)"
                  className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
                />
                <select
                  value={streamCategory}
                  onChange={(e) => setStreamCategory(e.target.value as StreamingCategory)}
                  className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
                >
                  <option value="tv_indonesia">TV Indonesia</option>
                  <option value="tv_berita_dunia">Berita Dunia</option>
                  <option value="film_gratis">Film Gratis</option>
                  <option value="edukasi_anak">Edukasi & Anak</option>
                  <option value="kustom">Lainnya / Kustom</option>
                </select>
                <input
                  type="url"
                  required
                  value={streamUrl}
                  onChange={(e) => setStreamUrl(e.target.value)}
                  placeholder="https://.../stream.m3u8 atau link video"
                  className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={streamDesc}
                  onChange={(e) => setStreamDesc(e.target.value)}
                  placeholder="Keterangan singkat (opsional)"
                  className="flex-1 px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
                />
                <button
                  type="submit"
                  className="px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg whitespace-nowrap"
                >
                  Simpan Link
                </button>
              </div>
              {streamFormError && (
                <p className="text-xs text-red-600 dark:text-red-400" role="alert">
                  {streamFormError}
                </p>
              )}
            </form>
          )}

          {/* Built-in In-App Video Player (HLS / MP4 / YouTube / Archive.org) */}
          {activeEmbeddedStream && activePlayback && activePlayback.kind !== 'external' && (
            <div ref={playerBoxRef} className="bg-surface-hover border border-line rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink truncate">
                    {activeEmbeddedStream.title}
                  </p>
                  <p className="text-xs text-ink-subtle truncate">
                    {activeEmbeddedStream.provider} · Diputar langsung di aplikasi
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveEmbeddedStream(null)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-ink-muted hover:text-ink border border-line rounded-lg bg-surface shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Tutup Pemutar</span>
                </button>
              </div>

              {activePlayback.kind === 'hls' || activePlayback.kind === 'video' ? (
                <div className="space-y-2">
                  <div className="aspect-video w-full max-w-3xl mx-auto rounded-lg overflow-hidden bg-slate-950 border border-line">
                    <video
                      key={activePlayback.src}
                      ref={videoPlayerRef}
                      src={activePlayback.kind === 'video' ? activePlayback.src : undefined}
                      controls
                      playsInline
                      autoPlay
                      className="w-full h-full"
                    />
                  </div>
                  {hlsError && (
                    <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-lg px-3.5 py-2">
                      <span>{hlsError}</span>
                      {sanitizeExternalHttpUrl(activeEmbeddedStream.url) && (
                        <a
                          href={sanitizeExternalHttpUrl(activeEmbeddedStream.url) || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold underline"
                        >
                          Buka Tautan Asli
                        </a>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="aspect-video w-full max-w-3xl mx-auto rounded-lg overflow-hidden bg-slate-950 border border-line">
                  <iframe
                    key={activePlayback.src}
                    src={activePlayback.src}
                    title={activeEmbeddedStream.title}
                    sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full border-0"
                  />
                </div>
              )}
            </div>
          )}

          {/* Filter & Search Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['all', 'Semua'],
                  ['tv_indonesia', 'TV Indonesia'],
                  ['tv_berita_dunia', 'Berita Dunia'],
                  ['film_gratis', 'Film Gratis'],
                  ['edukasi_anak', 'Edukasi & Anak'],
                  ['kustom', 'Link Kustom'],
                ] as const
              ).map(([catVal, catLabel]) => (
                <button
                  key={catVal}
                  type="button"
                  onClick={() => setStreamFilterCat(catVal)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                    streamFilterCat === catVal
                      ? 'border-brand bg-brand-soft text-brand-ink'
                      : 'border-line text-ink-muted hover:text-ink bg-surface'
                  }`}
                >
                  {catLabel}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-64">
              <Search className="w-3.5 h-3.5 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={streamSearch}
                onChange={(e) => setStreamSearch(e.target.value)}
                placeholder="Cari saluran atau film..."
                className="w-full pl-8 pr-3 py-2 min-h-[38px] text-xs text-ink bg-surface border border-line rounded-lg"
              />
            </div>
          </div>

          {/* Streaming Cards Grid */}
          {filteredStreamingLinks.length === 0 ? (
            <p className="py-8 text-center text-xs text-ink-subtle">
              Tidak ada tautan streaming yang cocok dengan filter saat ini.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredStreamingLinks.map((item) => {
                const safeHref = sanitizeExternalHttpUrl(item.url);
                const playback = resolveInAppPlayback(item);
                const supportsInApp = playback.kind !== 'external';
                const categoryLabel =
                  item.category === 'tv_indonesia'
                    ? 'TV Indonesia'
                    : item.category === 'tv_berita_dunia'
                      ? 'Berita Dunia'
                      : item.category === 'film_gratis'
                        ? 'Film Gratis'
                        : item.category === 'edukasi_anak'
                          ? 'Edukasi & Anak'
                          : 'Kustom';
                const isEmbeddedActive = activeEmbeddedStream?.id === item.id;
                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-xl border flex flex-col justify-between gap-3 transition-colors ${
                      isEmbeddedActive
                        ? 'border-brand bg-brand-soft/40'
                        : 'border-line bg-surface hover:bg-surface-hover'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex items-start gap-2">
                          <span className="w-8 h-8 rounded-lg bg-brand-soft text-brand flex items-center justify-center shrink-0 mt-0.5">
                            {item.category === 'film_gratis' ? (
                              <Film className="w-4 h-4" />
                            ) : (
                              <Tv className="w-4 h-4" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <h4 className="text-sm font-semibold text-ink leading-snug">
                              {item.title}
                            </h4>
                            <p className="text-[11px] text-ink-subtle">
                              {item.provider} · {categoryLabel} ·{' '}
                              {supportsInApp ? 'Putar di Aplikasi' : 'Situs Resmi'}
                            </p>
                          </div>
                        </div>

                        {item.isCustom && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomStream(item.id)}
                            className="p-1.5 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-md shrink-0"
                            aria-label={`Hapus ${item.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-ink-muted leading-relaxed">{item.description}</p>
                    </div>

                    <div className="pt-2.5 border-t border-line-subtle flex flex-wrap items-center gap-2">
                      {supportsInApp && (
                        <button
                          type="button"
                          onClick={() => handlePlayInApp(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>{isEmbeddedActive ? 'Sedang Diputar' : 'Putar di Aplikasi'}</span>
                        </button>
                      )}
                      {safeHref && (
                        <a
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium rounded-lg transition-colors ${
                            supportsInApp
                              ? 'text-ink bg-surface border border-line hover:bg-surface-muted'
                              : 'text-brand-ink bg-brand-soft hover:opacity-90 font-semibold'
                          }`}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>{supportsInApp ? 'Situs Asli' : 'Buka Portal Resmi'}</span>
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Searchable Public-Domain Free Movie Catalog (All playable directly in-app) */}
          <div className="pt-5 border-t border-line-subtle space-y-4">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h4 className="text-sm sm:text-base font-semibold text-ink">
                  Jelajah Film & Kartun Gratis Lainnya (Putar Langsung di Aplikasi)
                </h4>
                <p className="text-xs text-ink-subtle mt-0.5">
                  Cari ribuan film klasik, kartun keluarga, komedi, sci-fi, dan serial TV lawas berstatus domain publik dari Internet Archive — semuanya langsung diputar di pemutar internal.
                </p>
              </div>
              <button
                type="button"
                disabled={catalogLoading}
                onClick={() => void fetchFreeMoviesCatalog(catalogCollection, catalogQuery)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors self-start xl:self-auto whitespace-nowrap disabled:opacity-60"
              >
                {catalogLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Film className="w-3.5 h-3.5" />
                )}
                <span>{catalogLoadedOnce ? 'Muat Ulang Katalog' : 'Muat Katalog Film Gratis'}</span>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void fetchFreeMoviesCatalog(catalogCollection, catalogQuery);
              }}
              className="flex flex-col md:flex-row gap-2.5"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['all', 'Semua Koleksi'],
                    ['feature_films', 'Film Panjang'],
                    ['animationandcartoons', 'Kartun & Animasi'],
                    ['comedy_films', 'Komedi Klasik'],
                    ['SciFi_Horror', 'Sci-Fi & Misteri'],
                    ['classic_tv', 'TV Klasik'],
                  ] as const
                ).map(([colKey, colLabel]) => (
                  <button
                    key={colKey}
                    type="button"
                    onClick={() => {
                      setCatalogCollection(colKey);
                      void fetchFreeMoviesCatalog(colKey, catalogQuery);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                      catalogCollection === colKey
                        ? 'border-brand bg-brand-soft text-brand-ink'
                        : 'border-line text-ink-muted hover:text-ink bg-surface'
                    }`}
                  >
                    {colLabel}
                  </button>
                ))}
              </div>

              <div className="flex flex-1 gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-3.5 h-3.5 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={catalogQuery}
                    onChange={(e) => setCatalogQuery(e.target.value)}
                    placeholder="Cari judul (mis. Chaplin, Popeye, Superman, Sherlock)..."
                    className="w-full pl-8 pr-3 py-2 min-h-[38px] text-xs text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
                <button
                  type="submit"
                  disabled={catalogLoading}
                  className="px-3.5 py-2 min-h-[38px] text-xs font-semibold text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg whitespace-nowrap disabled:opacity-60"
                >
                  Cari
                </button>
              </div>
            </form>

            {catalogError && (
              <p className="text-xs text-red-600 dark:text-red-400" role="alert">
                {catalogError}
              </p>
            )}

            {catalogLoading && (
              <p className="text-xs text-ink-subtle py-4 flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-brand" />
                <span>Mengambil daftar film gratis yang dapat diputar di aplikasi...</span>
              </p>
            )}

            {!catalogLoading && catalogLoadedOnce && catalogItems.length === 0 && !catalogError && (
              <p className="text-xs text-ink-subtle py-4">
                Tidak ada judul film yang cocok dengan kata kunci tersebut. Coba kata kunci bahasa Inggris seperti "comedy", "cartoon", atau "adventure".
              </p>
            )}

            {!catalogLoading && catalogItems.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {catalogItems.map((movie) => {
                  const isPlaying = activeEmbeddedStream?.id === movie.id;
                  const isSaved = customStreamingLinks.some((x) => x.url === movie.url);
                  return (
                    <div
                      key={movie.id}
                      className={`p-4 rounded-xl border flex flex-col justify-between gap-3 transition-colors ${
                        isPlaying
                          ? 'border-brand bg-brand-soft/40'
                          : 'border-line bg-surface hover:bg-surface-hover'
                      }`}
                    >
                      <div className="space-y-1">
                        <h5 className="text-sm font-semibold text-ink leading-snug">
                          {movie.title}
                        </h5>
                        <p className="text-[11px] text-ink-subtle">
                          {movie.provider} · Domain Publik · Putar di Aplikasi
                        </p>
                        <p className="text-xs text-ink-muted leading-relaxed line-clamp-2">
                          {movie.description}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-line-subtle flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handlePlayInApp(movie)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>{isPlaying ? 'Sedang Diputar' : 'Putar di Aplikasi'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBookmarkCatalogMovie(movie)}
                          disabled={isSaved}
                          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-muted rounded-lg transition-colors disabled:opacity-65"
                        >
                          {isSaved ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Tersimpan</span>
                            </>
                          ) : (
                            <>
                              <BookmarkPlus className="w-3.5 h-3.5 text-brand" />
                              <span>Simpan</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <p className="text-[11px] text-ink-subtle leading-relaxed pt-1">
            Info teknis: Film domain publik (termasuk seluruh hasil Jelajah Katalog di atas), anime resmi Muse ID, YouTube Live, dan stream HLS (.m3u8/.mp4) dapat diputar langsung di dalam aplikasi. Portal komersial seperti Vidio, RCTI+, Plex, Tubi, dan Bstation menerapkan proteksi keamanan browser (X-Frame-Options/DRM) sehingga dibuka lewat tombol Portal Resmi.
          </p>
        </section>
      )}

      {subTab === 'fun' && <FamilyFunHub uid={auth.currentUser?.uid || 'default'} />}
    </div>
  );
}
