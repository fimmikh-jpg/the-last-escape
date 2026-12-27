import { useState } from 'react';
import { Award, CheckCircle2, Lock, X } from 'lucide-react';
import { CHAPTERS } from '../data/chapters';
import { getRoomsByChapter } from '../data/rooms';
import type { GameSaveData } from '../types/game';

interface MansionMapModalProps {
  save: GameSaveData;
  onSelectRoom: (roomId: number) => void;
  onEnterCorridor: (chapterId: number) => void;
  onStartChapterTest: (chapterId: number) => void;
  onStartFinalExam: () => void;
  onClose: () => void;
}

export function MansionMapModal({
  save,
  onSelectRoom,
  onEnterCorridor,
  onStartChapterTest,
  onStartFinalExam,
  onClose,
}: MansionMapModalProps) {
  const [selectedCh, setSelectedCh] = useState<number>(save.activeChapterId || 1);
  const completedSet = new Set(save.completedRooms);
  const highestUnlocked =
    save.completedRooms.length > 0
      ? Math.min(100, Math.max(...save.completedRooms) + 1)
      : 1;

  const activeChapter =
    CHAPTERS.find((c) => c.id === selectedCh) ?? CHAPTERS[0];
  const rooms = getRoomsByChapter(selectedCh);
  const chapterDoneCount = rooms.filter((r) => completedSet.has(r.id)).length;
  const chapterComplete = chapterDoneCount === rooms.length;
  const chapterTestResult = save.chapterTests[selectedCh];
  const hasKey = save.collectedKeys.includes(selectedCh);
  const gateOpen = save.unlockedGates.includes(selectedCh);
  const chapterUnlocked =
    selectedCh === 1 || save.unlockedGates.includes(selectedCh - 1);
  const allChaptersPassed =
    CHAPTERS.every((c) => save.chapterTests[c.id]?.passed) &&
    save.completedRooms.length >= 100;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-2 sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-white/15 bg-[#0f121a] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div>
            <div className="text-xs text-[#969ba6] tabular-nums">
              Mansion Blueprint · {save.completedRooms.length}/100 Rooms ·{' '}
              {save.collectedKeys.length}/8 Keys ·{' '}
              {save.unlockedGates.length}/8 Gates Unlocked
            </div>
            <h2 className="mt-0.5 font-display text-xl text-[#ece9e2] sm:text-2xl">
              Mansion Map
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded border border-white/10 text-[#969ba6] hover:bg-white/5 hover:text-white"
            aria-label="Close mansion map"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Chapter tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-white/10 bg-[#141822] px-4 py-2.5">
          {CHAPTERS.map((ch) => {
            const chRooms = getRoomsByChapter(ch.id);
            const chDone = chRooms.filter((r) => completedSet.has(r.id)).length;
            const passed = !!save.chapterTests[ch.id]?.passed;
            const kGot = save.collectedKeys.includes(ch.id);
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setSelectedCh(ch.id)}
                className={`whitespace-nowrap rounded-md px-3 py-2 text-xs font-medium transition-colors tabular-nums ${
                  selectedCh === ch.id
                    ? 'bg-[#2a3244] text-white'
                    : 'text-[#969ba6] hover:bg-white/5 hover:text-white'
                }`}
              >
                Ch {ch.id} ({chDone}/{chRooms.length})
                {kGot ? ' ⚷' : passed ? ' ✓' : ''}
              </button>
            );
          })}
        </div>

        {/* Active Chapter Header + Grid */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
            <div className="max-w-2xl">
              <h3 className="font-display text-lg text-[#ece9e2]">
                Chapter {activeChapter.id}: {activeChapter.title}
              </h3>
              <p className="mt-1 text-xs text-[#a8aeb8]">
                {activeChapter.wing} · Floor {activeChapter.floor} · Rooms{' '}
                {activeChapter.roomStart}–{activeChapter.roomEnd} ·{' '}
                {activeChapter.environmentDesc}
              </p>
              <div className="mt-1.5 text-xs text-[#8d94a3]">
                Key: {activeChapter.keyName} ({hasKey ? 'Collected' : 'Locked behind Chapter Test'}) ·{' '}
                Gate: {activeChapter.gateName} ({gateOpen ? 'Unlocked' : 'Locked'})
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {chapterUnlocked && (
                <button
                  type="button"
                  onClick={() => onEnterCorridor(activeChapter.id)}
                  className="rounded-md border border-white/20 bg-[#1b2230] px-4 py-2 text-xs font-medium text-[#ece9e2] hover:bg-[#252f42] whitespace-nowrap"
                >
                  Walk Corridor
                </button>
              )}
              <button
                type="button"
                onClick={() => onStartChapterTest(activeChapter.id)}
                disabled={!chapterComplete}
                className={`flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  chapterComplete
                    ? 'bg-[#e6a94b] text-[#0b0d12] hover:bg-[#f0b85e]'
                    : 'border border-white/10 bg-[#191d28] text-[#6d7482] cursor-not-allowed'
                }`}
              >
                <Award className="h-4 w-4" />
                {chapterTestResult?.passed
                  ? `Retake Test (${chapterTestResult.score}/${chapterTestResult.total})`
                  : chapterComplete
                    ? `Take Chapter ${activeChapter.id} Test`
                    : `Test unlocks at ${rooms.length}/${rooms.length}`}
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {rooms.map((r) => {
              const done = completedSet.has(r.id);
              const unlocked = r.id <= highestUnlocked || done;
              const isCurrent = r.id === save.currentRoomId;
              return (
                <button
                  key={r.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectRoom(r.id)}
                  className={`flex items-start justify-between gap-3 rounded-md border p-3.5 text-left transition-colors ${
                    isCurrent
                      ? 'border-[#e6a94b] bg-[#211b12]'
                      : done
                        ? 'border-[#52b788]/35 bg-[#121e19] hover:bg-[#172821]'
                        : unlocked
                          ? 'border-white/15 bg-[#151923] hover:border-[#93b4d4]/60'
                          : 'border-white/8 bg-[#10131a] opacity-55 cursor-not-allowed'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs text-[#969ba6] tabular-nums">
                      Room {r.id} · {r.wing}
                    </div>
                    <div className="mt-0.5 truncate text-sm font-medium text-[#ece9e2]">
                      {r.topic}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-[#7d8492]">
                      {r.roomName}
                    </div>
                  </div>
                  <div className="shrink-0 pt-0.5">
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 text-[#6fcf97]" />
                    ) : !unlocked ? (
                      <Lock className="h-4 w-4 text-[#585f6e]" />
                    ) : (
                      <span className="text-xs font-medium text-[#e6a94b]">
                        Open
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Final Exam Footer Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#141822] px-5 py-4">
          <div className="text-xs text-[#969ba6]">
            {allChaptersPassed
              ? 'All 100 rooms and 8 chapter tests cleared. The Final Gate awaits!'
              : 'Complete all 100 rooms and pass all 8 chapter tests to unlock the Final Examination.'}
          </div>
          <button
            type="button"
            disabled={!allChaptersPassed}
            onClick={onStartFinalExam}
            className={`rounded-md px-5 py-2 text-xs font-semibold whitespace-nowrap ${
              allChaptersPassed
                ? 'bg-[#9b2226] text-white hover:bg-[#b52a2f]'
                : 'border border-white/10 bg-[#191d28] text-[#6d7482] cursor-not-allowed'
            }`}
          >
            Final Examination
          </button>
        </div>
      </div>
    </div>
  );
}
