import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  Disc3,
  FileAudio,
  FileVideo,
  FolderOpen,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  PictureInPicture2,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Upload,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { WebAudioEqualizerChain } from '../lib/audioEqualizer';
import { AudioEqualizerSettings, DeviceMediaItem, DeviceMediaKind } from '../types/finance';

interface DeviceMediaPlayerProps {
  items: DeviceMediaItem[];
  activeId: string | null;
  eqSettings: AudioEqualizerSettings;
  onAddItems: (newItems: DeviceMediaItem[]) => void;
  onSelectActive: (id: string | null) => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onUpdateDuration: (id: string, durationSec: number) => void;
  onPauseBackgroundAudio: () => void;
  isBackgroundAudioPlaying: boolean;
  onPlaybackStateChange?: (playing: boolean) => void;
  onRegisterAnalyser?: (getter: ((target: Uint8Array) => boolean) | null) => void;
  onRegisterController?: (
    controller: {
      togglePlayPause: () => void;
      stop: () => void;
      next: () => void;
      prev: () => void;
    } | null,
  ) => void;
  onActiveItemMetaChange?: (meta: {
    title: string | null;
    kind: DeviceMediaKind | null;
    count: number;
  }) => void;
  sleepStopSignal?: number;
}

type RepeatMode = 'off' | 'all' | 'one';
type MediaFilterKind = 'all' | 'audio' | 'video';

interface FileSystemEntryLike {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  fullPath?: string;
  file?: (success: (file: File) => void, error?: (err: unknown) => void) => void;
  createReader?: () => {
    readEntries: (success: (entries: FileSystemEntryLike[]) => void, error?: (err: unknown) => void) => void;
  };
}

interface DirectoryHandleLike {
  kind: 'file' | 'directory';
  name: string;
  getFile?: () => Promise<File>;
  values?: () => AsyncIterable<DirectoryHandleLike>;
}

const AUDIO_EXTENSIONS = new Set([
  'mp3',
  'wav',
  'm4a',
  'aac',
  'ogg',
  'oga',
  'flac',
  'opus',
  'wma',
  'aiff',
  'alac',
]);

const VIDEO_EXTENSIONS = new Set([
  'mp4',
  'webm',
  'mov',
  'm4v',
  'mkv',
  'ogv',
  'avi',
  '3gp',
  'mpeg',
  'mpg',
  'ts',
]);

const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2] as const;

function getExtension(filename: string): string {
  const parts = filename.split('.');
  if (parts.length < 2) return '';
  return parts[parts.length - 1].toLowerCase();
}

function detectMediaKind(file: File): DeviceMediaKind | null {
  if (file.type.startsWith('audio/')) return 'audio';
  if (file.type.startsWith('video/')) return 'video';
  const ext = getExtension(file.name);
  if (AUDIO_EXTENSIONS.has(ext)) return 'audio';
  if (VIDEO_EXTENSIONS.has(ext)) return 'video';
  return null;
}

function cleanTitleFromFilename(name: string): string {
  return name.replace(/\.[^/.]+$/, '').trim() || name;
}

function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return '--:--';
  }
  const rounded = Math.floor(seconds);
  const hrs = Math.floor(rounded / 3600);
  const mins = Math.floor((rounded % 3600) / 60);
  const secs = rounded % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

async function readAllEntriesFromDirectoryEntry(
  entry: FileSystemEntryLike,
  parentPath = '',
): Promise<Array<{ file: File; relativePath?: string }>> {
  const results: Array<{ file: File; relativePath?: string }> = [];
  if (entry.isFile && entry.file) {
    const file = await new Promise<File | null>((resolve) => {
      entry.file?.(
        (f) => resolve(f),
        () => resolve(null),
      );
    });
    if (file) {
      results.push({
        file,
        relativePath: parentPath ? `${parentPath}/${file.name}` : file.name,
      });
    }
    return results;
  }

  if (entry.isDirectory && entry.createReader) {
    const reader = entry.createReader();
    const nextParent = parentPath ? `${parentPath}/${entry.name}` : entry.name;
    let batch: FileSystemEntryLike[] = [];
    do {
      batch = await new Promise<FileSystemEntryLike[]>((resolve) => {
        reader.readEntries(
          (entries) => resolve(entries),
          () => resolve([]),
        );
      });
      for (const child of batch) {
        const nested = await readAllEntriesFromDirectoryEntry(child, nextParent);
        results.push(...nested);
      }
    } while (batch.length > 0);
  }
  return results;
}

async function collectFilesFromDirectoryHandle(
  handle: DirectoryHandleLike,
  parentPath = '',
): Promise<Array<{ file: File; relativePath?: string }>> {
  const results: Array<{ file: File; relativePath?: string }> = [];
  if (!handle.values) return results;
  const currentBase = parentPath ? `${parentPath}/${handle.name}` : handle.name;
  for await (const entry of handle.values()) {
    if (entry.kind === 'file' && entry.getFile) {
      try {
        const file = await entry.getFile();
        results.push({ file, relativePath: `${currentBase}/${file.name}` });
      } catch {
        // skip unreadable file
      }
    } else if (entry.kind === 'directory') {
      const subFiles = await collectFilesFromDirectoryHandle(entry, currentBase);
      results.push(...subFiles);
    }
  }
  return results;
}

function probeMediaDuration(item: DeviceMediaItem): Promise<number | null> {
  return new Promise((resolve) => {
    const el = document.createElement(item.kind === 'video' ? 'video' : 'audio');
    el.preload = 'metadata';
    let settled = false;
    const finish = (val: number | null) => {
      if (settled) return;
      settled = true;
      el.onloadedmetadata = null;
      el.onerror = null;
      el.removeAttribute('src');
      el.load();
      resolve(val);
    };
    const timer = window.setTimeout(() => finish(null), 4000);
    el.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : null;
      finish(dur);
    };
    el.onerror = () => {
      window.clearTimeout(timer);
      finish(null);
    };
    el.src = item.objectUrl;
  });
}

export function DeviceMediaPlayer({
  items,
  activeId,
  eqSettings,
  onAddItems,
  onSelectActive,
  onRemoveItem,
  onClearAll,
  onUpdateDuration,
  onPauseBackgroundAudio,
  isBackgroundAudioPlaying,
  onPlaybackStateChange,
  onRegisterAnalyser,
  onRegisterController,
  onActiveItemMetaChange,
  sleepStopSignal = 0,
}: DeviceMediaPlayerProps) {
  const prefersReducedMotion = useReducedMotion();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const shouldAutoPlayOnLoadRef = useRef(false);
  const probedIdsRef = useRef<Set<string>>(new Set());
  const eqCtxRef = useRef<AudioContext | null>(null);
  const eqChainRef = useRef<WebAudioEqualizerChain | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');
  const [shuffleOn, setShuffleOn] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [filterKind, setFilterKind] = useState<MediaFilterKind>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const activeItem = useMemo(
    () => items.find((it) => it.id === activeId) || items[0] || null,
    [items, activeId],
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((it) => {
      if (filterKind !== 'all' && it.kind !== filterKind) return false;
      if (!q) return true;
      return (
        it.title.toLowerCase().includes(q) ||
        it.name.toLowerCase().includes(q) ||
        (it.relativePath || '').toLowerCase().includes(q)
      );
    });
  }, [items, filterKind, searchQuery]);

  const counts = useMemo(() => {
    let audio = 0;
    let video = 0;
    for (const it of items) {
      if (it.kind === 'audio') audio += 1;
      else video += 1;
    }
    return { total: items.length, audio, video };
  }, [items]);

  const getActiveMediaElement = useCallback((): HTMLMediaElement | null => {
    if (!activeItem) return null;
    return activeItem.kind === 'video' ? videoRef.current : audioRef.current;
  }, [activeItem]);

  const ensureWebAudioChain = useCallback(
    (el: HTMLMediaElement | null) => {
      if (!el) return;
      try {
        if (!eqCtxRef.current) {
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          eqCtxRef.current = new AudioCtx();
        }
        if (eqCtxRef.current.state === 'suspended') {
          void eqCtxRef.current.resume().catch(() => {});
        }
        if (!eqChainRef.current) {
          eqChainRef.current = new WebAudioEqualizerChain(
            eqCtxRef.current,
            eqCtxRef.current.destination,
          );
        }
        eqChainRef.current.attachMediaElement(el);
        eqChainRef.current.applySettings(eqSettings);
        onRegisterAnalyser?.((target) => eqChainRef.current?.getFrequencyData(target) ?? false);
      } catch {
        // Fallback cleanly to native HTMLMediaElement audio if Web Audio is restricted
      }
    },
    [eqSettings, onRegisterAnalyser],
  );

  useEffect(() => {
    eqChainRef.current?.applySettings(eqSettings);
  }, [eqSettings]);

  useEffect(() => {
    onPlaybackStateChange?.(isPlaying);
  }, [isPlaying, onPlaybackStateChange]);

  useEffect(() => {
    onActiveItemMetaChange?.({
      title: activeItem?.title || null,
      kind: activeItem?.kind || null,
      count: items.length,
    });
  }, [activeItem?.title, activeItem?.kind, items.length, onActiveItemMetaChange]);

  useEffect(() => {
    return () => {
      onRegisterAnalyser?.(null);
      if (eqCtxRef.current && eqCtxRef.current.state !== 'closed') {
        void eqCtxRef.current.close().catch(() => {});
      }
    };
  }, [onRegisterAnalyser]);

  // If background radio/ambient audio starts in App.tsx, pause device player to avoid overlapping audio
  useEffect(() => {
    if (!isBackgroundAudioPlaying || !isPlaying) return;
    const el = getActiveMediaElement();
    if (el && !el.paused) {
      el.pause();
      setIsPlaying(false);
    }
  }, [isBackgroundAudioPlaying, isPlaying, getActiveMediaElement]);

  // Pause device media player when Sleep Timer expires
  useEffect(() => {
    if (sleepStopSignal <= 0) return;
    const el = getActiveMediaElement();
    if (el && !el.paused) {
      el.pause();
    }
    setIsPlaying(false);
  }, [sleepStopSignal, getActiveMediaElement]);

  // Sync volume, mute, playbackRate onto active <audio> or <video>
  useEffect(() => {
    const el = getActiveMediaElement();
    if (!el) return;
    el.volume = muted ? 0 : volume;
    el.muted = muted;
    el.playbackRate = playbackRate;
  }, [getActiveMediaElement, volume, muted, playbackRate, activeItem?.id]);

  // Reset timeline when active item changes
  useEffect(() => {
    setMediaError(null);
    setCurrentTime(0);
    setDuration(activeItem?.durationSec || 0);
    setIsPlaying(false);
  }, [activeItem?.id]);

  // Probe durations lightly in background for newly added files
  useEffect(() => {
    let cancelled = false;
    const pending = items
      .filter((it) => it.durationSec === null && !probedIdsRef.current.has(it.id))
      .slice(0, 25);

    if (pending.length === 0) return;

    (async () => {
      for (const item of pending) {
        if (cancelled) break;
        probedIdsRef.current.add(item.id);
        const dur = await probeMediaDuration(item);
        if (!cancelled && dur !== null) {
          onUpdateDuration(item.id, dur);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [items, onUpdateDuration]);

  // Track browser fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const ingestFilePairs = useCallback(
    (pairs: Array<{ file: File; relativePath?: string }>, sourceLabel: string) => {
      const existingKeys = new Set(
        items.map((it) => `${it.relativePath || it.name}::${it.sizeBytes}`),
      );
      const added: DeviceMediaItem[] = [];
      let ignoredCount = 0;

      for (const { file, relativePath } of pairs) {
        const kind = detectMediaKind(file);
        if (!kind) {
          ignoredCount += 1;
          continue;
        }
        const dedupKey = `${relativePath || file.name}::${file.size}`;
        if (existingKeys.has(dedupKey)) {
          continue;
        }
        existingKeys.add(dedupKey);
        const ext = getExtension(file.name).toUpperCase() || kind.toUpperCase();
        added.push({
          id: `dev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          title: cleanTitleFromFilename(file.name),
          kind,
          mimeType: file.type || (kind === 'video' ? 'video/mp4' : 'audio/mpeg'),
          extension: ext,
          sizeBytes: file.size,
          durationSec: null,
          objectUrl: URL.createObjectURL(file),
          relativePath,
          addedAt: Date.now(),
        });
      }

      if (added.length === 0) {
        setScanNotice(
          ignoredCount > 0
            ? `Tidak ada file musik atau video yang didukung dari ${sourceLabel}. Format umum: MP3, WAV, M4A, FLAC, MP4, WEBM, MOV.`
            : `Semua file media dari ${sourceLabel} sudah ada di daftar putar.`,
        );
        return;
      }

      added.sort((a, b) => a.name.localeCompare(b.name, 'id'));
      onAddItems(added);
      const audioCount = added.filter((a) => a.kind === 'audio').length;
      const videoCount = added.filter((a) => a.kind === 'video').length;
      const summaryParts: string[] = [];
      if (audioCount > 0) summaryParts.push(`${audioCount} musik`);
      if (videoCount > 0) summaryParts.push(`${videoCount} video`);
      setScanNotice(`Berhasil memuat ${summaryParts.join(' dan ')} dari ${sourceLabel}.`);

      if (!activeId && added[0]) {
        shouldAutoPlayOnLoadRef.current = true;
        onSelectActive(added[0].id);
      }
    },
    [items, onAddItems, activeId, onSelectActive],
  );

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>, isFolder = false) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const pairs = Array.from(fileList).map((file) => {
      const webkitRel = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
      return {
        file,
        relativePath: webkitRel && webkitRel.length > 0 ? webkitRel : undefined,
      };
    });
    ingestFilePairs(pairs, isFolder ? 'folder perangkat' : 'file perangkat');
    e.target.value = '';
  };

  const handleOpenFolderPicker = async () => {
    setScanNotice(null);
    const win = window as Window & {
      showDirectoryPicker?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<DirectoryHandleLike>;
    };

    if (typeof win.showDirectoryPicker === 'function') {
      try {
        setScanBusy(true);
        const dirHandle = await win.showDirectoryPicker({ mode: 'read' });
        const pairs = await collectFilesFromDirectoryHandle(dirHandle);
        ingestFilePairs(pairs, `folder "${dirHandle.name}"`);
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        // SecurityError in iframe or unsupported -> fall back cleanly to <input webkitdirectory>
      } finally {
        setScanBusy(false);
      }
    }

    folderInputRef.current?.click();
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const dtItems = e.dataTransfer?.items;
    if (dtItems && dtItems.length > 0) {
      const entries: FileSystemEntryLike[] = [];
      for (let i = 0; i < dtItems.length; i += 1) {
        const entryFn = (
          dtItems[i] as DataTransferItem & {
            webkitGetAsEntry?: () => FileSystemEntryLike | null;
          }
        ).webkitGetAsEntry;
        const entry = entryFn ? entryFn.call(dtItems[i]) : null;
        if (entry) entries.push(entry);
      }
      if (entries.length > 0) {
        setScanBusy(true);
        try {
          const allPairs: Array<{ file: File; relativePath?: string }> = [];
          for (const entry of entries) {
            const collected = await readAllEntriesFromDirectoryEntry(entry);
            allPairs.push(...collected);
          }
          ingestFilePairs(allPairs, 'seret & lepas');
        } finally {
          setScanBusy(false);
        }
        return;
      }
    }

    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      const pairs = Array.from(e.dataTransfer.files).map((file) => ({ file }));
      ingestFilePairs(pairs, 'seret & lepas');
    }
  };

  const selectAndPlayItem = useCallback(
    (itemId: string) => {
      onPauseBackgroundAudio();
      shouldAutoPlayOnLoadRef.current = true;
      onSelectActive(itemId);
    },
    [onPauseBackgroundAudio, onSelectActive],
  );

  const playNextItem = useCallback(
    (forceWrap = true) => {
      const pool = filteredItems.length > 0 ? filteredItems : items;
      if (pool.length === 0) return;

      if (shuffleOn && pool.length > 1) {
        const candidates = pool.filter((it) => it.id !== activeItem?.id);
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        if (pick) selectAndPlayItem(pick.id);
        return;
      }

      const currentIdx = pool.findIndex((it) => it.id === activeItem?.id);
      const nextIdx = currentIdx + 1;
      if (nextIdx < pool.length) {
        selectAndPlayItem(pool[nextIdx].id);
      } else if (forceWrap && pool[0]) {
        selectAndPlayItem(pool[0].id);
      }
    },
    [filteredItems, items, shuffleOn, activeItem?.id, selectAndPlayItem],
  );

  const playPrevItem = useCallback(() => {
    const el = getActiveMediaElement();
    if (el && el.currentTime > 3) {
      el.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    const pool = filteredItems.length > 0 ? filteredItems : items;
    if (pool.length === 0) return;
    const currentIdx = pool.findIndex((it) => it.id === activeItem?.id);
    const prevIdx = currentIdx <= 0 ? pool.length - 1 : currentIdx - 1;
    if (pool[prevIdx]) {
      selectAndPlayItem(pool[prevIdx].id);
    }
  }, [getActiveMediaElement, filteredItems, items, activeItem?.id, selectAndPlayItem]);

  const togglePlayPause = useCallback(() => {
    const el = getActiveMediaElement();
    if (!el) return;
    if (el.paused) {
      onPauseBackgroundAudio();
      ensureWebAudioChain(el);
      void el.play().catch(() => {
        setMediaError('Browser menahan pemutaran otomatis. Tekan tombol Putar sekali lagi.');
      });
    } else {
      el.pause();
    }
  }, [getActiveMediaElement, onPauseBackgroundAudio, ensureWebAudioChain]);

  const stopPlayback = useCallback(() => {
    const el = getActiveMediaElement();
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
    setCurrentTime(0);
    setIsPlaying(false);
  }, [getActiveMediaElement]);

  const controllerActionsRef = useRef({
    togglePlayPause,
    stop: stopPlayback,
    next: () => playNextItem(true),
    prev: playPrevItem,
  });
  controllerActionsRef.current = {
    togglePlayPause,
    stop: stopPlayback,
    next: () => playNextItem(true),
    prev: playPrevItem,
  };

  useEffect(() => {
    if (!onRegisterController) return;
    onRegisterController({
      togglePlayPause: () => controllerActionsRef.current.togglePlayPause(),
      stop: () => controllerActionsRef.current.stop(),
      next: () => controllerActionsRef.current.next(),
      prev: () => controllerActionsRef.current.prev(),
    });
    return () => {
      onRegisterController(null);
    };
  }, [onRegisterController]);

  const seekBy = (deltaSec: number) => {
    const el = getActiveMediaElement();
    if (!el) return;
    const target = Math.max(0, Math.min(el.duration || duration || 0, el.currentTime + deltaSec));
    el.currentTime = target;
    setCurrentTime(target);
  };

  const handleSeekInput = (value: number) => {
    const el = getActiveMediaElement();
    if (!el) return;
    el.currentTime = value;
    setCurrentTime(value);
  };

  const cycleRepeatMode = () => {
    setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  };

  const cyclePlaybackRate = () => {
    const idx = PLAYBACK_RATES.indexOf(playbackRate as (typeof PLAYBACK_RATES)[number]);
    const next = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
    setPlaybackRate(next);
  };

  const toggleFullscreen = async () => {
    const container = stageContainerRef.current;
    const videoEl = videoRef.current;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (container?.requestFullscreen) {
        await container.requestFullscreen();
      } else if (videoEl?.requestFullscreen) {
        await videoEl.requestFullscreen();
      }
    } catch {
      // ignore if browser blocks fullscreen
    }
  };

  const togglePictureInPicture = async () => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (typeof videoEl.requestPictureInPicture === 'function') {
        await videoEl.requestPictureInPicture();
      }
    } catch {
      // ignore if PiP unavailable
    }
  };

  const handleMediaLoadedMetadata = (el: HTMLMediaElement) => {
    const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
    setDuration(dur);
    if (activeItem && dur > 0) {
      onUpdateDuration(activeItem.id, dur);
    }
    el.volume = muted ? 0 : volume;
    el.muted = muted;
    el.playbackRate = playbackRate;

    if (shouldAutoPlayOnLoadRef.current) {
      shouldAutoPlayOnLoadRef.current = false;
      onPauseBackgroundAudio();
      ensureWebAudioChain(el);
      void el.play().catch(() => {
        // autoplay requires gesture if called programmatically without click
      });
    }
  };

  const handleMediaEnded = () => {
    if (repeatMode === 'one') {
      const el = getActiveMediaElement();
      if (el) {
        el.currentTime = 0;
        void el.play().catch(() => {});
        return;
      }
    }
    const pool = filteredItems.length > 0 ? filteredItems : items;
    const currentIdx = pool.findIndex((it) => it.id === activeItem?.id);
    const hasMore = shuffleOn || currentIdx < pool.length - 1;
    if (hasMore || repeatMode === 'all') {
      playNextItem(repeatMode === 'all');
    } else {
      setIsPlaying(false);
    }
  };

  const pipSupported =
    typeof document !== 'undefined' &&
    'pictureInPictureEnabled' in document &&
    Boolean(document.pictureInPictureEnabled);

  return (
    <div
      className="space-y-6"
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragging) setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={handleDrop}
    >
      {/* Hidden File & Folder Pickers */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="audio/*,video/*,.mp3,.wav,.m4a,.aac,.ogg,.flac,.opus,.mp4,.webm,.mov,.m4v,.mkv"
        onChange={(e) => handleFileInputChange(e, false)}
        className="hidden"
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
        onChange={(e) => handleFileInputChange(e, true)}
        className="hidden"
      />

      {/* Top Reader & Player Stage Card */}
      <section
        className={`bg-surface border rounded-xl p-5 sm:p-6 space-y-5 transition-colors ${
          isDragging ? 'border-brand ring-2 ring-brand/20 bg-brand-soft/20' : 'border-line'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-line-subtle pb-4">
          <div className="space-y-1 min-w-0">
            <h3 className="text-base font-semibold text-ink">
              Pemutar Musik & Video dari Perangkat
            </h3>
            <p className="text-xs sm:text-sm text-ink-muted">
              Buka file MP3, WAV, FLAC, M4A, MP4, WEBM, atau pindai langsung folder musik dan video di perangkat Anda tanpa mengunggah ke server.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={scanBusy}
              className="min-h-[40px] px-3.5 inline-flex items-center gap-2 rounded-lg bg-brand hover:bg-brand-hover text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span>Pilih File Media</span>
            </button>
            <button
              type="button"
              onClick={handleOpenFolderPicker}
              disabled={scanBusy}
              className="min-h-[40px] px-3.5 inline-flex items-center gap-2 rounded-lg border border-line bg-surface-muted hover:bg-surface-hover text-ink text-xs font-medium transition-colors whitespace-nowrap"
            >
              <FolderOpen className="w-3.5 h-3.5 shrink-0 text-brand" />
              <span>{scanBusy ? 'Memindai Folder...' : 'Baca Folder'}</span>
            </button>
          </div>
        </div>

        {scanNotice && (
          <div className="flex items-center justify-between gap-3 bg-surface-muted border border-line rounded-lg px-4 py-2.5 text-xs text-ink-muted">
            <span>{scanNotice}</span>
            <button
              type="button"
              onClick={() => setScanNotice(null)}
              className="text-ink-subtle hover:text-ink text-[11px] font-medium shrink-0"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Active Playback Stage or Empty Dropzone */}
        {!activeItem ? (
          <div
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className="border-2 border-dashed border-line hover:border-brand/60 rounded-xl p-8 sm:p-10 text-center bg-surface-hover/50 hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <div className="mx-auto w-12 h-12 rounded-xl bg-brand-soft text-brand flex items-center justify-center mb-3">
              <div className="flex items-center -space-x-1">
                <Music className="w-4 h-4" />
                <Video className="w-4 h-4" />
              </div>
            </div>
            <p className="text-sm font-semibold text-ink">
              Seret & lepas file atau folder musik/video ke sini
            </p>
            <p className="text-xs text-ink-subtle mt-1.5 max-w-md mx-auto">
              Mendukung multi-pilihan file atau pemindaian satu folder sekaligus. Semua media diputar langsung secara lokal dan privat di browser perangkat Anda.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Video Theater OR Audio Deck Visual */}
            {activeItem.kind === 'video' ? (
              <div
                ref={stageContainerRef}
                className="relative w-full aspect-video rounded-xl overflow-hidden bg-slate-950 border border-line"
              >
                <video
                  ref={videoRef}
                  src={activeItem.objectUrl}
                  playsInline
                  onClick={togglePlayPause}
                  onDoubleClick={toggleFullscreen}
                  onLoadedMetadata={(e) => handleMediaLoadedMetadata(e.currentTarget)}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  onPlay={(e) => {
                    ensureWebAudioChain(e.currentTarget);
                    setIsPlaying(true);
                  }}
                  onPause={() => setIsPlaying(false)}
                  onEnded={handleMediaEnded}
                  onError={() =>
                    setMediaError(
                      `Format atau codec video "${activeItem.name}" tidak didukung langsung oleh browser ini. Coba format MP4 (H.264) atau WEBM.`,
                    )
                  }
                  className="w-full h-full object-contain cursor-pointer"
                />
                {!isPlaying && !mediaError && (
                  <button
                    type="button"
                    onClick={togglePlayPause}
                    aria-label="Putar video"
                    className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-slate-900/75 hover:bg-brand text-white flex items-center justify-center border border-white/20 backdrop-blur-xs transition-colors"
                  >
                    <Play className="w-6 h-6 ml-0.5" />
                  </button>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-line bg-surface-hover p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <audio
                  ref={audioRef}
                  src={activeItem.objectUrl}
                  onLoadedMetadata={(e) => handleMediaLoadedMetadata(e.currentTarget)}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  onPlay={(e) => {
                    ensureWebAudioChain(e.currentTarget);
                    setIsPlaying(true);
                  }}
                  onPause={() => setIsPlaying(false)}
                  onEnded={handleMediaEnded}
                  onError={() =>
                    setMediaError(
                      `Audio "${activeItem.name}" tidak dapat didekode oleh browser ini.`,
                    )
                  }
                />

                <div className="flex items-center gap-4 min-w-0">
                  <motion.div
                    animate={
                      isPlaying && !prefersReducedMotion
                        ? { rotate: 360 }
                        : { rotate: 0 }
                    }
                    transition={
                      isPlaying && !prefersReducedMotion
                        ? { repeat: Infinity, duration: 8, ease: 'linear' }
                        : { duration: 0.3 }
                    }
                    className="w-14 h-14 rounded-xl bg-brand-soft text-brand flex items-center justify-center shrink-0 border border-brand/15"
                  >
                    <Disc3 className="w-7 h-7" />
                  </motion.div>

                  <div className="min-w-0 space-y-1">
                    <p className="text-sm sm:text-base font-semibold text-ink truncate">
                      {activeItem.title}
                    </p>
                    <p className="text-xs text-ink-subtle truncate tabular-nums">
                      {activeItem.extension} · {formatFileSize(activeItem.sizeBytes)}
                      {activeItem.relativePath ? ` · ${activeItem.relativePath}` : ' · File Perangkat'}
                    </p>
                  </div>
                </div>

                {/* Live Equalizer Bars */}
                <div className="hidden sm:flex items-end gap-1 h-7 px-2 shrink-0" aria-hidden="true">
                  {[0.55, 0.95, 0.45, 0.85, 0.65].map((heightRatio, idx) => (
                    <motion.span
                      key={idx}
                      animate={
                        isPlaying && !prefersReducedMotion
                          ? {
                              scaleY: [0.3, heightRatio, 0.4, 1, 0.35],
                            }
                          : { scaleY: 0.28 }
                      }
                      transition={
                        isPlaying && !prefersReducedMotion
                          ? {
                              repeat: Infinity,
                              duration: 0.85 + idx * 0.13,
                              ease: 'easeInOut',
                            }
                          : { duration: 0.2 }
                      }
                      style={{ originY: 1 }}
                      className="w-1.5 h-6 rounded-xs bg-brand/80"
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Active Item Title Bar (especially handy for Video mode) */}
            {activeItem.kind === 'video' && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink truncate">{activeItem.title}</p>
                  <p className="text-xs text-ink-subtle truncate tabular-nums">
                    Video {activeItem.extension} · {formatFileSize(activeItem.sizeBytes)}
                    {activeItem.relativePath ? ` · ${activeItem.relativePath}` : ''}
                  </p>
                </div>
              </div>
            )}

            {mediaError && (
              <div
                className="flex flex-wrap items-center justify-between gap-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 rounded-lg px-4 py-2.5 text-xs"
                role="alert"
              >
                <span className="inline-flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {mediaError}
                </span>
                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => playNextItem(true)}
                    className="font-semibold underline underline-offset-2 shrink-0"
                  >
                    Lewati ke file berikutnya
                  </button>
                )}
              </div>
            )}

            {/* Seek Bar + Transport Deck */}
            <div className="bg-surface-hover border border-line rounded-xl p-4 space-y-3.5">
              {/* Seek Timeline */}
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-medium text-ink-muted tabular-nums w-11 text-right shrink-0">
                  {formatDuration(currentTime)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={duration > 0 ? duration : 0}
                  step={0.25}
                  value={Math.min(currentTime, duration || 0)}
                  onChange={(e) => handleSeekInput(Number(e.target.value))}
                  aria-label="Posisi pemutaran media"
                  className="w-full accent-brand cursor-pointer"
                />
                <span className="text-[11px] font-medium text-ink-subtle tabular-nums w-11 shrink-0">
                  {formatDuration(duration || activeItem.durationSec)}
                </span>
              </div>

              {/* Controls Row */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShuffleOn((v) => !v)}
                    aria-pressed={shuffleOn}
                    title={shuffleOn ? 'Acak aktif' : 'Aktifkan putar acak'}
                    aria-label="Putar acak"
                    className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border transition-colors ${
                      shuffleOn
                        ? 'border-brand/40 bg-brand-soft text-brand'
                        : 'border-line bg-surface text-ink-muted hover:text-ink'
                    }`}
                  >
                    <Shuffle className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={playPrevItem}
                    disabled={items.length === 0}
                    aria-label="Media sebelumnya"
                    title="Sebelumnya"
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-line bg-surface text-ink-muted hover:text-ink disabled:opacity-40 transition-colors"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => seekBy(-10)}
                    aria-label="Mundur 10 detik"
                    title="Mundur 10 detik"
                    className="min-h-[38px] px-2.5 hidden sm:inline-flex items-center gap-1 rounded-lg border border-line bg-surface text-ink-muted hover:text-ink text-[11px] font-medium tabular-nums transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>10s</span>
                  </button>

                  <button
                    type="button"
                    onClick={togglePlayPause}
                    aria-label={isPlaying ? 'Jeda media' : 'Putar media'}
                    className="min-h-[40px] px-4 inline-flex items-center gap-1.5 rounded-lg bg-brand hover:bg-brand-hover text-white text-xs font-semibold transition-colors"
                  >
                    {isPlaying ? (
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
                    onClick={() => seekBy(10)}
                    aria-label="Maju 10 detik"
                    title="Maju 10 detik"
                    className="min-h-[38px] px-2.5 hidden sm:inline-flex items-center gap-1 rounded-lg border border-line bg-surface text-ink-muted hover:text-ink text-[11px] font-medium tabular-nums transition-colors"
                  >
                    <span>10s</span>
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => playNextItem(true)}
                    disabled={items.length === 0}
                    aria-label="Media berikutnya"
                    title="Berikutnya"
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-line bg-surface text-ink-muted hover:text-ink disabled:opacity-40 transition-colors"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={cycleRepeatMode}
                    title={
                      repeatMode === 'one'
                        ? 'Ulangi 1 file'
                        : repeatMode === 'all'
                          ? 'Ulangi semua antrean'
                          : 'Pengulangan mati'
                    }
                    aria-label="Mode ulangi"
                    className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border transition-colors ${
                      repeatMode !== 'off'
                        ? 'border-brand/40 bg-brand-soft text-brand'
                        : 'border-line bg-surface text-ink-muted hover:text-ink'
                    }`}
                  >
                    {repeatMode === 'one' ? (
                      <Repeat1 className="w-4 h-4" />
                    ) : (
                      <Repeat className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Speed, Volume, PiP, Fullscreen */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={cyclePlaybackRate}
                    title="Kecepatan putar"
                    className="min-h-[36px] px-2.5 rounded-lg border border-line bg-surface text-xs font-semibold text-ink-muted hover:text-ink tabular-nums transition-colors"
                  >
                    {playbackRate}x
                  </button>

                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg border border-line bg-surface">
                    <button
                      type="button"
                      onClick={() => setMuted((m) => !m)}
                      aria-label={muted ? 'Bunyikan suara' : 'Bisukan suara'}
                      className="text-ink-muted hover:text-ink transition-colors"
                    >
                      {muted || volume === 0 ? (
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
                      value={muted ? 0 : volume}
                      onChange={(e) => {
                        const nextVol = Number(e.target.value);
                        setVolume(nextVol);
                        setMuted(nextVol === 0);
                      }}
                      aria-label="Volume pemutar perangkat"
                      className="w-20 accent-brand cursor-pointer"
                    />
                  </div>

                  {activeItem.kind === 'video' && pipSupported && (
                    <button
                      type="button"
                      onClick={togglePictureInPicture}
                      title="Picture-in-Picture"
                      aria-label="Mode gambar-dalam-gambar"
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-line bg-surface text-ink-muted hover:text-ink transition-colors"
                    >
                      <PictureInPicture2 className="w-4 h-4" />
                    </button>
                  )}

                  {activeItem.kind === 'video' && (
                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      title={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
                      aria-label={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-line bg-surface text-ink-muted hover:text-ink transition-colors"
                    >
                      {isFullscreen ? (
                        <Minimize2 className="w-4 h-4" />
                      ) : (
                        <Maximize2 className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Queue & Device Media Library */}
      {items.length > 0 && (
        <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-line-subtle pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center p-1 bg-surface-muted rounded-lg">
                <button
                  type="button"
                  onClick={() => setFilterKind('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
                    filterKind === 'all' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Semua ({counts.total})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterKind('audio')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
                    filterKind === 'audio' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Musik ({counts.audio})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterKind('video')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
                    filterKind === 'video' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Video ({counts.video})
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-3.5 h-3.5 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari judul atau folder..."
                  className="w-full min-h-[36px] pl-8 pr-3 rounded-lg border border-line bg-surface-muted text-xs text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-brand/30"
                />
              </div>

              <button
                type="button"
                onClick={onClearAll}
                className="min-h-[36px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium text-ink-muted hover:text-red-600 dark:hover:text-red-400 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Kosongkan</span>
              </button>
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <p className="text-xs text-ink-subtle text-center py-6">
              Tidak ada file musik atau video yang cocok dengan pencarian Anda.
            </p>
          ) : (
            <div className="divide-y divide-line-subtle max-h-[420px] overflow-y-auto pr-1">
              {filteredItems.map((item, idx) => {
                const isSelected = activeItem?.id === item.id;
                return (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-3 py-2.5 px-2.5 rounded-lg transition-colors ${
                      isSelected ? 'bg-brand-soft/60' : 'hover:bg-surface-hover'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => selectAndPlayItem(item.id)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left"
                    >
                      <span className="w-6 text-[11px] font-medium text-ink-subtle tabular-nums shrink-0 text-center">
                        {isSelected && isPlaying ? '▶' : idx + 1}
                      </span>

                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-brand text-white'
                            : 'bg-surface-muted text-ink-muted'
                        }`}
                      >
                        {item.kind === 'video' ? (
                          <FileVideo className="w-4 h-4" />
                        ) : (
                          <FileAudio className="w-4 h-4" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-xs sm:text-sm font-medium truncate ${
                            isSelected ? 'text-brand' : 'text-ink'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="text-[11px] text-ink-subtle truncate tabular-nums">
                          {item.kind === 'video' ? 'Video' : 'Musik'} · {item.extension} ·{' '}
                          {formatFileSize(item.sizeBytes)}
                          {item.relativePath ? ` · ${item.relativePath}` : ''}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] font-medium text-ink-muted tabular-nums">
                        {formatDuration(item.durationSec)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        aria-label={`Hapus ${item.title} dari antrean`}
                        title="Hapus dari daftar"
                        className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-md text-ink-subtle hover:text-red-600 dark:hover:text-red-400 hover:bg-surface-muted transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
