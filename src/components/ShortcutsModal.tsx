import React from 'react';
import { X } from 'lucide-react';

interface ShortcutsModalProps {
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: 'Sağ klik (Right-click)', desc: 'İstənilən ayarlanan düyməni, EQ-nu, faderi, temponu və crossfaderi normal vəziyyətinə sıfırlayır' },
  { keys: 'Q / W', desc: 'Deck A — Play/Pause və Cue nöqtəsinə qayıt' },
  { keys: 'O / P', desc: 'Deck B — Play/Pause və Cue nöqtəsinə qayıt' },
  { keys: 'Sol / Sağ Ox (← / →)', desc: 'Crossfader-i sola və ya sağa sürüşdür' },
  { keys: 'İkiqat klik (Double-click)', desc: 'Mahnını boş Deck-ə yüklə (və ya Automix-də növbəyə əlavə et)' },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#161920] border border-[#2E3442] rounded-md p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#F4F4F5]">Klaviatura və Siçan Qısayolları</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-[#242834] text-[#9CA3AF] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="divide-y divide-[#242833] border border-[#242833] rounded bg-[#111318]">
          {SHORTCUTS.map((item) => (
            <div key={item.keys} className="px-3.5 py-2.5 flex items-start justify-between gap-4 text-xs">
              <span className="font-mono-tabular font-bold text-sky-400 shrink-0">{item.keys}</span>
              <span className="text-[#D4D4D8] text-right">{item.desc}</span>
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded bg-[#21252F] hover:bg-[#2B303D] border border-[#323847] text-xs font-semibold text-[#E4E4E7] cursor-pointer"
          >
            Bağla
          </button>
        </div>
      </div>
    </div>
  );
};
