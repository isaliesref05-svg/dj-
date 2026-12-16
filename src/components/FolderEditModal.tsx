import React, { useState } from 'react';
import { X } from 'lucide-react';

interface FolderEditModalProps {
  title: string;
  initialLabel: string;
  onConfirm: (label: string) => void;
  onClose: () => void;
}

export const FolderEditModal: React.FC<FolderEditModalProps> = ({
  title,
  initialLabel,
  onConfirm,
  onClose,
}) => {
  const [label, setLabel] = useState(initialLabel);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = label.trim();
    if (!trimmed) return;
    onConfirm(trimmed);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-[#161920] border border-[#2E3442] rounded-md p-5 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#F4F4F5]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-[#242834] text-[#9CA3AF] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[#9CA3AF]">
            Qovluğun Adı (Limitsiz qovluq yarada bilərsiniz)
          </label>
          <input
            type="text"
            autoFocus
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Məsələn: Toy Rəqsləri, Vağzalı, Yallı..."
            className="w-full h-9 px-3 rounded bg-[#0C0D11] border border-[#2E3340] text-sm text-[#E4E4E7] focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded bg-[#21252F] hover:bg-[#2B303D] border border-[#323847] text-xs font-semibold text-[#D4D4D8] cursor-pointer"
          >
            Ləğv et
          </button>
          <button
            type="submit"
            disabled={!label.trim()}
            className="px-4 py-2 rounded bg-[#172838] hover:bg-[#1E354A] border border-sky-500/70 text-xs font-bold text-sky-300 cursor-pointer disabled:opacity-40"
          >
            Yadda Saxla
          </button>
        </div>
      </form>
    </div>
  );
};
