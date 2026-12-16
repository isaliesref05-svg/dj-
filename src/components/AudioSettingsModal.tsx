import React, { useEffect, useState } from 'react';
import { RefreshCw, Volume2, X } from 'lucide-react';
import { AudioRoutingMode, AudioSettings } from '../types/dj';

interface AudioDeviceOption {
  deviceId: string;
  label: string;
}

interface AudioSettingsModalProps {
  settings: AudioSettings;
  warningMessage: string | null;
  onApply: (next: AudioSettings) => void;
  onTestMaster: (draft: AudioSettings) => void;
  onTestHeadphone: (draft: AudioSettings) => void;
  onClose: () => void;
}

export const AudioSettingsModal: React.FC<AudioSettingsModalProps> = ({
  settings,
  warningMessage,
  onApply,
  onTestMaster,
  onTestHeadphone,
  onClose,
}) => {
  const [draft, setDraft] = useState<AudioSettings>({ ...settings });
  const [devices, setDevices] = useState<AudioDeviceOption[]>([]);
  const [statusNote, setStatusNote] = useState<string>(warningMessage || '');

  const loadDevices = async () => {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) {
        setStatusNote('Bu brauzerdə səs cihazı siyahısı məhduddur.');
        return;
      }
      const list = await navigator.mediaDevices.enumerateDevices();
      const outputs = list
        .filter((d) => d.kind === 'audiooutput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Səs Çıxışı ${idx + 1}`,
        }));
      setDevices(outputs);
    } catch {
      setStatusNote('Səs cihazları oxunmadı.');
    }
  };

  useEffect(() => {
    void loadDevices();
  }, []);

  const setMode = (mode: AudioRoutingMode) => {
    setDraft((prev) => ({ ...prev, routingMode: mode }));
    if (mode === 'split') {
      setStatusNote('Split rejimində Sol kanal Kalonkaya, Sağ kanal Nauşnikə göndərilir.');
    } else if (mode === 'dual') {
      setStatusNote('İki ayrı cihaz rejimində Kalonka və Nauşnik üçün fərqli çıxış seçə bilərsiniz.');
    } else {
      setStatusNote('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-[#161920] border border-[#2E3442] rounded-md p-5 space-y-4 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-base font-bold text-sky-400">
              NAUŞNİK VƏ SƏS ÇIXIŞI AYARLARI
            </h3>
            <p className="text-xs text-[#9CA3AF] mt-0.5">
              Kalonkanı və Nauşniki seçin, Test düyməsi ilə yoxlayın. Sağ klik bütün səviyyələri sıfırlayır.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-[#242834] text-[#9CA3AF] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Routing mode */}
        <div className="bg-[#121419] border border-[#262A35] rounded p-3 space-y-2">
          <div className="text-[11px] font-bold text-[#8E96A4]">1. QOŞULMA REJİMİ</div>

          <label className="flex items-center gap-2.5 text-xs text-[#E4E4E7] cursor-pointer">
            <input
              type="radio"
              name="routingMode"
              checked={draft.routingMode === 'single'}
              onChange={() => setMode('single')}
              className="accent-sky-400"
            />
            <span>Sadə rejim (Əsas Kalonka çıxışı)</span>
          </label>

          <label className="flex items-center gap-2.5 text-xs text-[#E4E4E7] cursor-pointer">
            <input
              type="radio"
              name="routingMode"
              checked={draft.routingMode === 'split'}
              onChange={() => setMode('split')}
              className="accent-sky-400"
            />
            <span>Split rejim (Sol = Kalonka, Sağ = Nauşnik — DJ Splitter kabeli üçün)</span>
          </label>

          <label className="flex items-center gap-2.5 text-xs text-[#E4E4E7] cursor-pointer">
            <input
              type="radio"
              name="routingMode"
              checked={draft.routingMode === 'dual'}
              onChange={() => setMode('dual')}
              className="accent-sky-400"
            />
            <span>İki ayrı cihaz (Kalonka ayrı + Nauşnik ayrı — USB / Bluetooth)</span>
          </label>
        </div>

        {/* Output Devices */}
        <div className="bg-[#121419] border border-[#262A35] rounded p-3 space-y-3">
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-[#E4E4E7]">
              Əsas Səs Çıxışı (Kalonka)
            </label>
            <div className="flex items-center gap-2">
              <select
                value={draft.masterDeviceId}
                onChange={(e) => setDraft({ ...draft, masterDeviceId: e.target.value })}
                className="flex-1 h-9 px-2.5 rounded bg-[#0C0D11] border border-[#2C313E] text-xs text-[#E4E4E7]"
              >
                <option value="">Sistemin əsas səs çıxışı (Default)</option>
                {devices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onTestMaster(draft)}
                className="h-9 px-3 rounded bg-[#152331] hover:bg-[#1C2F42] border border-sky-700/70 text-sky-400 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Kalonka Test</span>
              </button>
            </div>
          </div>

          <div className={`space-y-1 ${draft.routingMode !== 'dual' ? 'opacity-50' : ''}`}>
            <label className="block text-xs font-semibold text-[#E4E4E7]">
              Nauşnik Çıxışı (Pre-listen)
            </label>
            <div className="flex items-center gap-2">
              <select
                disabled={draft.routingMode !== 'dual'}
                value={draft.headphoneDeviceId}
                onChange={(e) => setDraft({ ...draft, headphoneDeviceId: e.target.value })}
                className="flex-1 h-9 px-2.5 rounded bg-[#0C0D11] border border-[#2C313E] text-xs text-[#E4E4E7] disabled:cursor-not-allowed"
              >
                <option value="">Nauşnik cihazı seçin...</option>
                {devices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={draft.routingMode === 'single'}
                onClick={() => onTestHeadphone(draft)}
                className="h-9 px-3 rounded bg-[#2A1D15] hover:bg-[#38261B] border border-orange-700/70 text-orange-400 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 whitespace-nowrap"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Nauşnik Test</span>
              </button>
            </div>
          </div>
        </div>

        {/* Sliders with Right-Click Reset */}
        <div className="bg-[#121419] border border-[#262A35] rounded p-3 space-y-2.5">
          <div
            onContextMenu={(e) => {
              e.preventDefault();
              setDraft({ ...draft, headphoneVolume: 0.85 });
            }}
            title="Sağ klik = 85%"
            className="grid grid-cols-[150px_1fr_52px] items-center gap-3 text-xs"
          >
            <span className="text-[#D4D4D8]">Nauşnik Səsi:</span>
            <input
              type="range"
              min={0}
              max={1.2}
              step={0.01}
              value={draft.headphoneVolume}
              onChange={(e) => setDraft({ ...draft, headphoneVolume: parseFloat(e.target.value) })}
              className="accent-sky-400 cursor-pointer"
            />
            <span className="font-mono-tabular text-right text-sky-400">
              {Math.round(draft.headphoneVolume * 100)}%
            </span>
          </div>

          <div
            onContextMenu={(e) => {
              e.preventDefault();
              setDraft({ ...draft, headphoneMix: 0 });
            }}
            title="Sağ klik = CUE (0%)"
            className="grid grid-cols-[150px_1fr_52px] items-center gap-3 text-xs"
          >
            <span className="text-[#D4D4D8]">CUE / MASTER Balans:</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={draft.headphoneMix}
              onChange={(e) => setDraft({ ...draft, headphoneMix: parseFloat(e.target.value) })}
              className="accent-orange-400 cursor-pointer"
            />
            <span className="font-mono-tabular text-right text-orange-400">
              {draft.headphoneMix < 0.08
                ? 'CUE'
                : draft.headphoneMix > 0.92
                  ? 'MASTER'
                  : `${Math.round(draft.headphoneMix * 100)}%`}
            </span>
          </div>
        </div>

        {statusNote && (
          <p className="text-xs text-amber-300/90 leading-relaxed">{statusNote}</p>
        )}

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => void loadDevices()}
            className="px-3 py-2 rounded bg-[#21252F] hover:bg-[#2B303D] border border-[#323847] text-xs font-semibold text-[#D4D4D8] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Cihazları Yenilə</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded bg-[#21252F] hover:bg-[#2B303D] border border-[#323847] text-xs font-semibold text-[#D4D4D8] cursor-pointer"
            >
              Ləğv et
            </button>
            <button
              type="button"
              onClick={() => {
                onApply(draft);
                onClose();
              }}
              className="px-4 py-2 rounded bg-[#162B1F] hover:bg-[#1C3828] border border-emerald-600/80 text-xs font-bold text-emerald-400 cursor-pointer"
            >
              Yadda Saxla və Tətbiq Et
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
