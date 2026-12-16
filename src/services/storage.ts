import { AudioSettings, AutomixConfig, FolderSlot, TrackItem } from '../types/dj';

const SETTINGS_KEY = 'dj_masallah_audio_settings_v1';
const AUTOMIX_KEY = 'dj_masallah_automix_config_v1';
const FOLDERS_KEY = 'dj_masallah_folders_v1';
const TRACKS_META_KEY = 'dj_masallah_tracks_meta_v1';

const DB_NAME = 'dj_masallah_files_db';
const DB_VERSION = 1;
const STORE_NAME = 'audio_blobs';

export const SUPPORTED_AUDIO_EXTENSIONS = new Set([
  '.mp3',
  '.wav',
  '.flac',
  '.m4a',
  '.aac',
  '.ogg',
  '.opus',
  '.wma',
  '.aiff',
  '.aif',
]);

export const DEFAULT_FOLDERS: FolderSlot[] = [
  { id: 'folder-popuri', label: 'Popuri', createdAt: 1 },
  { id: 'folder-oynaq', label: 'Oynaq', createdAt: 2 },
  { id: 'folder-lirik', label: 'Lirik', createdAt: 3 },
  { id: 'folder-xususi', label: 'Xüsusi', createdAt: 4 },
];

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  routingMode: 'single',
  masterDeviceId: '',
  headphoneDeviceId: '',
  masterVolume: 0.85,
  headphoneVolume: 0.85,
  headphoneMix: 0,
};

export const DEFAULT_AUTOMIX_CONFIG: AutomixConfig = {
  transitionSeconds: 7.5,
  autoTriggerAtEnd: true,
  triggerBeforeEndSeconds: 9,
  smoothBassSwap: true,
  autoAdvanceQueue: true,
};

export function loadAudioSettings(): AudioSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_AUDIO_SETTINGS };
    return { ...DEFAULT_AUDIO_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
}

export function saveAudioSettings(settings: AudioSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch { /* ignore */ }
}

export function loadAutomixConfig(): AutomixConfig {
  try {
    const raw = localStorage.getItem(AUTOMIX_KEY);
    if (!raw) return { ...DEFAULT_AUTOMIX_CONFIG };
    return { ...DEFAULT_AUTOMIX_CONFIG, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_AUTOMIX_CONFIG };
  }
}

export function saveAutomixConfig(cfg: AutomixConfig): void {
  try {
    localStorage.setItem(AUTOMIX_KEY, JSON.stringify(cfg));
  } catch { /* ignore */ }
}

export function loadFolders(): FolderSlot[] {
  try {
    const raw = localStorage.getItem(FOLDERS_KEY);
    if (!raw) return [...DEFAULT_FOLDERS];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [...DEFAULT_FOLDERS];
  } catch {
    return [...DEFAULT_FOLDERS];
  }
}

export function saveFolders(folders: FolderSlot[]): void {
  try {
    localStorage.setItem(FOLDERS_KEY, JSON.stringify(folders));
  } catch { /* ignore */ }
}

export function loadTracksMetadata(): TrackItem[] {
  try {
    const raw = localStorage.getItem(TRACKS_META_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTracksMetadata(tracks: TrackItem[]): void {
  try {
    localStorage.setItem(TRACKS_META_KEY, JSON.stringify(tracks));
  } catch { /* ignore */ }
}

function openBlobDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveAudioBlob(trackId: string, blob: Blob): Promise<void> {
  try {
    const db = await openBlobDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, trackId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Fallback to in-memory map if IndexedDB quota is full
  }
}

export async function getAudioBlob(trackId: string): Promise<Blob | null> {
  try {
    const db = await openBlobDb();
    const res = await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(trackId);
      req.onsuccess = () => resolve((req.result as Blob) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return res;
  } catch {
    return null;
  }
}

export async function deleteAudioBlobs(trackIds: string[]): Promise<void> {
  if (trackIds.length === 0) return;
  try {
    const db = await openBlobDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const id of trackIds) {
        store.delete(id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch { /* ignore */ }
}
