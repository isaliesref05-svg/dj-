import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Headphones } from 'lucide-react';
import { DualMixerEngine } from './audio/DualMixerEngine';
import { AudioSettingsModal } from './components/AudioSettingsModal';
import { AutomixView } from './components/AutomixView';
import { Crossfader } from './components/Crossfader';
import { DeckPanel } from './components/DeckPanel';
import { FolderEditModal } from './components/FolderEditModal';
import { LedVuMeter } from './components/LedVuMeter';
import { LibraryBrowser } from './components/LibraryBrowser';
import { RotaryKnob } from './components/RotaryKnob';
import { ScrollingWaveforms } from './components/ScrollingWaveforms';
import { ShortcutsModal } from './components/ShortcutsModal';
import { VerticalFader } from './components/VerticalFader';
import {
  deleteAudioBlobs,
  getAudioBlob,
  loadAudioSettings,
  loadAutomixConfig,
  loadFolders,
  loadTracksMetadata,
  saveAudioBlob,
  saveAudioSettings,
  saveAutomixConfig,
  saveFolders,
  saveTracksMetadata,
  SUPPORTED_AUDIO_EXTENSIONS,
} from './services/storage';
import {
  AudioSettings,
  AutomixConfig,
  AutomixTransitionStatus,
  DeckId,
  DeckSnapshot,
  FolderSlot,
  TrackItem,
  WorkspaceTab,
} from './types/dj';
import { formatDb, formatFileSize } from './utils/format';

function emptyDeckSnapshot(id: DeckId): DeckSnapshot {
  return {
    id,
    trackId: null,
    trackTitle: 'Mahnı seçilməyib',
    hasTrack: false,
    isDecoding: false,
    isPlaying: false,
    positionSeconds: 0,
    durationSeconds: 0,
    cuePointSeconds: 0,
    volume: 1.0,
    speed: 1.0,
    eq: { low: 0, mid: 0, high: 0 },
    cueToHeadphones: false,
    peakLevel: 0,
    waveformPeaks: null,
  };
}

function getExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot).toLowerCase() : '';
}

function stripExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
}

export default function App() {
  const mixerRef = useRef<DualMixerEngine | null>(null);
  if (!mixerRef.current) {
    mixerRef.current = new DualMixerEngine();
  }
  const mixer = mixerRef.current;

  const blobCacheRef = useRef<Map<string, Blob>>(new Map());
  const manualFadeRafRef = useRef<number | null>(null);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('mixer');
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() => loadAudioSettings());
  const [audioWarning, setAudioWarning] = useState<string | null>(null);
  const [automixConfig, setAutomixConfig] = useState<AutomixConfig>(() => loadAutomixConfig());

  const [folders, setFolders] = useState<FolderSlot[]>(() => loadFolders());
  const [tracks, setTracks] = useState<TrackItem[]>(() => loadTracksMetadata());
  const [selectedFolderId, setSelectedFolderId] = useState<string | 'ALL'>(() => {
    const initial = loadFolders();
    return initial[0]?.id ?? 'ALL';
  });

  const [deckA, setDeckA] = useState<DeckSnapshot>(() => emptyDeckSnapshot('A'));
  const [deckB, setDeckB] = useState<DeckSnapshot>(() => emptyDeckSnapshot('B'));
  const [crossfader, setCrossfader] = useState(0);
  const [masterPeak, setMasterPeak] = useState(0);

  // Automix state
  const [automixActiveDeck, setAutomixActiveDeck] = useState<DeckId>('A');
  const [automixQueue, setAutomixQueue] = useState<TrackItem[]>([]);
  const [automixStatus, setAutomixStatus] = useState<AutomixTransitionStatus>(() => ({
    active: false,
    fromDeck: 'A',
    toDeck: 'B',
    progress: 0,
    remainingSeconds: 0,
    totalSeconds: 7.5,
  }));
  const autoTriggeredForTrackRef = useRef<string | null>(null);

  // Modals & toast notice
  const [showAudioModal, setShowAudioModal] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [folderModalState, setFolderModalState] = useState<{
    mode: 'add' | 'edit';
    folder?: FolderSlot;
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((cur) => (cur === msg ? null : cur));
    }, 3400);
  }, []);

  // Initialize audio settings once
  useEffect(() => {
    void mixer.configureAudio(audioSettings).then((warn) => {
      if (warn) setAudioWarning(warn);
    });
    return () => {
      if (manualFadeRafRef.current !== null) {
        cancelAnimationFrame(manualFadeRafRef.current);
      }
      mixer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist folders & tracks metadata
  useEffect(() => {
    saveFolders(folders);
  }, [folders]);

  useEffect(() => {
    saveTracksMetadata(tracks);
  }, [tracks]);

  useEffect(() => {
    saveAudioSettings(audioSettings);
  }, [audioSettings]);

  useEffect(() => {
    saveAutomixConfig(automixConfig);
  }, [automixConfig]);

  // Helper to resolve a Blob for any TrackItem
  const resolveTrackBlob = useCallback(async (track: TrackItem): Promise<Blob | null> => {
    const cached = blobCacheRef.current.get(track.id);
    if (cached) return cached;
    const stored = await getAudioBlob(track.id);
    if (stored) {
      blobCacheRef.current.set(track.id, stored);
      return stored;
    }
    return null;
  }, []);

  const loadTrackItemToDeck = useCallback(
    async (track: TrackItem, deckId: DeckId): Promise<boolean> => {
      await mixer.ensureResumed();
      const blob = await resolveTrackBlob(track);
      if (!blob) {
        showNotice(`"${track.title}" faylı tapılmadı — zəhmət olmasa yenidən yükləyin.`);
        return false;
      }
      const deck = mixer.getDeck(deckId);
      try {
        await deck.loadFile(blob, track.title, track.id);
        return true;
      } catch {
        showNotice(`"${track.title}" formatı dəstəklənmir və ya fayl zədəlidir.`);
        return false;
      }
    },
    [mixer, resolveTrackBlob, showNotice]
  );

  const loadRawFileToDeck = useCallback(
    async (file: File, deckId: DeckId) => {
      await mixer.ensureResumed();
      const id = `direct-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      blobCacheRef.current.set(id, file);
      const deck = mixer.getDeck(deckId);
      try {
        await deck.loadFile(file, stripExtension(file.name), id);
      } catch {
        showNotice(`"${file.name}" açılmadı.`);
      }
    },
    [mixer, showNotice]
  );

  // Trigger smooth 7-8s wedding Automix transition
  const triggerAutomixTransition = useCallback(() => {
    const fromDeck = automixActiveDeck;
    const toDeck: DeckId = fromDeck === 'A' ? 'B' : 'A';
    const targetSnap = mixer.getDeck(toDeck).getSnapshot();
    if (!targetSnap.hasTrack) {
      showNotice('Keçid üçün 2-ci mahnını seçin.');
      return;
    }

    autoTriggeredForTrackRef.current = mixer.getDeck(fromDeck).getSnapshot().trackId;

    void mixer.startAutomixTransition({
      fromDeck,
      toDeck,
      durationSeconds: automixConfig.transitionSeconds,
      smoothBassSwap: automixConfig.smoothBassSwap,
      onCrossfaderChange: (xf) => setCrossfader(xf),
      onProgress: (st) => setAutomixStatus(st),
      onComplete: () => {
        setAutomixStatus({
          active: false,
          fromDeck,
          toDeck,
          progress: 0,
          remainingSeconds: 0,
          totalSeconds: automixConfig.transitionSeconds,
        });
        setAutomixActiveDeck(toDeck);
        autoTriggeredForTrackRef.current = null;

        // Automatically pull next track from queue into the now-free deck (as the new 2-ci Mahnı)
        setAutomixQueue((prevQueue) => {
          if (prevQueue.length === 0) return prevQueue;
          const [nextTrack, ...rest] = prevQueue;
          void loadTrackItemToDeck(nextTrack, fromDeck);
          return rest;
        });
      },
    });
  }, [automixActiveDeck, automixConfig.smoothBassSwap, automixConfig.transitionSeconds, loadTrackItemToDeck, mixer, showNotice]);

  // Keep latest trigger in a ref for the animation loop
  const triggerAutomixRef = useRef(triggerAutomixTransition);
  triggerAutomixRef.current = triggerAutomixTransition;

  // 30-60fps UI telemetry & Automix auto-trigger monitor
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const snapA = mixer.deckA.getSnapshot();
      const snapB = mixer.deckB.getSnapshot();
      setDeckA(snapA);
      setDeckB(snapB);
      setMasterPeak(mixer.getMasterPeak());

      // Check Automix auto-trigger near end of 1-ci mahnı
      if (automixConfig.autoTriggerAtEnd && !mixer.getAutomixStatus().active) {
        const primary = automixActiveDeck === 'A' ? snapA : snapB;
        const secondary = automixActiveDeck === 'A' ? snapB : snapA;
        if (
          primary.hasTrack &&
          primary.isPlaying &&
          secondary.hasTrack &&
          primary.durationSeconds > automixConfig.transitionSeconds + 2
        ) {
          const remaining = primary.durationSeconds - primary.positionSeconds;
          const threshold = Math.max(automixConfig.transitionSeconds + 0.5, automixConfig.triggerBeforeEndSeconds);
          if (
            remaining <= threshold &&
            remaining > 0.2 &&
            autoTriggeredForTrackRef.current !== primary.trackId
          ) {
            triggerAutomixRef.current();
          }
        }
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mixer, automixActiveDeck, automixConfig.autoTriggerAtEnd, automixConfig.transitionSeconds, automixConfig.triggerBeforeEndSeconds]);

  // Handle manual auto-fade buttons (◄ A / B ►)
  const startManualAutoFade = useCallback(
    (targetDeck: DeckId) => {
      mixer.cancelAutomixTransition();
      if (manualFadeRafRef.current !== null) {
        cancelAnimationFrame(manualFadeRafRef.current);
      }

      void mixer.ensureResumed();
      const target = mixer.getDeck(targetDeck);
      if (target.getSnapshot().hasTrack && !target.getSnapshot().isPlaying) {
        void target.play();
      }

      const startXf = mixer.getCrossfader();
      const endXf = targetDeck === 'A' ? -1 : 1;
      const startTime = performance.now();
      const durationMs = 1800;

      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / durationMs);
        const eased = 0.5 - 0.5 * Math.cos(Math.PI * t);
        const xf = startXf + (endXf - startXf) * eased;
        mixer.setCrossfader(xf);
        setCrossfader(xf);
        if (t < 1) {
          manualFadeRafRef.current = requestAnimationFrame(step);
        } else {
          manualFadeRafRef.current = null;
        }
      };
      manualFadeRafRef.current = requestAnimationFrame(step);
    },
    [mixer]
  );

  const handleCrossfaderChange = useCallback(
    (val: number) => {
      if (manualFadeRafRef.current !== null) {
        cancelAnimationFrame(manualFadeRafRef.current);
        manualFadeRafRef.current = null;
      }
      mixer.setCrossfader(val);
      setCrossfader(val);
    },
    [mixer]
  );

  // Unlimited folders CRUD
  const handleAddOrRenameFolder = (label: string) => {
    if (!folderModalState) return;
    if (folderModalState.mode === 'add') {
      const newFolder: FolderSlot = {
        id: `folder-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label,
        createdAt: Date.now(),
      };
      setFolders((prev) => [...prev, newFolder]);
      setSelectedFolderId(newFolder.id);
    } else if (folderModalState.mode === 'edit' && folderModalState.folder) {
      const targetId = folderModalState.folder.id;
      setFolders((prev) =>
        prev.map((f) => (f.id === targetId ? { ...f, label } : f))
      );
      setTracks((prev) =>
        prev.map((t) => (t.folderId === targetId ? { ...t, folderLabel: label } : t))
      );
    }
    setFolderModalState(null);
  };

  const handleDeleteFolder = (folderId: string) => {
    const removedIds = tracks.filter((t) => t.folderId === folderId).map((t) => t.id);
    void deleteAudioBlobs(removedIds);
    for (const id of removedIds) {
      blobCacheRef.current.delete(id);
    }
    setTracks((prev) => prev.filter((t) => t.folderId !== folderId));
    setFolders((prev) => {
      const next = prev.filter((f) => f.id !== folderId);
      if (selectedFolderId === folderId) {
        setSelectedFolderId(next[0]?.id ?? 'ALL');
      }
      return next;
    });
  };

  const handleUploadFilesToFolder = async (folderId: string, fileList: FileList | File[]) => {
    const folder = folders.find((f) => f.id === folderId);
    if (!folder) return;

    const files = Array.from(fileList);
    const validFiles = files.filter((f) => {
      const ext = getExtension(f.name);
      return SUPPORTED_AUDIO_EXTENSIONS.has(ext) || f.type.startsWith('audio/');
    });

    if (validFiles.length === 0) {
      showNotice('Seçilən fayllar arasında dəstəklənən audio format tapılmadı.');
      return;
    }

    const newTracks: TrackItem[] = [];
    for (const file of validFiles) {
      const id = `trk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const ext = getExtension(file.name);
      blobCacheRef.current.set(id, file);
      await saveAudioBlob(id, file);

      newTracks.push({
        id,
        folderId: folder.id,
        folderLabel: folder.label,
        title: stripExtension(file.name),
        fileName: file.name,
        extension: (ext.replace('.', '') || 'AUDIO').toUpperCase(),
        sizeBytes: file.size,
        sizeText: formatFileSize(file.size),
      });
    }

    setTracks((prev) => [...prev, ...newTracks]);
    showNotice(`"${folder.label}" qovluğuna ${newTracks.length} mahnı əlavə edildi.`);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      switch (e.key.toLowerCase()) {
        case 'q':
          e.preventDefault();
          void mixer.ensureResumed().then(() => mixer.deckA.togglePlayPause());
          break;
        case 'w':
          e.preventDefault();
          mixer.deckA.jumpToCueAndPause();
          break;
        case 'o':
          e.preventDefault();
          void mixer.ensureResumed().then(() => mixer.deckB.togglePlayPause());
          break;
        case 'p':
          e.preventDefault();
          mixer.deckB.jumpToCueAndPause();
          break;
        case 'arrowleft':
          e.preventDefault();
          handleCrossfaderChange(Math.max(-1, mixer.getCrossfader() - 0.1));
          break;
        case 'arrowright':
          e.preventDefault();
          handleCrossfaderChange(Math.min(1, mixer.getCrossfader() + 0.1));
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mixer, handleCrossfaderChange]);

  const handleSmartDoubleClick = (track: TrackItem) => {
    if (!deckA.isPlaying) {
      void loadTrackItemToDeck(track, 'A');
    } else if (!deckB.isPlaying) {
      void loadTrackItemToDeck(track, 'B');
    } else {
      showNotice('Hər iki Deck hazırda çalır — yükləmək üçün DECK A və ya DECK B düyməsini basın.');
    }
  };

  const handleAutomixPick = (slot: '1' | '2', track: TrackItem) => {
    const targetDeckId: DeckId =
      slot === '1' ? automixActiveDeck : automixActiveDeck === 'A' ? 'B' : 'A';
    void loadTrackItemToDeck(track, targetDeckId);
  };

  const handleAutomixUploadRaw = (slot: '1' | '2', file: File) => {
    const targetDeckId: DeckId =
      slot === '1' ? automixActiveDeck : automixActiveDeck === 'A' ? 'B' : 'A';
    void loadRawFileToDeck(file, targetDeckId);
  };

  const switchTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    if (tab === 'automix') {
      // Lock crossfader cleanly to whichever deck is currently active for Automix
      const snapA = mixer.deckA.getSnapshot();
      const snapB = mixer.deckB.getSnapshot();
      if (snapB.isPlaying && !snapA.isPlaying) {
        setAutomixActiveDeck('B');
        handleCrossfaderChange(1);
      } else if (snapA.isPlaying && !snapB.isPlaying) {
        setAutomixActiveDeck('A');
        handleCrossfaderChange(-1);
      } else {
        handleCrossfaderChange(automixActiveDeck === 'A' ? -1 : 1);
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0B0E] text-[#E4E4E7] flex flex-col">
      {/* Clean 3-Zone Top Bar */}
      <header className="h-12 px-5 bg-[#12141A] border-b border-[#242833] flex items-center justify-between gap-8 shrink-0">
        {/* Zone 1: Single-element Brand Wordmark */}
        <span className="font-display text-base font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
          DJ MASALLAH
        </span>

        {/* Zone 2: Clean Text Navigation Links */}
        <nav className="flex items-center gap-6 text-sm font-semibold">
          <button
            type="button"
            onClick={() => switchTab('mixer')}
            className={`py-1 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'mixer'
                ? 'border-sky-400 text-white'
                : 'border-transparent text-[#9CA3AF] hover:text-white'
            }`}
          >
            DJ Mikser
          </button>

          <button
            type="button"
            onClick={() => switchTab('automix')}
            className={`py-1 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'automix'
                ? 'border-emerald-400 text-emerald-300'
                : 'border-transparent text-[#9CA3AF] hover:text-white'
            }`}
          >
            Automix
          </button>

          <button
            type="button"
            onClick={() => setShowShortcutsModal(true)}
            className="py-1 border-b-2 border-transparent text-[#9CA3AF] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Qısayollar
          </button>
        </nav>

        {/* Zone 3: Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowAudioModal(true)}
            className="px-3.5 py-1.5 rounded bg-[#1B202B] hover:bg-[#232A38] border border-[#313849] text-xs font-semibold text-[#E4E4E7] flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Headphones className="w-3.5 h-3.5 text-sky-400" />
            <span>Səs Ayarları</span>
          </button>
        </div>
      </header>

      {/* Notice toast */}
      {notice && (
        <div className="fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded bg-[#181C24] border border-sky-500/70 text-xs font-medium text-sky-200 shadow-xl">
          {notice}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 flex flex-col gap-2 p-2.5 max-w-[1600px] w-full mx-auto">
        {activeTab === 'mixer' ? (
          <>
            {/* Full-width stacked scrolling beat waveforms */}
            <ScrollingWaveforms deckA={deckA} deckB={deckB} />

            {/* Dual Decks + Center Hardware Mixer */}
            <div className="grid grid-cols-1 xl:grid-cols-[1.15fr_340px_1.15fr] gap-2 items-stretch">
              {/* DECK A */}
              <DeckPanel
                deck={deckA}
                isPitchRightSide={true}
                onTogglePlay={() => void mixer.ensureResumed().then(() => mixer.deckA.togglePlayPause())}
                onJumpCue={() => mixer.deckA.jumpToCueAndPause()}
                onSetCue={() => mixer.deckA.setCueToCurrent()}
                onStop={() => mixer.deckA.stopAndReset()}
                onToggleHeadphone={() => mixer.deckA.setCueToHeadphones(!deckA.cueToHeadphones)}
                onSeek={(s) => mixer.deckA.seek(s)}
                onSpeedChange={(sp) => mixer.deckA.setSpeed(sp)}
                onFileSelect={(f) => void loadRawFileToDeck(f, 'A')}
              />

              {/* CENTER HARDWARE MIXER */}
              <div className="bg-[#181B22] border border-[#2B303C] rounded-md p-2.5 flex flex-col justify-between gap-2">
                {/* Top Master / Cue Mix / Headphone Knobs + Master VU */}
                <div className="bg-[#121419] border border-[#252934] rounded px-2.5 py-2 space-y-2">
                  <div className="grid grid-cols-3 gap-1">
                    <RotaryKnob
                      label="ƏSAS SƏS"
                      value={audioSettings.masterVolume}
                      min={0}
                      max={1.2}
                      defaultValue={0.85}
                      accentColor="#22C55E"
                      size={40}
                      formatValue={(v) => `${Math.round(v * 100)}%`}
                      onChange={(v) => {
                        mixer.setMasterVolume(v);
                        setAudioSettings((s) => ({ ...s, masterVolume: v }));
                      }}
                    />
                    <RotaryKnob
                      label="CUE/MIX"
                      value={audioSettings.headphoneMix}
                      min={0}
                      max={1}
                      defaultValue={0}
                      accentColor="#EAB308"
                      size={40}
                      formatValue={(v) => (v < 0.08 ? 'CUE' : v > 0.92 ? 'MST' : `${Math.round(v * 100)}%`)}
                      onChange={(v) => {
                        mixer.setHeadphoneMix(v);
                        setAudioSettings((s) => ({ ...s, headphoneMix: v }));
                      }}
                    />
                    <RotaryKnob
                      label="NAUŞNİK"
                      value={audioSettings.headphoneVolume}
                      min={0}
                      max={1.2}
                      defaultValue={0.85}
                      accentColor="#38BDF8"
                      size={40}
                      formatValue={(v) => `${Math.round(v * 100)}%`}
                      onChange={(v) => {
                        mixer.setHeadphoneVolume(v);
                        setAudioSettings((s) => ({ ...s, headphoneVolume: v }));
                      }}
                    />
                  </div>

                  {/* Master Output Level Bar */}
                  <div className="flex items-center gap-2 pt-0.5">
                    <span className="text-[9.5px] font-bold tracking-wider text-[#71717A] shrink-0">
                      MASTER
                    </span>
                    <LedVuMeter
                      level={masterPeak}
                      horizontal
                      segments={18}
                      className="h-3 flex-1"
                    />
                  </div>
                </div>

                {/* Middle: 3-Band EQ + Channel Faders + Dual VU Meters */}
                <div className="grid grid-cols-[54px_1fr_18px_18px_1fr_54px] gap-1 items-center py-0.5">
                  {/* Deck A EQ */}
                  <div className="flex flex-col gap-1.5 items-center">
                    <RotaryKnob
                      label="ZİL"
                      value={deckA.eq.high}
                      min={-24}
                      max={6}
                      defaultValue={0}
                      accentColor="#38BDF8"
                      size={38}
                      formatValue={formatDb}
                      onChange={(v) => mixer.deckA.setEq(deckA.eq.low, deckA.eq.mid, v)}
                    />
                    <RotaryKnob
                      label="ORTA"
                      value={deckA.eq.mid}
                      min={-24}
                      max={6}
                      defaultValue={0}
                      accentColor="#38BDF8"
                      size={38}
                      formatValue={formatDb}
                      onChange={(v) => mixer.deckA.setEq(deckA.eq.low, v, deckA.eq.high)}
                    />
                    <RotaryKnob
                      label="BAS"
                      value={deckA.eq.low}
                      min={-24}
                      max={6}
                      defaultValue={0}
                      accentColor="#38BDF8"
                      size={38}
                      formatValue={formatDb}
                      onChange={(v) => mixer.deckA.setEq(v, deckA.eq.mid, deckA.eq.high)}
                    />
                  </div>

                  {/* CH A Fader */}
                  <div className="flex justify-center">
                    <VerticalFader
                      label="CH A"
                      value={deckA.volume}
                      min={0}
                      max={1.15}
                      defaultValue={1.0}
                      accentColor="#38BDF8"
                      height={145}
                      tooltip="CH A Səs (Sağ klik = 100%)"
                      onChange={(v) => mixer.deckA.setVolume(v)}
                    />
                  </div>

                  {/* VU A */}
                  <LedVuMeter level={deckA.peakLevel} segments={14} className="h-[155px]" />

                  {/* VU B */}
                  <LedVuMeter level={deckB.peakLevel} segments={14} className="h-[155px]" />

                  {/* CH B Fader */}
                  <div className="flex justify-center">
                    <VerticalFader
                      label="CH B"
                      value={deckB.volume}
                      min={0}
                      max={1.15}
                      defaultValue={1.0}
                      accentColor="#FB923C"
                      height={145}
                      tooltip="CH B Səs (Sağ klik = 100%)"
                      onChange={(v) => mixer.deckB.setVolume(v)}
                    />
                  </div>

                  {/* Deck B EQ */}
                  <div className="flex flex-col gap-1.5 items-center">
                    <RotaryKnob
                      label="ZİL"
                      value={deckB.eq.high}
                      min={-24}
                      max={6}
                      defaultValue={0}
                      accentColor="#FB923C"
                      size={38}
                      formatValue={formatDb}
                      onChange={(v) => mixer.deckB.setEq(deckB.eq.low, deckB.eq.mid, v)}
                    />
                    <RotaryKnob
                      label="ORTA"
                      value={deckB.eq.mid}
                      min={-24}
                      max={6}
                      defaultValue={0}
                      accentColor="#FB923C"
                      size={38}
                      formatValue={formatDb}
                      onChange={(v) => mixer.deckB.setEq(deckB.eq.low, v, deckB.eq.high)}
                    />
                    <RotaryKnob
                      label="BAS"
                      value={deckB.eq.low}
                      min={-24}
                      max={6}
                      defaultValue={0}
                      accentColor="#FB923C"
                      size={38}
                      formatValue={formatDb}
                      onChange={(v) => mixer.deckB.setEq(v, deckB.eq.mid, deckB.eq.high)}
                    />
                  </div>
                </div>

                {/* Crossfader */}
                <Crossfader
                  value={crossfader}
                  onChange={handleCrossfaderChange}
                  onAutoFadeA={() => startManualAutoFade('A')}
                  onAutoFadeB={() => startManualAutoFade('B')}
                  onResetCenter={() => handleCrossfaderChange(0)}
                />
              </div>

              {/* DECK B */}
              <DeckPanel
                deck={deckB}
                isPitchRightSide={false}
                onTogglePlay={() => void mixer.ensureResumed().then(() => mixer.deckB.togglePlayPause())}
                onJumpCue={() => mixer.deckB.jumpToCueAndPause()}
                onSetCue={() => mixer.deckB.setCueToCurrent()}
                onStop={() => mixer.deckB.stopAndReset()}
                onToggleHeadphone={() => mixer.deckB.setCueToHeadphones(!deckB.cueToHeadphones)}
                onSeek={(s) => mixer.deckB.seek(s)}
                onSpeedChange={(sp) => mixer.deckB.setSpeed(sp)}
                onFileSelect={(f) => void loadRawFileToDeck(f, 'B')}
              />
            </div>
          </>
        ) : (
          /* AUTOMIX WORKSPACE */
          <AutomixView
            activeDeckId={automixActiveDeck}
            deckA={deckA}
            deckB={deckB}
            tracks={tracks}
            queue={automixQueue}
            config={automixConfig}
            transitionStatus={automixStatus}
            onConfigChange={setAutomixConfig}
            onStartTransition={triggerAutomixTransition}
            onCancelTransition={() => {
              mixer.cancelAutomixTransition();
              setAutomixStatus({
                active: false,
                fromDeck: automixActiveDeck,
                toDeck: automixActiveDeck === 'A' ? 'B' : 'A',
                progress: 0,
                remainingSeconds: 0,
                totalSeconds: automixConfig.transitionSeconds,
              });
            }}
            onTogglePlayDeck={(id) =>
              void mixer.ensureResumed().then(() => mixer.getDeck(id).togglePlayPause())
            }
            onSeekDeck={(id, sec) => mixer.getDeck(id).seek(sec)}
            onToggleHeadphoneDeck={(id) => {
              const d = mixer.getDeck(id);
              d.setCueToHeadphones(!d.getSnapshot().cueToHeadphones);
            }}
            onPickTrackForSlot={handleAutomixPick}
            onUploadFileForSlot={handleAutomixUploadRaw}
            onRemoveQueueItem={(idx) =>
              setAutomixQueue((prev) => prev.filter((_, i) => i !== idx))
            }
            onClearQueue={() => setAutomixQueue([])}
          />
        )}

        {/* Unlimited Folder Library Browser (shared across DJ Mikser & Automix) */}
        <LibraryBrowser
          folders={folders}
          tracks={tracks}
          selectedFolderId={selectedFolderId}
          activeTab={activeTab}
          onSelectFolder={setSelectedFolderId}
          onAddFolder={() => setFolderModalState({ mode: 'add' })}
          onEditFolder={(folder) => setFolderModalState({ mode: 'edit', folder })}
          onDeleteFolder={handleDeleteFolder}
          onUploadFilesToFolder={(fid, files) => void handleUploadFilesToFolder(fid, files)}
          onLoadToDeck={(t, d) => void loadTrackItemToDeck(t, d)}
          onSmartDoubleClick={handleSmartDoubleClick}
          onAutomixPickTrack1={(t) => handleAutomixPick('1', t)}
          onAutomixPickTrack2={(t) => handleAutomixPick('2', t)}
          onAutomixAddQueue={(t) => {
            setAutomixQueue((prev) => [...prev, t]);
            showNotice(`"${t.title}" toy növbəsinə əlavə edildi.`);
          }}
        />
      </main>

      {/* Modals */}
      {folderModalState && (
        <FolderEditModal
          title={folderModalState.mode === 'add' ? 'Yeni Qovluq Əlavə Et' : 'Qovluğu Redaktə Et'}
          initialLabel={
            folderModalState.mode === 'add'
              ? `Qovluq ${folders.length + 1}`
              : folderModalState.folder?.label ?? ''
          }
          onConfirm={handleAddOrRenameFolder}
          onClose={() => setFolderModalState(null)}
        />
      )}

      {showAudioModal && (
        <AudioSettingsModal
          settings={audioSettings}
          warningMessage={audioWarning}
          onApply={(next) => {
            setAudioSettings(next);
            void mixer.configureAudio(next).then((warn) => setAudioWarning(warn));
          }}
          onTestMaster={(draft) => {
            void mixer.configureAudio(draft).then(() => mixer.triggerTestTone('master'));
          }}
          onTestHeadphone={(draft) => {
            void mixer.configureAudio(draft).then(() => mixer.triggerTestTone('headphone'));
          }}
          onClose={() => setShowAudioModal(false)}
        />
      )}

      {showShortcutsModal && <ShortcutsModal onClose={() => setShowShortcutsModal(false)} />}
    </div>
  );
}
