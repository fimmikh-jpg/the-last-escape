import { useState } from 'react';
import {
  Download,
  HardDrive,
  Play,
  Trash2,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import {
  audioEngine,
  SOUND_EFFECT_LIST,
  type SoundEffectId,
} from '../engine/audioEngine';
import type { GameSettings, GraphicsQuality, LanguageMode } from '../types/game';

interface SettingsModalProps {
  settings: GameSettings;
  isOnline: boolean;
  isInstallable: boolean;
  isInstalled: boolean;
  onInstallApp: () => void;
  onUpdate: (patch: Partial<GameSettings>) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  isOnline,
  isInstallable,
  isInstalled,
  onInstallApp,
  onUpdate,
  onResetProgress,
  onClose,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [lastPlayedId, setLastPlayedId] = useState<SoundEffectId | null>(null);

  const updateVolume = (
    patch: Partial<
      Pick<
        GameSettings,
        'musicVolume' | 'envVolume' | 'ghostVolume' | 'sfxVolume'
      >
    >,
  ) => {
    const next = {
      enabled: settings.soundEnabled,
      musicVolume: patch.musicVolume ?? settings.musicVolume,
      envVolume: patch.envVolume ?? settings.envVolume,
      ghostVolume: patch.ghostVolume ?? settings.ghostVolume,
      sfxVolume: patch.sfxVolume ?? settings.sfxVolume,
    };
    audioEngine.configure(next);
    onUpdate(patch);
  };

  const handlePlayEffect = (id: SoundEffectId) => {
    setLastPlayedId(id);
    if (!settings.soundEnabled) {
      onUpdate({ soundEnabled: true });
    }
    audioEngine.playEffectById(id);
    window.setTimeout(() => {
      setLastPlayedId((prev) => (prev === id ? null : prev));
    }, 900);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6">
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-lg border border-white/15 bg-[#0f121a] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 className="font-display text-xl text-[#ece9e2]">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded border border-white/10 text-[#969ba6] hover:bg-white/5 hover:text-white"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 text-sm">
          {/* Offline status */}
          <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <HardDrive className="h-5 w-5 text-[#93b4d4]" />
              <div>
                <div className="font-medium text-[#ece9e2]">
                  Offline Mode Ready
                </div>
                <div className="text-xs text-[#969ba6]">
                  All 100 lessons, 500 questions, 3D rooms, audio & saves run
                  locally.
                  {!isOnline && ' Currently disconnected — playing offline.'}
                </div>
              </div>
            </div>
            <WifiOff className="h-4 w-4 shrink-0 text-[#6fcf97]" />
          </div>

          {/* Install Offline App (PWA) */}
          {!isInstalled && isInstallable && (
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <div className="font-medium text-[#ece9e2]">
                  Install for Offline Play
                </div>
                <div className="text-xs text-[#969ba6]">
                  Add to your Android home screen or Windows desktop.
                </div>
              </div>
              <button
                type="button"
                onClick={onInstallApp}
                className="flex items-center gap-1.5 rounded-md bg-[#e6a94b] px-3.5 py-2 text-xs font-semibold text-[#0b0d12] hover:bg-[#f0b85e] whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" /> Install App
              </button>
            </div>
          )}

          {/* Graphics Quality */}
          <div>
            <label className="text-xs font-semibold text-[#93b4d4]">
              Graphics Quality
            </label>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => onUpdate({ graphics: g })}
                  className={`rounded-md border px-3 py-2 text-xs font-medium capitalize ${
                    settings.graphics === g
                      ? 'border-[#e6a94b] bg-[#261f14] text-white'
                      : 'border-white/12 bg-[#161a24] text-[#969ba6] hover:text-white'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
            <label className="mt-3 flex items-center justify-between text-xs text-[#c7cbd3]">
              <span>Performance Mode (low-spec phones & laptops)</span>
              <input
                type="checkbox"
                checked={settings.performanceMode}
                onChange={(e) =>
                  onUpdate({ performanceMode: e.target.checked })
                }
                className="h-4 w-4 accent-[#e6a94b]"
              />
            </label>
          </div>

          {/* Audio */}
          <div className="space-y-3 border-t border-white/10 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#93b4d4]">
                Audio &amp; Atmosphere
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.setEnabledImmediate(true);
                    if (!settings.soundEnabled) {
                      onUpdate({ soundEnabled: true });
                    }
                    audioEngine.playTestSound();
                  }}
                  className="flex items-center gap-1.5 rounded border border-[#e6a94b]/45 bg-[#241d12] px-2.5 py-1 text-xs font-medium text-[#e6a94b] hover:bg-[#302617]"
                >
                  <Play className="h-3 w-3" /> Test Audio
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !settings.soundEnabled;
                    audioEngine.setEnabledImmediate(next);
                    onUpdate({ soundEnabled: next });
                  }}
                  className={`flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium ${
                    settings.soundEnabled
                      ? 'border-[#e6a94b]/60 bg-[#261f14] text-[#f5d08a] hover:bg-[#312819]'
                      : 'border-white/15 bg-[#161a24] text-[#969ba6] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {settings.soundEnabled ? (
                    <>
                      <Volume2 className="h-3.5 w-3.5 text-[#e6a94b]" /> Sound ON
                    </>
                  ) : (
                    <>
                      <VolumeX className="h-3.5 w-3.5 text-[#969ba6]" /> Sound OFF
                    </>
                  )}
                </button>
              </div>
            </div>

            <label className="block text-xs text-[#b9bec9]">
              <div className="flex justify-between">
                <span>Background Music</span>
                <span className="tabular-nums">
                  {Math.round(settings.musicVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) =>
                  updateVolume({ musicVolume: Number(e.target.value) })
                }
                className="mt-1.5 w-full accent-[#e6a94b]"
              />
            </label>

            <label className="block text-xs text-[#b9bec9]">
              <div className="flex justify-between">
                <span>Environmental Sounds (Rain, Wind, Thunder, Creaks)</span>
                <span className="tabular-nums">
                  {Math.round(settings.envVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.envVolume}
                onChange={(e) =>
                  updateVolume({ envVolume: Number(e.target.value) })
                }
                className="mt-1.5 w-full accent-[#e6a94b]"
              />
            </label>

            <label className="block text-xs text-[#b9bec9]">
              <div className="flex justify-between">
                <span>Ghost Sounds (Movement, Appearances, Attacks, Twinkle)</span>
                <span className="tabular-nums">
                  {Math.round(settings.ghostVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.ghostVolume}
                onChange={(e) =>
                  updateVolume({ ghostVolume: Number(e.target.value) })
                }
                className="mt-1.5 w-full accent-[#e6a94b]"
              />
            </label>

            <label className="block text-xs text-[#b9bec9]">
              <div className="flex justify-between">
                <span>Gameplay Sound Effects (Footsteps, Doors, Keys, Quiz)</span>
                <span className="tabular-nums">
                  {Math.round(settings.sfxVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) =>
                  updateVolume({ sfxVolume: Number(e.target.value) })
                }
                className="mt-1.5 w-full accent-[#e6a94b]"
              />
            </label>

            <div className="pt-2">
              <div className="mb-2 flex items-center justify-between text-[11px] text-[#969ba6]">
                <span>Test Individual Horror Audio Files (Offline MP3)</span>
                <span>21 local sounds</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {SOUND_EFFECT_LIST.map((sfx) => {
                  const active = lastPlayedId === sfx.id;
                  return (
                    <button
                      key={sfx.id}
                      type="button"
                      onClick={() => handlePlayEffect(sfx.id)}
                      className={`flex items-center justify-center gap-1 rounded border px-2 py-1.5 text-[11px] font-medium transition ${
                        active
                          ? 'border-[#e6a94b] bg-[#2e2414] text-[#f5d08a]'
                          : 'border-white/10 bg-[#141822] text-[#c7cbd3] hover:border-white/25 hover:text-white'
                      }`}
                      title={sfx.file}
                    >
                      <Play className="h-2.5 w-2.5 shrink-0" />
                      <span className="truncate">{sfx.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Controls & Language */}
          <div className="space-y-3 border-t border-white/10 pt-4">
            <label className="block text-xs text-[#b9bec9]">
              <div className="flex justify-between">
                <span>Camera Look Sensitivity</span>
                <span className="tabular-nums">
                  {settings.sensitivity.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.1}
                value={settings.sensitivity}
                onChange={(e) =>
                  onUpdate({ sensitivity: Number(e.target.value) })
                }
                className="mt-1.5 w-full accent-[#e6a94b]"
              />
            </label>

            <label className="block text-xs text-[#b9bec9]">
              <div className="flex justify-between">
                <span>Final Exam Passing Score</span>
                <span className="tabular-nums">{settings.finalPassPercent}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={90}
                step={5}
                value={settings.finalPassPercent}
                onChange={(e) =>
                  onUpdate({ finalPassPercent: Number(e.target.value) })
                }
                className="mt-1.5 w-full accent-[#e6a94b]"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-xs text-[#b9bec9]">Default Language</span>
              <div className="flex gap-1 rounded bg-[#0b0d12] p-1">
                {(
                  [
                    ['en', 'English'],
                    ['roman_ur', 'Roman Urdu'],
                    ['ur', 'اردو'],
                  ] as [LanguageMode, string][]
                ).map(([l, label]) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => onUpdate({ language: l })}
                    className={`rounded px-2.5 py-1 text-xs ${
                      settings.language === l
                        ? 'bg-[#2a3244] text-[#e6a94b]'
                        : 'text-[#969ba6] hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[#b9bec9]">Touch Controls</span>
              <select
                value={settings.touchControlsMode}
                onChange={(e) =>
                  onUpdate({
                    touchControlsMode: e.target
                      .value as GameSettings['touchControlsMode'],
                  })
                }
                className="rounded border border-white/15 bg-[#0b0d12] px-2.5 py-1.5 text-xs text-white"
              >
                <option value="auto">Auto (touch devices)</option>
                <option value="always">Always Show</option>
                <option value="off">Hidden</option>
              </select>
            </div>
          </div>

          {/* Reset Progress */}
          <div className="border-t border-white/10 pt-4">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex items-center gap-2 text-xs font-medium text-[#ef6f6c] hover:text-[#ff9b99]"
              >
                <Trash2 className="h-4 w-4" /> Reset All Saved Progress
              </button>
            ) : (
              <div className="rounded-md border border-[#9b2226]/50 bg-[#221215] p-3.5 text-xs">
                <p className="text-[#ffd6d6]">
                  Are you sure? This permanently erases completed rooms, chapter
                  tests, and exam results on this device.
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetProgress();
                      setConfirmReset(false);
                    }}
                    className="rounded bg-[#9b2226] px-3 py-1.5 font-semibold text-white hover:bg-[#b52a2f]"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded border border-white/15 px-3 py-1.5 text-[#d9d5cc] hover:bg-white/5"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
