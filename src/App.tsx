import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  DoorOpen,
  Download,
  Flame,
  Hand,
  HelpCircle,
  KeyRound,
  LogOut,
  Map as MapIcon,
  Package,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CandleStrip } from './components/CandleStrip';
import { CertificateView } from './components/CertificateView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExamModal } from './components/ExamModal';
import { LessonDrawer } from './components/LessonDrawer';
import { MansionMapModal } from './components/MansionMapModal';
import { MansionViewport } from './components/MansionViewport';
import { PlatformKitModal } from './components/PlatformKitModal';
import { QuizModal } from './components/QuizModal';
import { SettingsModal } from './components/SettingsModal';
import { TouchControls } from './components/TouchControls';
import { CHAPTERS, getChapterById, getChapterForRoom } from './data/chapters';
import {
  buildChapterTestQuestions,
  buildFinalExamQuestions,
  getRoomById,
  getRoomsByChapter,
  TOTAL_QUESTIONS,
  TOTAL_ROOMS,
} from './data/rooms';
import { audioEngine } from './engine/audioEngine';
import { getRoomVisualConfig } from './engine/roomArchetypes';
import { speechEngine } from './engine/speechEngine';
import { useGameSave } from './hooks/useGameSave';
import { usePWAInstall } from './hooks/usePWAInstall';
import type {
  ActiveRoomSnapshot,
  CharacterCustomization,
  CinematicCaption,
  CorridorSnapshot,
  HairStyle,
  InteractionTarget,
  SceneMode,
  ScreenId,
  StudyMode,
} from './types/game';

const JACKET_COLORS = [
  { hex: '#243040', name: 'Midnight Coat' },
  { hex: '#571f22', name: 'Crimson Coat' },
  { hex: '#23362c', name: 'Pine Cloak' },
  { hex: '#342c3e', name: 'Dusk Plum' },
];

const HAIR_COLORS = [
  { hex: '#141112', name: 'Jet Black' },
  { hex: '#2b1b13', name: 'Dark Brown' },
  { hex: '#59371e', name: 'Chestnut' },
  { hex: '#8f6234', name: 'Auburn' },
  { hex: '#b59155', name: 'Golden' },
];

const SKIN_TONES = [
  { hex: '#f0cdb6', name: 'Fair' },
  { hex: '#e2bb9c', name: 'Light Warm' },
  { hex: '#d4a37d', name: 'Wheatish' },
  { hex: '#b57e58', name: 'Olive Tan' },
  { hex: '#7c5137', name: 'Deep Brown' },
];

const EYE_COLORS = [
  { hex: '#2d1c12', name: 'Dark Brown' },
  { hex: '#5a3a21', name: 'Amber Hazel' },
  { hex: '#3a5d42', name: 'Forest Green' },
  { hex: '#3b5c7a', name: 'Slate Blue' },
  { hex: '#4a4e57', name: 'Storm Grey' },
];

const BOY_HAIRSTYLES: Array<{ id: HairStyle; label: string }> = [
  { id: 'short_classic', label: 'Classic' },
  { id: 'layered_messy', label: 'Layered' },
  { id: 'side_part', label: 'Side Part' },
];

const GIRL_HAIRSTYLES: Array<{ id: HairStyle; label: string }> = [
  { id: 'long_flowing', label: 'Long' },
  { id: 'side_braid', label: 'Braid' },
  { id: 'low_ponytail', label: 'Ponytail' },
];

const LANTERN_COLORS = [
  { hex: '#d99a45', name: 'Oil Amber' },
  { hex: '#88a8c7', name: 'Moonlight' },
  { hex: '#cc6e47', name: 'Ember' },
];

const INSTRUCTIONS_TEXT =
  'Welcome to The Last Escape. You are trapped inside an abandoned haunted mansion containing 100 rooms across 8 themed wings. After the opening story, explore each dark corridor using WASD or Arrow keys on Windows, or the on-screen directional arrows on Android. Approach unlocked room doors and interact to enter. Study each C++ lesson by reading, listening, or both, then pass five quiz questions. You carry seven candles in every room — wrong answers snuff candles and draw the ghost closer. When you clear a room, physically walk through the open doorway back into the corridor. After finishing a chapter and passing its test, collect the physical chapter key from the pedestal, unlock the chapter gate, and walk through to the next wing. Conquer all 100 rooms, eight chapter tests, and the final exam to escape the night.';

export function AppContent() {
  const {
    save,
    startNewGame,
    updateProfile,
    markIntroWatched,
    setCurrentRoom,
    setActiveChapter,
    markLessonComplete,
    markRoomComplete,
    recordChapterTest,
    collectChapterKey,
    unlockChapterGate,
    recordFinalExam,
    updateSettings,
    resetProgress,
  } = useGameSave();
  const pwa = usePWAInstall();

  const [screen, setScreen] = useState<ScreenId>('title');
  const [draftName, setDraftName] = useState(save.playerName || '');
  const [draftChar, setDraftChar] = useState<CharacterCustomization>(
    save.character,
  );
  const [studioCloseup, setStudioCloseup] = useState(false);
  const [instructionsMode, setInstructionsMode] = useState<StudyMode>('read');
  const [readingInstructions, setReadingInstructions] = useState(false);

  // Gameplay state
  const [candles, setCandles] = useState(7);
  const [roomEscaped, setRoomEscaped] = useState(false);
  const [interactionTarget, setInteractionTarget] = useState<InteractionTarget>({
    kind: 'none',
  });
  const [touchMove, setTouchMove] = useState({ x: 0, y: 0 });
  const [touchLook, setTouchLook] = useState({ x: 0, y: 0 });
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [corridorSpawn, setCorridorSpawn] = useState<{
    at: 'start' | 'return_from_room' | 'after_gate';
    returnRoomId?: number;
  }>({ at: 'start' });
  const [gateUnlockNonce, setGateUnlockNonce] = useState(0);
  const [openDoorTarget, setOpenDoorTarget] = useState<{
    roomId: number;
    nonce: number;
  } | null>(null);
  const [toastBanner, setToastBanner] = useState<{
    title: string;
    detail: string;
  } | null>(null);
  const [caption, setCaption] = useState<CinematicCaption | null>(null);

  // Modals / overlays
  const [lessonOpen, setLessonOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [kitOpen, setKitOpen] = useState(false);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);
  const [activeChapterTestId, setActiveChapterTestId] = useState<number | null>(
    null,
  );
  const [finalExamOpen, setFinalExamOpen] = useState(false);
  const [gameOverPhase, setGameOverPhase] = useState<'none' | 'cinematic' | 'overlay'>('none');

  const activeRoom = useMemo(
    () => getRoomById(save.currentRoomId),
    [save.currentRoomId],
  );
  const activeRoomVisual = useMemo(
    () => getRoomVisualConfig(activeRoom.id, activeRoom.chapterId),
    [activeRoom.id, activeRoom.chapterId],
  );
  const activeChapter = useMemo(
    () => getChapterById(save.activeChapterId || getChapterForRoom(activeRoom.id).id),
    [save.activeChapterId, activeRoom.id],
  );

  const highestUnlockedRoom = useMemo(
    () =>
      save.completedRooms.length > 0
        ? Math.min(100, Math.max(...save.completedRooms) + 1)
        : 1,
    [save.completedRooms],
  );

  const roomSnapshot: ActiveRoomSnapshot | null = useMemo(
    () =>
      screen === 'play'
        ? {
            roomId: activeRoom.id,
            chapterId: activeRoom.chapterId,
            roomName: activeRoom.roomName,
            topic: activeRoom.topic,
            theme: activeRoom.theme,
            accentHex: activeRoom.accentHex,
            candles,
            escaped: roomEscaped,
            ghostLevel: Math.max(0, 7 - candles),
          }
        : null,
    [screen, activeRoom, candles, roomEscaped],
  );

  const corridorSnapshot: CorridorSnapshot | null = useMemo(() => {
    if (screen !== 'corridor') return null;
    const chRooms = getRoomsByChapter(activeChapter.id);
    const completedSet = new Set(save.completedRooms);
    const passedTest = !!save.chapterTests[activeChapter.id]?.passed;
    const keyCollected = save.collectedKeys.includes(activeChapter.id);
    const gateUnlocked = save.unlockedGates.includes(activeChapter.id);
    const allChaptersPassed =
      CHAPTERS.every((c) => save.chapterTests[c.id]?.passed) &&
      save.completedRooms.length >= 100;

    return {
      chapterId: activeChapter.id,
      rooms: chRooms.map((r) => ({
        id: r.id,
        topic: r.topic,
        unlocked: r.id <= highestUnlockedRoom || completedSet.has(r.id),
        completed: completedSet.has(r.id),
      })),
      currentRoomId: save.currentRoomId,
      keyAvailableToCollect: passedTest,
      keyCollected,
      gateUnlocked,
      isFinalChapter: activeChapter.id === 8,
      finalExamUnlocked: allChaptersPassed,
      spawnAt: corridorSpawn.at,
      returnRoomId: corridorSpawn.returnRoomId,
    };
  }, [screen, activeChapter.id, save, highestUnlockedRoom, corridorSpawn]);

  const chapterTestQuestions = useMemo(
    () =>
      activeChapterTestId
        ? buildChapterTestQuestions(activeChapterTestId)
        : [],
    [activeChapterTestId],
  );
  const finalExamQuestions = useMemo(
    () => (finalExamOpen ? buildFinalExamQuestions() : []),
    [finalExamOpen],
  );

  useEffect(() => {
    setIsTouchDevice(
      'ontouchstart' in window || navigator.maxTouchPoints > 0,
    );
  }, []);

  useEffect(() => {
    audioEngine.configure({
      enabled: save.settings.soundEnabled,
      musicVolume: save.settings.musicVolume,
      envVolume: save.settings.envVolume,
      ghostVolume: save.settings.ghostVolume,
      sfxVolume: save.settings.sfxVolume,
    });
  }, [
    save.settings.soundEnabled,
    save.settings.musicVolume,
    save.settings.envVolume,
    save.settings.ghostVolume,
    save.settings.sfxVolume,
  ]);

  // Reliable global first-gesture unlock so horror audio plays immediately offline
  useEffect(() => {
    const unlockAudio = () => {
      if (save.settings.soundEnabled) {
        audioEngine.unlock();
      }
    };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, [save.settings.soundEnabled]);

  const showToast = useCallback((title: string, detail: string) => {
    setToastBanner({ title, detail });
    window.setTimeout(() => {
      setToastBanner((prev) => (prev?.title === title ? null : prev));
    }, 4200);
  }, []);

  const enterCorridor = useCallback(
    (
      chapterId: number,
      at: 'start' | 'return_from_room' | 'after_gate' = 'start',
      returnRoomId?: number,
    ) => {
      audioEngine.startAmbient();
      audioEngine.playClick();
      setActiveChapter(chapterId);
      setCorridorSpawn({ at, returnRoomId });
      setMapOpen(false);
      setPauseOpen(false);
      setLessonOpen(false);
      setQuizOpen(false);
      setScreen('corridor');
    },
    [setActiveChapter],
  );

  const enterRoom = useCallback(
    (roomId: number) => {
      const ch = getChapterForRoom(roomId);
      audioEngine.startAmbient();
      audioEngine.playDoorOpenCreak();
      setCurrentRoom(roomId, ch.id);
      setCandles(7);
      setRoomEscaped(false);
      setGameOverPhase('none');
      setCaption(null);
      setMapOpen(false);
      setPauseOpen(false);
      setLessonOpen(false);
      setQuizOpen(false);
      setScreen('play');
    },
    [setCurrentRoom],
  );

  const handlePrimaryInteract = useCallback(() => {
    if (screen === 'play') {
      if (interactionTarget.kind === 'exit_door' && interactionTarget.unlocked) {
        enterCorridor(activeRoom.chapterId, 'return_from_room', activeRoom.id);
      } else if (interactionTarget.kind === 'exit_door' && !interactionTarget.unlocked) {
        audioEngine.playClick();
        setQuizOpen(true);
      } else {
        audioEngine.playClick();
        setLessonOpen(true);
      }
      return;
    }

    if (screen === 'corridor') {
      if (interactionTarget.kind === 'room_door') {
        if (!interactionTarget.unlocked) {
          showToast(
            'Door Locked',
            'Complete the previous rooms first to unseal this door.',
          );
          audioEngine.playDoorLock();
          return;
        }
        setOpenDoorTarget({
          roomId: interactionTarget.roomId,
          nonce: Date.now(),
        });
        window.setTimeout(() => enterRoom(interactionTarget.roomId), 420);
      } else if (interactionTarget.kind === 'key_pedestal') {
        collectChapterKey(interactionTarget.chapterId);
        audioEngine.playKeyPickup();
        const ch = getChapterById(interactionTarget.chapterId);
        showToast(
          `KEY ACQUIRED: ${ch.keyName}`,
          `Walk to the end of the corridor to unlock ${ch.gateName}.`,
        );
      } else if (interactionTarget.kind === 'chapter_gate') {
        const ch = getChapterById(interactionTarget.chapterId);
        if (interactionTarget.isFinal) {
          const allTestsDone =
            CHAPTERS.every((c) => save.chapterTests[c.id]?.passed) &&
            save.completedRooms.length >= 100;
          if (!allTestsDone) {
            showToast(
              'Final Gate Sealed',
              'Clear all 100 rooms and pass all 8 chapter tests to challenge the Final Exam.',
            );
            audioEngine.playDoorLock();
            return;
          }
          if (!save.finalExam?.passed) {
            setFinalExamOpen(true);
            return;
          }
          setScreen('ending');
          return;
        }

        if (save.unlockedGates.includes(ch.id)) {
          enterCorridor(ch.id + 1, 'after_gate');
          return;
        }
        if (!interactionTarget.hasKey) {
          const chRooms = getRoomsByChapter(ch.id);
          const allCleared = chRooms.every((r) =>
            save.completedRooms.includes(r.id),
          );
          if (allCleared && !save.chapterTests[ch.id]?.passed) {
            setActiveChapterTestId(ch.id);
          } else {
            showToast(
              `${ch.gateName} Locked`,
              `Clear all rooms in Chapter ${ch.id}, pass the Chapter Test, and collect the ${ch.keyName}.`,
            );
            audioEngine.playDoorLock();
          }
          return;
        }
        // Trigger 3D Key Insertion + Gate Opening animation!
        unlockChapterGate(ch.id);
        setGateUnlockNonce((n) => n + 1);
        showToast(
          `${ch.gateName} Unlocked`,
          `Walk forward through the open gate to enter Chapter ${ch.id + 1}!`,
        );
      }
    }
  }, [
    screen,
    interactionTarget,
    activeRoom,
    save,
    enterCorridor,
    enterRoom,
    collectChapterKey,
    unlockChapterGate,
    showToast,
  ]);

  const handleWalkedOutRoom = useCallback(() => {
    audioEngine.playDoorOpenCreak();
    showToast(
      `Exited Room ${activeRoom.id}`,
      'Walk through the corridor to reach the next room door or chapter gate.',
    );
    enterCorridor(activeRoom.chapterId, 'return_from_room', activeRoom.id);
  }, [activeRoom, enterCorridor, showToast]);

  const handleWalkedThroughGate = useCallback(
    (chapterId: number) => {
      if (chapterId < 8) {
        const nextCh = getChapterById(chapterId + 1);
        audioEngine.playDoorOpenCreak();
        showToast(
          `Chapter ${nextCh.id}: ${nextCh.wing}`,
          nextCh.environmentDesc,
        );
        enterCorridor(chapterId + 1, 'after_gate');
      } else {
        setScreen('ending');
      }
    },
    [enterCorridor, showToast],
  );

  // Keyboard shortcuts during 3D exploration (E interact, Esc pause)
  useEffect(() => {
    if (screen !== 'play' && screen !== 'corridor') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Escape') {
        if (lessonOpen) setLessonOpen(false);
        else if (quizOpen) setQuizOpen(false);
        else if (mapOpen) setMapOpen(false);
        else if (settingsOpen) setSettingsOpen(false);
        else setPauseOpen((p) => !p);
      } else if (
        e.code === 'KeyE' &&
        !lessonOpen &&
        !quizOpen &&
        !mapOpen &&
        !pauseOpen
      ) {
        handlePrimaryInteract();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    screen,
    lessonOpen,
    quizOpen,
    mapOpen,
    pauseOpen,
    settingsOpen,
    handlePrimaryInteract,
  ]);

  const handleWrongAnswer = () => {
    audioEngine.playCandleExtinguish();
    const next = Math.max(0, candles - 1);
    setCandles(next);
    if (next === 0) {
      setQuizOpen(false);
      setLessonOpen(false);
      setGameOverPhase('cinematic');
    }
  };

  const handleRestartRoom = useCallback(() => {
    audioEngine.playClick();
    setCandles(7);
    setRoomEscaped(false);
    setGameOverPhase('none');
    setCaption(null);
    setQuizOpen(false);
    setLessonOpen(false);
    setPauseOpen(false);
    setScreen('play');
  }, []);

  const handleToggleSound = useCallback(() => {
    const next = !save.settings.soundEnabled;
    // Call synchronously inside user gesture so browsers immediately unlock Web Audio!
    audioEngine.setEnabledImmediate(next);
    updateSettings({ soundEnabled: next });
  }, [save.settings.soundEnabled, updateSettings]);

  const handleRoomCleared = () => {
    audioEngine.playDoorUnlock();
    setRoomEscaped(true);
    markRoomComplete(activeRoom.id, candles);
  };

  const sceneMode: SceneMode =
    screen === 'character'
      ? 'character'
      : screen === 'intro'
        ? 'intro'
        : screen === 'mansion_overview'
          ? 'overview'
          : screen === 'corridor'
            ? 'corridor'
            : screen === 'play'
              ? gameOverPhase === 'cinematic' || gameOverPhase === 'overlay'
                ? 'gameover'
                : 'room'
              : screen === 'ending'
                ? 'ending'
                : screen === 'victory'
                  ? 'victory'
                  : 'title';

  const enginePaused =
    pauseOpen ||
    lessonOpen ||
    mapOpen ||
    settingsOpen ||
    kitOpen ||
    activeChapterTestId !== null ||
    finalExamOpen;

  const anyModalOpen =
    enginePaused ||
    quizOpen ||
    gameOverPhase !== 'none';

  const showTouchControls =
    (screen === 'play' || screen === 'corridor') &&
    !anyModalOpen &&
    (save.settings.touchControlsMode === 'always' ||
      (save.settings.touchControlsMode === 'auto' && isTouchDevice));

  const getInteractPrompt = (): string | null => {
    if (interactionTarget.kind === 'lectern') return 'Study Lesson (E)';
    if (interactionTarget.kind === 'exit_door') {
      return interactionTarget.unlocked
        ? 'Walk Through Open Door to Corridor (E)'
        : 'Door Locked — Take Room Quiz (E)';
    }
    if (interactionTarget.kind === 'room_door') {
      return interactionTarget.unlocked
        ? `Enter Room ${interactionTarget.roomId}: ${interactionTarget.topic} (E)`
        : `Room ${interactionTarget.roomId} — Locked`;
    }
    if (interactionTarget.kind === 'key_pedestal') {
      return `Collect ${interactionTarget.keyName} (E)`;
    }
    if (interactionTarget.kind === 'chapter_gate') {
      if (interactionTarget.isFinal) {
        return 'Approach Final Main Exit Gate (E)';
      }
      return interactionTarget.hasKey
        ? `Insert Key & Unlock ${interactionTarget.gateName} (E)`
        : `${interactionTarget.gateName} — Needs Key (E)`;
    }
    return null;
  };

  const passedTestsCount = CHAPTERS.filter(
    (c) => save.chapterTests[c.id]?.passed,
  ).length;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#07090e] text-[#ece9e2]">
      {/* Persistent 3D WebGL Horror World */}
      <MansionViewport
        mode={sceneMode}
        paused={enginePaused}
        quizActive={quizOpen && screen === 'play' && gameOverPhase === 'none'}
        studioCloseup={screen === 'character' && studioCloseup}
        character={screen === 'character' ? draftChar : save.character}
        roomSnapshot={roomSnapshot}
        corridorSnapshot={corridorSnapshot}
        graphics={save.settings.graphics}
        performanceMode={save.settings.performanceMode}
        sensitivity={save.settings.sensitivity}
        touchMove={touchMove}
        touchLook={touchLook}
        gateUnlockNonce={gateUnlockNonce}
        openDoorTarget={openDoorTarget}
        onInteractionTarget={setInteractionTarget}
        onWalkedOutRoom={handleWalkedOutRoom}
        onWalkedThroughGate={handleWalkedThroughGate}
        onCinematicCaption={setCaption}
        onIntroComplete={() => {
          markIntroWatched();
          setScreen('mansion_overview');
        }}
        onGameOverComplete={() => {
          setCaption(null);
          setGameOverPhase('overlay');
        }}
        onEndingComplete={() => {
          setScreen('victory');
        }}
      />

      {/* 3D Non-Graphic Game Over Cinematic Fade & Overlay */}
      {gameOverPhase !== 'none' && (
        <div
          className={`fixed inset-0 z-40 flex flex-col items-center justify-center p-6 transition-colors duration-[1800ms] ${
            gameOverPhase === 'overlay' ? 'bg-black/95' : 'bg-black/35 pointer-events-none'
          }`}
        >
          {gameOverPhase === 'cinematic' ? (
            <div className="mt-auto mb-10 text-center drop-shadow-[0_4px_24px_rgba(0,0,0,0.95)]">
              <div className="font-display text-3xl font-bold tracking-wider text-[#f0d9d9] sm:text-5xl">
                {caption?.heading || 'ALL SEVEN CANDLES ARE OUT'}
              </div>
              <p className="mt-2 text-sm text-[#e6b3b3]">
                {caption?.line || 'Darkness closes in as the ghost reaches you…'}
              </p>
            </div>
          ) : (
            <div className="w-full max-w-md rounded-lg border border-[#9b2226]/65 bg-[#120c0f] p-7 text-center shadow-2xl">
              <AlertTriangle className="mx-auto h-12 w-12 text-[#d94848]" />
              <div className="mt-2 text-xs tracking-wider text-[#d9a452]">
                GAME OVER · ROOM {activeRoom.id}
              </div>
              <h2 className="mt-1 font-display text-2xl text-[#ece9e2]">
                The Darkness Caught Up
              </h2>
              <p className="mt-2 text-sm text-[#a6abb5]">
                All seven candles went out on{' '}
                <span className="text-white">{activeRoom.topic}</span>. Review
                the lesson or retry with all seven candles relit. Your saved
                progress is safe.
              </p>
              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setCandles(7);
                    setRoomEscaped(false);
                    setGameOverPhase('none');
                    setLessonOpen(true);
                  }}
                  className="flex items-center justify-center gap-2 rounded-md border border-white/15 bg-[#1b202b] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#252c3b] whitespace-nowrap"
                >
                  <BookOpen className="h-4 w-4" /> Review Lesson
                </button>
                <button
                  type="button"
                  onClick={handleRestartRoom}
                  className="flex items-center justify-center gap-2 rounded-md bg-[#9b2226] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#b52a2f] whitespace-nowrap"
                >
                  <RotateCcw className="h-4 w-4" /> Replay Room
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setGameOverPhase('none');
                  setScreen('title');
                }}
                className="mt-4 text-xs text-[#969ba6] hover:text-white"
              >
                Main Menu
              </button>
            </div>
          )}
        </div>
      )}

      {/* Cinematic Subtitles & Trap Reveal Overlay (Intro & Ending) */}
      {(screen === 'intro' || screen === 'ending') && (
        <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-6 sm:p-10">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setCaption(null);
                if (screen === 'intro') {
                  markIntroWatched();
                  setScreen('mansion_overview');
                } else {
                  setScreen('victory');
                }
              }}
              className="pointer-events-auto rounded-md border border-white/25 bg-[#0b0e14]/85 px-4 py-2 text-xs font-medium text-[#e5e2dc] hover:bg-[#1a1f2b]"
            >
              Skip Cinematic
            </button>
          </div>

          {caption && (
            <div className="mx-auto max-w-2xl text-center">
              {caption.emphasis ? (
                <div className="space-y-2 drop-shadow-[0_4px_24px_rgba(0,0,0,0.95)]">
                  <div className="font-display text-3xl font-bold tracking-wider text-[#f0e6d2] sm:text-5xl">
                    {caption.heading}
                  </div>
                  {caption.lines?.map((l, i) => (
                    <div
                      key={i}
                      className="font-display text-lg tracking-widest text-[#d9a452] sm:text-2xl"
                    >
                      {l}
                    </div>
                  ))}
                  <p className="pt-2 text-sm text-[#c7cbd3]">{caption.line}</p>
                </div>
              ) : (
                <div className="rounded-md bg-[#07090e]/82 px-5 py-3 text-sm tracking-wide text-[#ece9e2] border border-white/10">
                  {caption.line}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===================== SCREEN 1: TITLE ===================== */}
      {screen === 'title' && (
        <div className="relative z-10 flex h-full flex-col justify-between bg-gradient-to-t from-[#07090e]/92 via-[#07090e]/22 to-[#07090e]/55 p-6 sm:p-10">
          <header className="flex items-center justify-between gap-6">
            <span className="font-display text-base tracking-wide text-[#ece9e2] whitespace-nowrap shrink-0">
              The Last Escape
            </span>
            <nav className="hidden items-center gap-6 text-xs font-medium text-[#c7cbd3] md:flex">
              <button
                type="button"
                onClick={() => setScreen('instructions')}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Instructions
              </button>
              <button
                type="button"
                onClick={() => setMapOpen(true)}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Mansion Map
              </button>
              <button
                type="button"
                onClick={() => setKitOpen(true)}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Godot &amp; Play Kit
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Settings
              </button>
            </nav>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleToggleSound}
                className="flex h-9 items-center gap-1.5 rounded-md border border-white/15 bg-[#0e1118]/85 px-3 text-xs font-medium text-[#ece9e2] hover:bg-[#1a1f2b] whitespace-nowrap"
                aria-label="Toggle Sound"
              >
                {save.settings.soundEnabled ? (
                  <>
                    <Volume2 className="h-3.5 w-3.5 text-[#e6a94b]" />
                    <span className="hidden sm:inline">Sound ON</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="h-3.5 w-3.5 text-[#969ba6]" />
                    <span className="hidden sm:inline">Sound OFF</span>
                  </>
                )}
              </button>
              {!pwa.isInstalled && (pwa.isInstallable || pwa.isIOS) && (
                <button
                  type="button"
                  onClick={() =>
                    pwa.isInstallable ? pwa.install() : setIosGuideOpen(true)
                  }
                  className="flex items-center gap-1.5 rounded-md border border-[#d99a45]/45 bg-[#191611] px-3 py-1.5 text-xs font-medium text-[#d99a45] hover:bg-[#241f16] whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" /> Install App
                </button>
              )}
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="flex h-9 w-9 items-center justify-center rounded-md border border-white/15 bg-[#0e1118]/80 text-[#d9d5cc] md:hidden"
                aria-label="Settings"
              >
                <Settings className="h-4 w-4" />
              </button>
            </div>
          </header>

          <main className="mx-auto max-w-2xl text-center">
            <h1 className="font-display text-4xl font-bold tracking-wide text-[#ece9e2] sm:text-6xl text-balance drop-shadow-[0_6px_28px_rgba(0,0,0,0.92)]">
              The Last Escape
            </h1>
            <p className="mt-4 text-sm font-medium tracking-[0.22em] text-[#d9a452] sm:text-base">
              LEARN. SURVIVE. ESCAPE.
            </p>
            <div className="mt-2 text-xs text-[#b9c2cf] tabular-nums">
              100 unique rooms · 8 haunted wings · 500 C++ questions · Offline playable
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  audioEngine.unlock();
                  audioEngine.playClick();
                  setScreen('instructions');
                }}
                className="rounded-md bg-[#8f2226] px-8 py-3 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-[#aa292d] whitespace-nowrap"
              >
                {save.hasStarted ? 'New Game' : 'Start Game'}
              </button>
              {save.hasStarted && (
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlock();
                    audioEngine.playClick();
                    enterCorridor(save.activeChapterId || 1, 'start');
                  }}
                  className="rounded-md border border-white/25 bg-[#10141c]/90 px-6 py-3 text-sm font-medium text-[#ece9e2] transition-colors hover:bg-[#1a202e] whitespace-nowrap"
                >
                  Continue
                </button>
              )}
              <button
                type="button"
                onClick={() => setKitOpen(true)}
                className="rounded-md border border-[#d9a452]/40 bg-[#171410]/90 px-5 py-3 text-xs font-medium text-[#e6c47f] transition-colors hover:bg-[#231d15] whitespace-nowrap md:hidden"
              >
                Export &amp; Store Kit
              </button>
            </div>
          </main>

          <footer className="flex flex-wrap items-center justify-between gap-4 text-xs text-[#969ba6]">
            <span>{pwa.isOnline ? 'Offline Ready' : 'Offline Mode Active'}</span>
            <span className="tabular-nums">
              {TOTAL_ROOMS} Topics · {TOTAL_QUESTIONS} Quizzes
            </span>
          </footer>
        </div>
      )}

      {/* ===================== SCREEN 2: INSTRUCTIONS ===================== */}
      {screen === 'instructions' && (
        <div className="relative z-20 flex h-full items-center justify-center bg-black/75 p-4 sm:p-6">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-white/15 bg-[#0e1118] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
              <div>
                <div className="text-xs text-[#969ba6]">Before You Enter</div>
                <h2 className="font-display text-2xl text-[#ece9e2]">
                  How To Survive the Mansion
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  speechEngine.stop();
                  setReadingInstructions(false);
                  setScreen('title');
                }}
                className="flex h-9 w-9 items-center justify-center rounded border border-white/10 text-[#969ba6] hover:text-white"
                aria-label="Back to title"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-b border-white/10 bg-[#131720] px-6 py-3 text-xs">
              {(
                [
                  ['read', 'Read Instructions'],
                  ['listen', 'Listen to Instructions'],
                  ['both', 'Read + Listen'],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setInstructionsMode(m);
                    if (m === 'listen' || m === 'both') {
                      setReadingInstructions(true);
                      speechEngine.speak(INSTRUCTIONS_TEXT, {
                        onEnd: () => setReadingInstructions(false),
                        onError: () => setReadingInstructions(false),
                      });
                    } else {
                      speechEngine.stop();
                      setReadingInstructions(false);
                    }
                  }}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium ${
                    instructionsMode === m
                      ? 'bg-[#283040] text-[#e6a94b]'
                      : 'text-[#a6abb5] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {m !== 'read' && <Volume2 className="h-3.5 w-3.5" />}
                  {label}
                </button>
              ))}
              {readingInstructions && (
                <button
                  type="button"
                  onClick={() => {
                    speechEngine.stop();
                    setReadingInstructions(false);
                  }}
                  className="ml-auto text-xs text-[#ef6f6c] hover:underline"
                >
                  Stop Audio
                </button>
              )}
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-sm leading-relaxed text-[#d9d5cc]">
              {instructionsMode === 'listen' ? (
                <div className="py-8 text-center">
                  <Volume2 className="mx-auto h-10 w-10 text-[#e6a94b]" />
                  <p className="mt-3 text-xs text-[#969ba6]">
                    Playing instructions via offline device voice synthesizer.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-md border border-white/10 bg-[#131720] p-4">
                    <h3 className="text-xs font-semibold text-[#e6a94b]">
                      Walk &amp; Escape Physically
                    </h3>
                    <p className="mt-1.5 text-xs text-[#b9bec9]">
                      Explore dark hallways lined with room doors. Clear each
                      room, physically walk out through its open door, then
                      enter the next room yourself.
                    </p>
                  </div>
                  <div className="rounded-md border border-white/10 bg-[#131720] p-4">
                    <h3 className="text-xs font-semibold text-[#e6a94b]">
                      Collect Keys &amp; Unlock Gates
                    </h3>
                    <p className="mt-1.5 text-xs text-[#b9bec9]">
                      Each chapter ends with a test. Pass it to spawn the
                      physical key pedestal, collect the key, unlock the chapter
                      gate, and walk into the next wing.
                    </p>
                  </div>
                  <div className="rounded-md border border-white/10 bg-[#131720] p-4">
                    <h3 className="text-xs font-semibold text-[#88a8c7]">
                      7 Candles &amp; Roaming Ghost
                    </h3>
                    <p className="mt-1.5 text-xs text-[#b9bec9]">
                      Wrong answers extinguish candles and draw the ghost
                      closer. It also stalks the corridors — listen carefully
                      for whispers and breathing.
                    </p>
                  </div>
                  <div className="rounded-md border border-white/10 bg-[#131720] p-4">
                    <h3 className="text-xs font-semibold text-[#88a8c7]">
                      Controls (PC &amp; Android)
                    </h3>
                    <p className="mt-1.5 text-xs text-[#b9bec9]">
                      PC: WASD/Arrows move, drag mouse to look, E interact, Esc
                      pause. Android: explicit UP/DOWN/LEFT/RIGHT arrows, rotate
                      camera, Interact, Door, and Pause buttons.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-white/10 bg-[#131720] px-6 py-4">
              <button
                type="button"
                onClick={() => {
                  speechEngine.stop();
                  setScreen('title');
                }}
                className="text-xs text-[#969ba6] hover:text-white"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => {
                  speechEngine.stop();
                  audioEngine.playClick();
                  setScreen('character');
                }}
                className="rounded-md bg-[#e6a94b] px-6 py-2.5 text-sm font-semibold text-[#0b0d12] hover:bg-[#f0b85e]"
              >
                Continue to Character
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== SCREEN 3: CHARACTER SELECTION ===================== */}
      {screen === 'character' && (
        <div className="pointer-events-none relative z-20 flex h-full flex-col justify-between p-4 sm:p-6">
          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs text-[#969ba6]">Drag to rotate character</div>
              <h2 className="font-display text-2xl text-[#ece9e2] sm:text-3xl">
                Choose Your Explorer
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStudioCloseup((v) => !v)}
                className={`rounded-md border px-3.5 py-2 text-xs font-medium whitespace-nowrap ${
                  studioCloseup
                    ? 'border-[#e6a94b] bg-[#261f14] text-[#f5d595]'
                    : 'border-white/15 bg-[#0e1118]/90 text-[#d9d5cc] hover:text-white'
                }`}
              >
                {studioCloseup ? 'Full Body' : 'Face Close-Up'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStudioCloseup(false);
                  setScreen('instructions');
                }}
                className="rounded-md border border-white/15 bg-[#0e1118]/90 px-4 py-2 text-xs text-[#d9d5cc] hover:text-white"
              >
                Back
              </button>
            </div>
          </div>

          <div className="pointer-events-auto mx-auto w-full max-w-5xl rounded-lg border border-white/15 bg-[#0e1118]/94 p-3.5 shadow-2xl sm:p-4">
            {/* Row 1: Name, Gender, Hairstyle, Coat, Lantern, Begin Story */}
            <div className="grid gap-3 md:grid-cols-12 md:items-end">
              <div className="md:col-span-2">
                <label className="block text-[11px] text-[#969ba6]">Nickname</label>
                <input
                  type="text"
                  maxLength={20}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="Explorer"
                  className="mt-1 w-full rounded-md border border-white/15 bg-[#080a0e] px-2.5 py-1.5 text-xs text-white focus:border-[#e6a94b] focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <div className="text-[11px] text-[#969ba6]">Character</div>
                <div className="mt-1 grid grid-cols-2 gap-1.5">
                  {(['boy', 'girl'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() =>
                        setDraftChar((c) => ({
                          ...c,
                          gender: g,
                          hairStyle: g === 'girl' ? 'long_flowing' : 'short_classic',
                        }))
                      }
                      className={`rounded-md border py-1.5 text-xs font-medium capitalize ${
                        draftChar.gender === g
                          ? 'border-[#e6a94b] bg-[#261f14] text-white'
                          : 'border-white/12 bg-[#141822] text-[#969ba6]'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              <div className="md:col-span-3">
                <div className="text-[11px] text-[#969ba6]">Hairstyle</div>
                <div className="mt-1 grid grid-cols-3 gap-1.5">
                  {(draftChar.gender === 'girl' ? GIRL_HAIRSTYLES : BOY_HAIRSTYLES).map((hs) => (
                    <button
                      key={hs.id}
                      type="button"
                      onClick={() =>
                        setDraftChar((c) => ({ ...c, hairStyle: hs.id }))
                      }
                      className={`rounded-md border py-1.5 text-[11px] font-medium whitespace-nowrap ${
                        (draftChar.hairStyle ||
                          (draftChar.gender === 'girl' ? 'long_flowing' : 'short_classic')) === hs.id
                          ? 'border-[#e6a94b] bg-[#261f14] text-white'
                          : 'border-white/12 bg-[#141822] text-[#969ba6] hover:text-white'
                      }`}
                    >
                      {hs.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="md:col-span-2">
                <div className="text-[11px] text-[#969ba6]">Coat &amp; Lantern</div>
                <div className="mt-1.5 flex items-center gap-1.5">
                  {JACKET_COLORS.map((j) => (
                    <button
                      key={j.hex}
                      type="button"
                      title={j.name}
                      onClick={() =>
                        setDraftChar((c) => ({ ...c, jacketColor: j.hex }))
                      }
                      className={`h-6 w-6 rounded-full border-2 ${
                        draftChar.jacketColor === j.hex
                          ? 'scale-110 border-[#e6a94b]'
                          : 'border-white/25'
                      }`}
                      style={{ backgroundColor: j.hex }}
                      aria-label={j.name}
                    />
                  ))}
                  <span className="mx-0.5 h-4 w-px bg-white/15" />
                  {LANTERN_COLORS.map((l) => (
                    <button
                      key={l.hex}
                      type="button"
                      title={l.name}
                      onClick={() =>
                        setDraftChar((c) => ({ ...c, lanternColor: l.hex }))
                      }
                      className={`h-5 w-5 rounded-full border-2 ${
                        draftChar.lanternColor === l.hex
                          ? 'border-white'
                          : 'border-white/20'
                      }`}
                      style={{ backgroundColor: l.hex }}
                      aria-label={`Lantern ${l.name}`}
                    />
                  ))}
                </div>
              </div>

              <div className="md:col-span-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlock();
                    audioEngine.playClick();
                    setStudioCloseup(false);
                    if (save.hasStarted) {
                      updateProfile(draftName || 'Explorer', draftChar);
                    } else {
                      startNewGame(draftName || 'Explorer', draftChar);
                    }
                    setScreen('intro');
                  }}
                  className="w-full rounded-md bg-[#8f2226] px-5 py-2 text-sm font-semibold text-white hover:bg-[#aa292d] whitespace-nowrap md:w-auto"
                >
                  Begin Story
                </button>
              </div>
            </div>

            {/* Row 2: Skin Tone, Eye Color, Hair Color */}
            <div className="mt-3 grid gap-3 border-t border-white/10 pt-2.5 sm:grid-cols-3">
              <div className="flex items-center gap-2">
                <span className="w-16 shrink-0 text-[11px] text-[#969ba6]">Skin Tone</span>
                <div className="flex items-center gap-1.5">
                  {SKIN_TONES.map((s) => (
                    <button
                      key={s.hex}
                      type="button"
                      title={s.name}
                      onClick={() => setDraftChar((c) => ({ ...c, skinTone: s.hex }))}
                      className={`h-6 w-6 rounded-full border-2 ${
                        (draftChar.skinTone || '#d9b092') === s.hex
                          ? 'scale-110 border-[#e6a94b]'
                          : 'border-white/25'
                      }`}
                      style={{ backgroundColor: s.hex }}
                      aria-label={`Skin ${s.name}`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-16 shrink-0 text-[11px] text-[#969ba6]">Eye Color</span>
                <div className="flex items-center gap-1.5">
                  {EYE_COLORS.map((ec) => (
                    <button
                      key={ec.hex}
                      type="button"
                      title={ec.name}
                      onClick={() => setDraftChar((c) => ({ ...c, eyeColor: ec.hex }))}
                      className={`h-6 w-6 rounded-full border-2 ${
                        (draftChar.eyeColor || '#4b3120') === ec.hex
                          ? 'scale-110 border-[#e6a94b]'
                          : 'border-white/25'
                      }`}
                      style={{ backgroundColor: ec.hex }}
                      aria-label={`Eye ${ec.name}`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-16 shrink-0 text-[11px] text-[#969ba6]">Hair Color</span>
                <div className="flex items-center gap-1.5">
                  {HAIR_COLORS.map((h) => (
                    <button
                      key={h.hex}
                      type="button"
                      title={h.name}
                      onClick={() => setDraftChar((c) => ({ ...c, hairColor: h.hex }))}
                      className={`h-6 w-6 rounded-full border-2 ${
                        draftChar.hairColor === h.hex
                          ? 'scale-110 border-[#e6a94b]'
                          : 'border-white/25'
                      }`}
                      style={{ backgroundColor: h.hex }}
                      aria-label={`Hair ${h.name}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== SCREEN 4: MANSION ARCHITECTURAL OVERVIEW ===================== */}
      {screen === 'mansion_overview' && (
        <div className="pointer-events-none relative z-20 flex h-full flex-col justify-between bg-gradient-to-t from-[#07090e]/92 via-transparent to-[#07090e]/65 p-5 sm:p-9">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-xs text-[#88a8c7]">
                The Abandoned Estate · 3 Floors · 8 Locked Wings
              </div>
              <h2 className="font-display text-2xl text-[#ece9e2] sm:text-4xl">
                100 Rooms Stand Between You and Freedom
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setMapOpen(true)}
              className="pointer-events-auto flex items-center gap-1.5 rounded-md border border-white/20 bg-[#0e1118]/90 px-4 py-2 text-xs font-medium text-[#ece9e2]"
            >
              <MapIcon className="h-4 w-4" /> Full Blueprint
            </button>
          </div>

          <div className="pointer-events-auto mx-auto w-full max-w-4xl rounded-lg border border-white/15 bg-[#0e1118]/92 p-5 shadow-2xl">
            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              {CHAPTERS.slice(0, 4).map((c) => (
                <div key={c.id} className="border-r border-white/10 pr-2 last:border-r-0">
                  <div className="font-semibold text-[#d9a452]">
                    Wing {c.id}: {c.wing}
                  </div>
                  <div className="mt-0.5 text-[#969ba6] tabular-nums">
                    Rooms {c.roomStart}–{c.roomEnd} · Floor {c.floor}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 border-t border-white/10 pt-3 text-xs sm:grid-cols-4">
              {CHAPTERS.slice(4).map((c) => (
                <div key={c.id} className="border-r border-white/10 pr-2 last:border-r-0">
                  <div className="font-semibold text-[#88a8c7]">
                    Wing {c.id}: {c.wing}
                  </div>
                  <div className="mt-0.5 text-[#969ba6] tabular-nums">
                    Rooms {c.roomStart}–{c.roomEnd} · Floor {c.floor}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#a6abb5]">
                Start in Wing I, clear each room, collect every key, unlock all 8 gates.
              </span>
              <button
                type="button"
                onClick={() => enterCorridor(save.activeChapterId || 1, 'start')}
                className="flex items-center gap-2 rounded-md bg-[#8f2226] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#aa292d] whitespace-nowrap"
              >
                <Play className="h-4 w-4" /> Step Into Corridor
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== SCREEN 5: HUB (Legacy Accessible) ===================== */}
      {screen === 'hub' && (
        <div className="relative z-20 flex h-full items-center justify-center bg-[#07090e]/88 p-4 sm:p-8">
          <div className="w-full max-w-2xl rounded-lg border border-white/15 bg-[#0e1118] p-6 shadow-2xl sm:p-8">
            <div className="text-xs text-[#88a8c7]">Mansion Checkpoint · Offline Ready</div>
            <h2 className="mt-1 font-display text-3xl text-[#ece9e2]">
              Welcome Back, {save.playerName || 'Explorer'}
            </h2>
            <p className="mt-2 text-xs text-[#969ba6] tabular-nums">
              {save.completedRooms.length}/100 rooms · {save.collectedKeys.length}/8 keys · {passedTestsCount}/8 chapter tests
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => enterCorridor(save.activeChapterId || 1, 'start')}
                className="rounded-md bg-[#8f2226] px-6 py-3 text-sm font-semibold text-white hover:bg-[#aa292d]"
              >
                Enter {activeChapter.wing}
              </button>
              <button
                type="button"
                onClick={() => setMapOpen(true)}
                className="rounded-md border border-white/20 bg-[#171c28] px-5 py-3 text-sm text-white"
              >
                Mansion Map
              </button>
              <button
                type="button"
                onClick={() => setScreen('intro')}
                className="rounded-md border border-white/15 px-4 py-3 text-sm text-[#c7cbd3]"
              >
                Replay Intro
              </button>
            </div>
            <div className="mt-5 flex justify-between text-xs text-[#888f9e]">
              <button type="button" onClick={() => setScreen('character')} className="hover:text-white">
                Change Explorer
              </button>
              <button type="button" onClick={() => setScreen('instructions')} className="flex items-center gap-1 hover:text-white">
                <HelpCircle className="h-3.5 w-3.5" /> Instructions
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== SCREEN 6: 3D CORRIDOR & ROOM GAMEPLAY HUD ===================== */}
      {(screen === 'play' || screen === 'corridor') && (
        <>
          <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-3 border-b border-white/10 bg-[#080a0f]/86 px-4 py-2.5">
            <div className="min-w-0">
              <div className="text-[11px] text-[#969ba6] tabular-nums truncate">
                {screen === 'corridor'
                  ? `Chapter ${activeChapter.id}/8 · ${activeChapter.wing} · Keys ${save.collectedKeys.length}/8`
                  : `Room ${activeRoom.id}/100 · ${activeRoomVisual.label} · Ch ${activeRoom.chapterId}`}
              </div>
              <div className="font-display text-sm text-[#ece9e2] sm:text-base truncate">
                {screen === 'corridor' ? activeChapter.title : activeRoom.topic}
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-2 shrink-0">
              {screen === 'play' && <CandleStrip candles={candles} />}
              {screen === 'corridor' && (
                <div className="hidden items-center gap-1.5 text-xs text-[#d9a452] sm:flex tabular-nums">
                  <KeyRound className="h-4 w-4" />
                  {save.collectedKeys.length}/8 Keys
                </div>
              )}
              <button
                type="button"
                onClick={handleToggleSound}
                className="flex h-9 w-9 items-center justify-center rounded border border-white/15 bg-[#141822] text-[#d9d5cc] hover:text-white"
                aria-label={save.settings.soundEnabled ? 'Mute sound' : 'Enable sound'}
                title={save.settings.soundEnabled ? 'Sound ON' : 'Sound OFF'}
              >
                {save.settings.soundEnabled ? (
                  <Volume2 className="h-4 w-4 text-[#e6a94b]" />
                ) : (
                  <VolumeX className="h-4 w-4 text-[#969ba6]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setMapOpen(true)}
                className="hidden h-9 items-center gap-1.5 rounded border border-white/15 bg-[#141822] px-3 text-xs text-[#d9d5cc] hover:text-white sm:flex whitespace-nowrap"
              >
                <MapIcon className="h-3.5 w-3.5" /> Map
              </button>
              <button
                type="button"
                onClick={() => setPauseOpen(true)}
                className="flex h-9 w-9 items-center justify-center rounded border border-white/15 bg-[#141822] text-[#d9d5cc] hover:text-white"
                aria-label="Pause game"
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Contextual Notification Banner (Key Acquired, Gate Unlocked, Room Exited) */}
          {toastBanner && (
            <div className="pointer-events-none fixed inset-x-0 top-16 z-30 flex justify-center px-4">
              <div className="max-w-lg rounded-md border border-[#d9a452]/55 bg-[#14120e]/95 px-5 py-3 text-center shadow-2xl">
                <div className="font-display text-sm font-semibold text-[#f0cb82]">
                  {toastBanner.title}
                </div>
                <div className="mt-0.5 text-xs text-[#c7cbd3]">
                  {toastBanner.detail}
                </div>
              </div>
            </div>
          )}

          {/* Contextual World Interaction Prompt */}
          {getInteractPrompt() && !anyModalOpen && (
            <div className="pointer-events-none fixed inset-x-0 bottom-24 z-20 flex justify-center px-4">
              <button
                type="button"
                onClick={handlePrimaryInteract}
                className="pointer-events-auto flex items-center gap-2 rounded-md border border-[#d9a452]/70 bg-[#14110c]/92 px-4 py-2 text-xs font-semibold text-[#f5d595] shadow-lg"
              >
                <Hand className="h-3.5 w-3.5" /> {getInteractPrompt()}
              </button>
            </div>
          )}

          {/* Desktop Unified Bottom Control Dock */}
          {!showTouchControls && (
            <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-4">
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#0c0f15]/92 px-3 py-2 shadow-2xl">
                {screen === 'play' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playClick();
                        setLessonOpen(true);
                      }}
                      className="flex items-center gap-1.5 rounded-md bg-[#1f2636] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2a3347] whitespace-nowrap"
                    >
                      <BookOpen className="h-4 w-4 text-[#e6a94b]" /> Study Lesson
                    </button>

                    {!roomEscaped ? (
                      <button
                        type="button"
                        onClick={() => {
                          audioEngine.playClick();
                          setQuizOpen(true);
                        }}
                        className="flex items-center gap-1.5 rounded-md bg-[#8f2226] px-4 py-2 text-xs font-semibold text-white hover:bg-[#aa292d] whitespace-nowrap"
                      >
                        <Flame className="h-4 w-4" /> Take Room Quiz (5)
                      </button>
                    ) : (
                      <span className="flex items-center gap-1.5 rounded-md border border-[#e6a94b]/50 bg-[#241c10] px-4 py-2 text-xs font-semibold text-[#f0cb82] whitespace-nowrap">
                        <DoorOpen className="h-4 w-4" /> Walk Forward Through Open Door
                      </span>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setMapOpen(true)}
                    className="flex items-center gap-1.5 rounded-md bg-[#1d2433] px-4 py-2 text-xs font-semibold text-white hover:bg-[#283145] whitespace-nowrap"
                  >
                    <MapIcon className="h-4 w-4 text-[#d9a452]" /> Mansion Map
                  </button>
                )}

                <span className="hidden pl-2 text-[11px] text-[#8d93a1] lg:inline whitespace-nowrap">
                  WASD/Arrows move · Drag mouse look · E interact · Esc pause
                </span>
              </div>
            </div>
          )}

          {/* Android Touch Controls (Explicit UP/DOWN/LEFT/RIGHT + Camera Rotate + Interact + Door) */}
          <TouchControls
            visible={showTouchControls}
            inCorridor={screen === 'corridor'}
            target={interactionTarget}
            onMove={(x, y) => setTouchMove({ x, y })}
            onLook={(dx, dy) => setTouchLook({ x: dx, y: dy })}
            onInteract={handlePrimaryInteract}
            onOpenLesson={() => {
              audioEngine.playClick();
              setLessonOpen(true);
            }}
            onDoorAction={handlePrimaryInteract}
            onOpenMap={() => setMapOpen(true)}
            onPause={() => setPauseOpen(true)}
          />
        </>
      )}

      {/* ===================== SCREEN 7: VICTORY & CERTIFICATE ===================== */}
      {screen === 'victory' && (
        <CertificateView
          save={save}
          onReturnHub={() => enterCorridor(save.activeChapterId || 8, 'start')}
        />
      )}

      {/* ===================== MODALS & DRAWERS ===================== */}
      {lessonOpen && screen === 'play' && (
        <LessonDrawer
          room={activeRoom}
          language={save.settings.language}
          onLanguageChange={(language) => updateSettings({ language })}
          completed={save.completedLessons.includes(activeRoom.id)}
          onMarkComplete={() => markLessonComplete(activeRoom.id)}
          onStartQuiz={() => {
            setLessonOpen(false);
            setQuizOpen(true);
          }}
          onClose={() => setLessonOpen(false)}
        />
      )}

      {quizOpen && screen === 'play' && (
        <QuizModal
          room={activeRoom}
          candles={candles}
          onWrongAnswer={handleWrongAnswer}
          onRoomCleared={handleRoomCleared}
          onReviewLesson={() => {
            setQuizOpen(false);
            setLessonOpen(true);
          }}
          onClose={() => setQuizOpen(false)}
        />
      )}

      {mapOpen && (
        <MansionMapModal
          save={save}
          onSelectRoom={(id) => enterRoom(id)}
          onEnterCorridor={(chId) => enterCorridor(chId, 'start')}
          onStartChapterTest={(chId) => {
            setMapOpen(false);
            setActiveChapterTestId(chId);
          }}
          onStartFinalExam={() => {
            setMapOpen(false);
            setFinalExamOpen(true);
          }}
          onClose={() => setMapOpen(false)}
        />
      )}

      {activeChapterTestId !== null && (
        <ExamModal
          title={`Chapter ${activeChapterTestId} Test`}
          subtitle={
            CHAPTERS.find((c) => c.id === activeChapterTestId)?.title ?? ''
          }
          questions={chapterTestQuestions}
          passPercent={save.settings.finalPassPercent}
          onComplete={(res) => {
            recordChapterTest(activeChapterTestId, {
              score: res.score,
              total: res.total,
              passed: res.passed,
              dateIso: new Date().toISOString(),
              topicBreakdown: res.topicBreakdown,
            });
            if (res.passed) {
              audioEngine.playVictory();
              const ch = getChapterById(activeChapterTestId);
              showToast(
                `${ch.keyName} Revealed!`,
                `Enter the Chapter ${ch.id} corridor to collect the key and unlock ${ch.gateName}.`,
              );
              enterCorridor(activeChapterTestId, 'start');
            }
          }}
          onClose={() => setActiveChapterTestId(null)}
        />
      )}

      {finalExamOpen && (
        <ExamModal
          title="Final Examination"
          subtitle="Complete C++ Mastery (Chapters 1–8)"
          questions={finalExamQuestions}
          passPercent={save.settings.finalPassPercent}
          onComplete={(res) => {
            recordFinalExam({
              score: res.score,
              total: res.total,
              percent: res.percent,
              passed: res.passed,
              dateIso: new Date().toISOString(),
              topicBreakdown: res.topicBreakdown,
            });
            if (res.passed) {
              audioEngine.playVictory();
              setFinalExamOpen(false);
              setScreen('ending');
            }
          }}
          onClose={() => setFinalExamOpen(false)}
        />
      )}

      {pauseOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-4">
          <div className="w-full max-w-sm rounded-lg border border-white/15 bg-[#0e1118] p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl text-[#ece9e2]">Paused</h2>
            <p className="mt-1 text-xs text-[#969ba6]">
              {screen === 'corridor'
                ? `Chapter ${activeChapter.id} · ${activeChapter.wing}`
                : `Room ${activeRoom.id} · ${activeRoomVisual.label} · ${activeRoom.topic}`}
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setPauseOpen(false)}
                className="rounded-md bg-[#e6a94b] py-2.5 text-sm font-semibold text-[#0b0d12] hover:bg-[#f0b85e]"
              >
                Resume
              </button>
              {screen === 'play' && (
                <button
                  type="button"
                  onClick={handleRestartRoom}
                  className="flex items-center justify-center gap-1.5 rounded-md border border-white/15 bg-[#1b202d] py-2.5 text-sm font-medium text-white hover:bg-[#252d3e]"
                >
                  <RotateCcw className="h-4 w-4" /> Restart Room
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setPauseOpen(false);
                  setMapOpen(true);
                }}
                className="rounded-md border border-white/15 bg-[#171c28] py-2.5 text-sm font-medium text-white hover:bg-[#212838]"
              >
                Mansion Map
              </button>
              <button
                type="button"
                onClick={() => {
                  setPauseOpen(false);
                  setSettingsOpen(true);
                }}
                className="rounded-md border border-white/15 bg-[#171c28] py-2.5 text-sm font-medium text-white hover:bg-[#212838]"
              >
                Settings &amp; Audio
              </button>
              <button
                type="button"
                onClick={() => {
                  setPauseOpen(false);
                  setKitOpen(true);
                }}
                className="flex items-center justify-center gap-1.5 rounded-md border border-white/15 bg-[#131720] py-2.5 text-sm text-[#d9d5cc] hover:text-white"
              >
                <Package className="h-4 w-4" /> Export &amp; Store Kit
              </button>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setPauseOpen(false);
                    setScreen('title');
                  }}
                  className="rounded-md border border-white/10 bg-[#10131a] py-2.5 text-xs text-[#c7cbd3] hover:text-white"
                >
                  Main Menu
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPauseOpen(false);
                    if (screen === 'play') {
                      enterCorridor(activeRoom.chapterId, 'return_from_room', activeRoom.id);
                    } else {
                      setScreen('title');
                    }
                  }}
                  className="flex items-center justify-center gap-1 rounded-md border border-[#9b2226]/45 bg-[#1c1013] py-2.5 text-xs text-[#f0a5a5] hover:bg-[#2b161b]"
                >
                  <LogOut className="h-3.5 w-3.5" /> Exit
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {settingsOpen && (
        <SettingsModal
          settings={save.settings}
          isOnline={pwa.isOnline}
          isInstallable={pwa.isInstallable}
          isInstalled={pwa.isInstalled}
          onInstallApp={() => pwa.install()}
          onUpdate={updateSettings}
          onResetProgress={() => {
            resetProgress();
            setScreen('title');
            setSettingsOpen(false);
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {kitOpen && <PlatformKitModal onClose={() => setKitOpen(false)} />}

      {iosGuideOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-lg border border-white/15 bg-[#0e1118] p-6">
            <h3 className="font-display text-lg text-[#ece9e2]">
              Install on iPhone / iPad
            </h3>
            <p className="mt-2 text-sm text-[#b9bec9]">
              Tap <strong className="text-white">Share</strong> in Safari, then{' '}
              <strong className="text-white">Add to Home Screen</strong> to play
              offline.
            </p>
            <button
              type="button"
              onClick={() => setIosGuideOpen(false)}
              className="mt-5 w-full rounded-md bg-[#2a3244] py-2 text-sm font-medium text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
