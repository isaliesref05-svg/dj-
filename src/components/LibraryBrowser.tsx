import React, { useMemo, useRef, useState } from 'react';
import { FolderPlus, ListPlus, Music, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { DeckId, FolderSlot, TrackItem, WorkspaceTab } from '../types/dj';

interface LibraryBrowserProps {
  folders: FolderSlot[];
  tracks: TrackItem[];
  selectedFolderId: string | 'ALL';
  activeTab: WorkspaceTab;
  onSelectFolder: (folderId: string | 'ALL') => void;
  onAddFolder: () => void;
  onEditFolder: (folder: FolderSlot) => void;
  onDeleteFolder: (folderId: string) => void;
  onUploadFilesToFolder: (folderId: string, files: FileList | File[]) => void;
  onLoadToDeck: (track: TrackItem, deck: DeckId) => void;
  onSmartDoubleClick: (track: TrackItem) => void;
  onAutomixPickTrack1: (track: TrackItem) => void;
  onAutomixPickTrack2: (track: TrackItem) => void;
  onAutomixAddQueue: (track: TrackItem) => void;
}

export const LibraryBrowser: React.FC<LibraryBrowserProps> = ({
  folders,
  tracks,
  selectedFolderId,
  activeTab,
  onSelectFolder,
  onAddFolder,
  onEditFolder,
  onDeleteFolder,
  onUploadFilesToFolder,
  onLoadToDeck,
  onSmartDoubleClick,
  onAutomixPickTrack1,
  onAutomixPickTrack2,
  onAutomixAddQueue,
}) => {
  const [search, setSearch] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const filesInputRef = useRef<HTMLInputElement>(null);
  const dirInputRef = useRef<HTMLInputElement>(null);

  const trackCountsByFolder = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tracks) {
      map.set(t.folderId, (map.get(t.folderId) ?? 0) + 1);
    }
    return map;
  }, [tracks]);

  const filteredTracks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tracks.filter((t) => {
      const folderOk = selectedFolderId === 'ALL' || t.folderId === selectedFolderId;
      if (!folderOk) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.folderLabel.toLowerCase().includes(q) ||
        t.extension.toLowerCase().includes(q)
      );
    });
  }, [tracks, selectedFolderId, search]);

  const targetFolderId =
    selectedFolderId !== 'ALL' ? selectedFolderId : folders[0]?.id ?? '';

  const activeFolderLabel =
    selectedFolderId === 'ALL'
      ? 'Bütün Mahnılar'
      : folders.find((f) => f.id === selectedFolderId)?.label ?? 'Qovluq';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-2 min-h-[280px] flex-1">
      {/* Left Sidebar: Search + Unlimited Folders */}
      <div className="bg-[#13151B] border border-[#262A35] rounded-md p-2.5 flex flex-col gap-2 min-h-0">
        {/* Search Input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Mahnı axtar..."
            className="w-full h-8 pl-8 pr-3 rounded bg-[#0C0D11] border border-[#282C38] text-xs text-[#E4E4E7] placeholder:text-[#6B7280] focus:outline-none focus:border-sky-500/70"
          />
        </div>

        {/* Header + Add Unlimited Folder */}
        <div className="flex items-center justify-between pt-0.5">
          <span className="text-[10.5px] font-bold tracking-wider text-[#8E96A4]">
            QOVLUQLAR ({folders.length})
          </span>
          <button
            type="button"
            onClick={onAddFolder}
            className="px-2 py-1 rounded bg-[#182433] hover:bg-[#1E2E42] border border-sky-700/70 text-sky-400 text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3 h-3" />
            <span>Əlavə et</span>
          </button>
        </div>

        {/* Scrollable Unlimited Folder List */}
        <div className="flex-1 overflow-y-auto space-y-1 pr-0.5 max-h-[240px] lg:max-h-[250px]">
          {folders.map((folder, index) => {
            const count = trackCountsByFolder.get(folder.id) ?? 0;
            const isSelected = selectedFolderId === folder.id;
            return (
              <div key={folder.id} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onSelectFolder(folder.id)}
                  className={`flex-1 min-w-0 px-2.5 py-1.5 rounded border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#172534] border-sky-500/70 text-sky-300'
                      : 'bg-[#1C1F27] hover:bg-[#232731] border-[#2C303C] text-[#E4E4E7]'
                  }`}
                >
                  <span className="text-xs font-medium truncate">
                    {index + 1}. {folder.label}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#8E96A4] shrink-0">
                    {count}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onEditFolder(folder)}
                  title="Qovluğun adını dəyiş"
                  className="w-7 h-7 rounded bg-[#1C1F27] hover:bg-[#252934] border border-[#2C303C] text-[#9CA3AF] hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <Pencil className="w-3 h-3" />
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteFolder(folder.id)}
                  title="Qovluğu sil"
                  className="w-7 h-7 rounded bg-[#1C1F27] hover:bg-[#2C1E22] border border-[#2C303C] hover:border-red-900/70 text-[#9CA3AF] hover:text-red-400 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => onSelectFolder('ALL')}
            className={`w-full mt-1.5 px-2.5 py-1.5 rounded border text-left flex items-center justify-between transition-colors cursor-pointer ${
              selectedFolderId === 'ALL'
                ? 'bg-[#172534] border-sky-500/70 text-sky-300'
                : 'bg-[#1C1F27] hover:bg-[#232731] border-[#2C303C] text-[#D4D4D8]'
            }`}
          >
            <span className="text-xs font-semibold">Bütün Mahnılar</span>
            <span className="font-mono-tabular text-[11px] text-[#8E96A4]">
              {tracks.length}
            </span>
          </button>
        </div>

        {/* Footer Upload Actions for Active Folder */}
        <div className="pt-1.5 border-t border-[#232630] flex flex-col gap-1.5">
          <input
            ref={filesInputRef}
            type="file"
            accept="audio/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0 && targetFolderId) {
                onUploadFilesToFolder(targetFolderId, e.target.files);
              }
              e.target.value = '';
            }}
          />
          <input
            ref={(el) => {
              dirInputRef.current = el;
              if (el) {
                el.setAttribute('webkitdirectory', '');
                el.setAttribute('directory', '');
              }
            }}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0 && targetFolderId) {
                onUploadFilesToFolder(targetFolderId, e.target.files);
              }
              e.target.value = '';
            }}
          />

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={!targetFolderId}
              onClick={() => dirInputRef.current?.click()}
              title={`"${activeFolderLabel}" qovluğuna kompüterdən qovluq seç`}
              className="px-2 py-1.5 rounded bg-[#1E222B] hover:bg-[#272C37] border border-[#323745] text-[11px] font-semibold text-[#E4E4E7] flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              <FolderPlus className="w-3.5 h-3.5 text-sky-400" />
              <span>Qovluq Seç</span>
            </button>

            <button
              type="button"
              disabled={!targetFolderId}
              onClick={() => filesInputRef.current?.click()}
              title={`"${activeFolderLabel}" qovluğuna mahnılar əlavə et`}
              className="px-2 py-1.5 rounded bg-[#1E222B] hover:bg-[#272C37] border border-[#323745] text-[11px] font-semibold text-[#E4E4E7] flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 text-emerald-400" />
              <span>Mahnı Əlavə Et</span>
            </button>
          </div>

          <div className="text-[11px] text-[#71717A] font-mono-tabular">
            {filteredTracks.length} mahnı göstərilir
          </div>
        </div>
      </div>

      {/* Right Panel: Track Table */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          if (e.dataTransfer.files && e.dataTransfer.files.length > 0 && targetFolderId) {
            onUploadFilesToFolder(targetFolderId, e.dataTransfer.files);
          }
        }}
        className={`bg-[#101216] border rounded-md overflow-hidden flex flex-col transition-colors ${
          isDragOver ? 'border-sky-400 bg-[#121A24]' : 'border-[#262A35]'
        }`}
      >
        {filteredTracks.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <div className="w-10 h-10 rounded-full bg-[#191C24] border border-[#2B303D] flex items-center justify-center mb-3">
              <Music className="w-5 h-5 text-sky-400" />
            </div>
            <h3 className="text-sm font-bold text-[#E4E4E7]">
              {tracks.length === 0
                ? `"${activeFolderLabel}" qovluğuna hələ mahnı yüklənməyib`
                : 'Axtarışa uyğun mahnı tapılmadı'}
            </h3>
            <p className="text-xs text-[#8E96A4] mt-1 max-w-md">
              Kompüterdən bütöv qovluq və ya MP3/WAV mahnılar seçin, yaxud faylları bura sürükləyib buraxın.
            </p>
            <div className="flex items-center gap-2 mt-4">
              <button
                type="button"
                disabled={!targetFolderId}
                onClick={() => dirInputRef.current?.click()}
                className="px-3.5 py-2 rounded bg-[#182534] hover:bg-[#1F3044] border border-sky-600/70 text-sky-300 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <FolderPlus className="w-4 h-4" />
                <span>Qovluq Seç</span>
              </button>
              <button
                type="button"
                disabled={!targetFolderId}
                onClick={() => filesInputRef.current?.click()}
                className="px-3.5 py-2 rounded bg-[#1C212A] hover:bg-[#252B36] border border-[#323746] text-[#E4E4E7] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Faylları Seç</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-auto max-h-[340px]">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-[#171920] border-b border-[#272B36] text-[11px] font-semibold text-[#9CA3AF]">
                <tr>
                  <th className="py-2 px-3">Mahnı Adı</th>
                  <th className="py-2 px-2.5 w-28">Qovluq</th>
                  <th className="py-2 px-2 w-16">Format</th>
                  <th className="py-2 px-2 w-20 text-right">Həcm</th>
                  <th className="py-2 px-3 w-52 text-right">Yüklə</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1C1F28] text-xs">
                {filteredTracks.map((track, idx) => (
                  <tr
                    key={track.id}
                    onDoubleClick={() =>
                      activeTab === 'automix'
                        ? onAutomixAddQueue(track)
                        : onSmartDoubleClick(track)
                    }
                    className={`transition-colors hover:bg-[#1D212B] cursor-pointer ${
                      idx % 2 === 1 ? 'bg-[#12141A]' : 'bg-[#101216]'
                    }`}
                  >
                    <td className="py-2 px-3 font-medium text-[#E4E4E7] max-w-[320px] truncate">
                      {track.title}
                    </td>
                    <td className="py-2 px-2.5 text-[#9CA3AF] truncate max-w-[110px]">
                      {track.folderLabel}
                    </td>
                    <td className="py-2 px-2 font-mono-tabular text-[#71717A]">
                      {track.extension}
                    </td>
                    <td className="py-2 px-2 font-mono-tabular text-[#71717A] text-right">
                      {track.sizeText}
                    </td>
                    <td className="py-1.5 px-3">
                      {activeTab === 'mixer' ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onLoadToDeck(track, 'A');
                            }}
                            className="px-2.5 py-1 rounded bg-[#152331] hover:bg-[#1C2F42] border border-sky-700/70 text-sky-400 text-[10.5px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                          >
                            DECK A
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onLoadToDeck(track, 'B');
                            }}
                            className="px-2.5 py-1 rounded bg-[#2A1D15] hover:bg-[#38261B] border border-orange-700/70 text-orange-400 text-[10.5px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                          >
                            DECK B
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onAutomixPickTrack1(track);
                            }}
                            className="px-2 py-1 rounded bg-[#152331] hover:bg-[#1C2F42] border border-sky-700/70 text-sky-400 text-[10.5px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                          >
                            1-ci
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onAutomixPickTrack2(track);
                            }}
                            className="px-2 py-1 rounded bg-[#2A1D15] hover:bg-[#38261B] border border-orange-700/70 text-orange-400 text-[10.5px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                          >
                            2-ci
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onAutomixAddQueue(track);
                            }}
                            title="Növbəyə əlavə et"
                            className="px-2 py-1 rounded bg-[#1B2620] hover:bg-[#223229] border border-emerald-700/70 text-emerald-400 text-[10.5px] font-bold flex items-center gap-0.5 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <ListPlus className="w-3 h-3" />
                            <span>Növbə</span>
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
