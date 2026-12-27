import { useCallback, useEffect, useState } from 'react';
import type {
  ChapterTestResult,
  CharacterCustomization,
  FinalExamResult,
  GameSaveData,
  GameSettings,
} from '../types/game';

const STORAGE_KEY = 'the_last_escape_save_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  graphics: 'medium',
  performanceMode: false,
  soundEnabled: true,
  musicVolume: 0.65,
  envVolume: 0.78,
  ghostVolume: 0.85,
  sfxVolume: 0.9,
  sensitivity: 1,
  language: 'en',
  finalPassPercent: 70,
  touchControlsMode: 'auto',
};

export const DEFAULT_SAVE: GameSaveData = {
  version: 2,
  hasStarted: false,
  introWatched: false,
  playerName: '',
  character: {
    gender: 'boy',
    jacketColor: '#243040',
    hairColor: '#1f1712',
    lanternColor: '#d99a45',
    skinTone: '#d9b092',
    eyeColor: '#4b3120',
    hairStyle: 'short_classic',
  },
  currentRoomId: 1,
  activeChapterId: 1,
  completedRooms: [],
  completedLessons: [],
  collectedKeys: [],
  unlockedGates: [],
  roomScores: {},
  chapterTests: {},
  finalExam: null,
  settings: DEFAULT_SETTINGS,
  lastSavedIso: new Date().toISOString(),
};

function loadSave(): GameSaveData {
  if (typeof window === 'undefined') return DEFAULT_SAVE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SAVE;
    const parsed = JSON.parse(raw) as Partial<GameSaveData>;
    return {
      ...DEFAULT_SAVE,
      ...parsed,
      character: {
        ...DEFAULT_SAVE.character,
        ...(parsed.character ?? {}),
      },
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
      completedRooms: Array.isArray(parsed.completedRooms)
        ? parsed.completedRooms
        : [],
      completedLessons: Array.isArray(parsed.completedLessons)
        ? parsed.completedLessons
        : [],
      collectedKeys: Array.isArray(parsed.collectedKeys)
        ? parsed.collectedKeys
        : [],
      unlockedGates: Array.isArray(parsed.unlockedGates)
        ? parsed.unlockedGates
        : [],
      roomScores: parsed.roomScores ?? {},
      chapterTests: parsed.chapterTests ?? {},
      finalExam: parsed.finalExam ?? null,
    };
  } catch {
    return DEFAULT_SAVE;
  }
}

export function useGameSave() {
  const [save, setSave] = useState<GameSaveData>(() => loadSave());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch {
      // Ignore storage quota errors in restricted browsing modes
    }
  }, [save]);

  const startNewGame = useCallback(
    (playerName: string, character: CharacterCustomization) => {
      setSave((prev) => ({
        ...DEFAULT_SAVE,
        hasStarted: true,
        introWatched: false,
        playerName: playerName.trim() || 'Explorer',
        character,
        settings: prev.settings,
        lastSavedIso: new Date().toISOString(),
      }));
    },
    [],
  );

  const updateProfile = useCallback(
    (playerName: string, character: CharacterCustomization) => {
      setSave((prev) => ({
        ...prev,
        hasStarted: true,
        playerName: playerName.trim() || prev.playerName || 'Explorer',
        character,
        lastSavedIso: new Date().toISOString(),
      }));
    },
    [],
  );

  const markIntroWatched = useCallback(() => {
    setSave((prev) => ({
      ...prev,
      introWatched: true,
      lastSavedIso: new Date().toISOString(),
    }));
  }, []);

  const setCurrentRoom = useCallback((roomId: number, chapterId?: number) => {
    setSave((prev) => ({
      ...prev,
      currentRoomId: Math.min(100, Math.max(1, roomId)),
      activeChapterId: chapterId ?? prev.activeChapterId,
      lastSavedIso: new Date().toISOString(),
    }));
  }, []);

  const setActiveChapter = useCallback((chapterId: number) => {
    setSave((prev) => ({
      ...prev,
      activeChapterId: Math.min(8, Math.max(1, chapterId)),
      lastSavedIso: new Date().toISOString(),
    }));
  }, []);

  const markLessonComplete = useCallback((roomId: number) => {
    setSave((prev) => {
      if (prev.completedLessons.includes(roomId)) return prev;
      return {
        ...prev,
        completedLessons: [...prev.completedLessons, roomId].sort((a, b) => a - b),
        lastSavedIso: new Date().toISOString(),
      };
    });
  }, []);

  const markRoomComplete = useCallback((roomId: number, candlesLeft: number) => {
    setSave((prev) => {
      const prevScore = prev.roomScores[roomId];
      const nextDone = prev.completedRooms.includes(roomId)
        ? prev.completedRooms
        : [...prev.completedRooms, roomId].sort((a, b) => a - b);
      const nextLessons = prev.completedLessons.includes(roomId)
        ? prev.completedLessons
        : [...prev.completedLessons, roomId].sort((a, b) => a - b);
      return {
        ...prev,
        completedRooms: nextDone,
        completedLessons: nextLessons,
        roomScores: {
          ...prev.roomScores,
          [roomId]: {
            bestCandles: Math.max(prevScore?.bestCandles ?? 0, candlesLeft),
            attempts: (prevScore?.attempts ?? 0) + 1,
          },
        },
        lastSavedIso: new Date().toISOString(),
      };
    });
  }, []);

  const recordChapterTest = useCallback(
    (chapterId: number, result: ChapterTestResult) => {
      setSave((prev) => {
        const existing = prev.chapterTests[chapterId];
        if (existing && existing.score > result.score && existing.passed) {
          return prev;
        }
        return {
          ...prev,
          chapterTests: {
            ...prev.chapterTests,
            [chapterId]: result,
          },
          lastSavedIso: new Date().toISOString(),
        };
      });
    },
    [],
  );

  const collectChapterKey = useCallback((chapterId: number) => {
    setSave((prev) => {
      if (prev.collectedKeys.includes(chapterId)) return prev;
      return {
        ...prev,
        collectedKeys: [...prev.collectedKeys, chapterId].sort((a, b) => a - b),
        lastSavedIso: new Date().toISOString(),
      };
    });
  }, []);

  const unlockChapterGate = useCallback((chapterId: number) => {
    setSave((prev) => {
      if (prev.unlockedGates.includes(chapterId)) return prev;
      return {
        ...prev,
        unlockedGates: [...prev.unlockedGates, chapterId].sort((a, b) => a - b),
        lastSavedIso: new Date().toISOString(),
      };
    });
  }, []);

  const recordFinalExam = useCallback((result: FinalExamResult) => {
    setSave((prev) => ({
      ...prev,
      finalExam:
        prev.finalExam && prev.finalExam.passed && prev.finalExam.score > result.score
          ? prev.finalExam
          : result,
      lastSavedIso: new Date().toISOString(),
    }));
  }, []);

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSave((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
      lastSavedIso: new Date().toISOString(),
    }));
  }, []);

  const resetProgress = useCallback(() => {
    setSave((prev) => ({
      ...DEFAULT_SAVE,
      settings: prev.settings,
      lastSavedIso: new Date().toISOString(),
    }));
  }, []);

  return {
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
  };
}
