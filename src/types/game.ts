export type ScreenId =
  | 'title'
  | 'instructions'
  | 'character'
  | 'intro'
  | 'mansion_overview'
  | 'hub'
  | 'corridor'
  | 'play'
  | 'ending'
  | 'victory';

export type CharacterGender = 'boy' | 'girl';

export type LanguageMode = 'en' | 'roman_ur' | 'ur';

export type StudyMode = 'read' | 'listen' | 'both';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type QuestionFormat =
  | 'mcq'
  | 'output'
  | 'error'
  | 'complete'
  | 'conceptual';

export type RoomTheme =
  | 'foyer'
  | 'library'
  | 'classroom'
  | 'laboratory'
  | 'computer'
  | 'gallery'
  | 'basement'
  | 'archive';

export type RoomArchetype =
  | 'library'
  | 'classroom'
  | 'laboratory'
  | 'dining_hall'
  | 'basement'
  | 'bedroom'
  | 'kitchen'
  | 'storage'
  | 'secret_passage'
  | 'underground_tunnel';

export type GhostAIState =
  | 'hidden'
  | 'distant_hallway'
  | 'corridor_lurk'
  | 'door_vanish'
  | 'stalking'
  | 'approaching'
  | 'final_warning'
  | 'vanished';

export type HairStyle =
  | 'short_classic'
  | 'layered_messy'
  | 'side_part'
  | 'long_flowing'
  | 'side_braid'
  | 'low_ponytail';

export interface CharacterCustomization {
  gender: CharacterGender;
  jacketColor: string;
  hairColor: string;
  lanternColor: string;
  skinTone?: string;
  eyeColor?: string;
  hairStyle?: HairStyle;
}

export interface CodeExample {
  title: string;
  code: string;
  lineByLine: string;
  output: string;
}

export interface QuizQuestion {
  id: string;
  roomId: number;
  chapterId: number;
  topic: string;
  format: QuestionFormat;
  prompt: string;
  code?: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface RoomLesson {
  whatIsIt: string;
  definition: string;
  whyUsed: string;
  howItWorks: string;
  syntax: string;
  syntaxExplanation: string;
  examples: [CodeExample, CodeExample];
  practicalExample: string;
  commonMistakes: string;
  revisionSummary: string;
  romanUrdu: string;
  urdu: string;
}

export interface RoomData {
  id: number;
  chapterId: number;
  topic: string;
  roomName: string;
  theme: RoomTheme;
  accentHex: string;
  floor: number;
  wing: string;
  lesson: RoomLesson;
  questions: [
    QuizQuestion,
    QuizQuestion,
    QuizQuestion,
    QuizQuestion,
    QuizQuestion,
  ];
}

export interface ChapterData {
  id: number;
  title: string;
  subtitle: string;
  roomStart: number;
  roomEnd: number;
  accentHex: string;
  wing: string;
  floor: number;
  theme: RoomTheme;
  environmentDesc: string;
  keyName: string;
  gateName: string;
  gateColorHex: string;
  fogHex: string;
  wallHex: string;
}

export interface ChapterTestResult {
  score: number;
  total: number;
  passed: boolean;
  dateIso: string;
  topicBreakdown: Record<string, { correct: number; total: number }>;
}

export interface FinalExamResult {
  score: number;
  total: number;
  percent: number;
  passed: boolean;
  dateIso: string;
  topicBreakdown: Record<string, { correct: number; total: number }>;
}

export interface GameSettings {
  graphics: GraphicsQuality;
  performanceMode: boolean;
  soundEnabled: boolean;
  musicVolume: number;
  envVolume: number;
  ghostVolume: number;
  sfxVolume: number;
  sensitivity: number;
  language: LanguageMode;
  finalPassPercent: number;
  touchControlsMode: 'auto' | 'always' | 'off';
}

export interface GameSaveData {
  version: number;
  hasStarted: boolean;
  introWatched: boolean;
  playerName: string;
  character: CharacterCustomization;
  currentRoomId: number;
  activeChapterId: number;
  completedRooms: number[];
  completedLessons: number[];
  collectedKeys: number[];
  unlockedGates: number[];
  roomScores: Record<number, { bestCandles: number; attempts: number }>;
  chapterTests: Record<number, ChapterTestResult>;
  finalExam: FinalExamResult | null;
  settings: GameSettings;
  lastSavedIso: string;
}

export type SceneMode =
  | 'title'
  | 'character'
  | 'intro'
  | 'overview'
  | 'corridor'
  | 'room'
  | 'gameover'
  | 'ending'
  | 'victory';

export type InteractionTarget =
  | { kind: 'none' }
  | { kind: 'lectern' }
  | { kind: 'exit_door'; unlocked: boolean }
  | { kind: 'room_door'; roomId: number; topic: string; unlocked: boolean; completed: boolean }
  | { kind: 'key_pedestal'; chapterId: number; keyName: string }
  | { kind: 'chapter_gate'; chapterId: number; gateName: string; hasKey: boolean; isFinal: boolean };

export interface ActiveRoomSnapshot {
  roomId: number;
  chapterId: number;
  roomName: string;
  topic: string;
  theme: RoomTheme;
  accentHex: string;
  candles: number;
  escaped: boolean;
  ghostLevel: number;
  archetype?: RoomArchetype;
}

export interface CorridorSnapshot {
  chapterId: number;
  rooms: Array<{
    id: number;
    topic: string;
    unlocked: boolean;
    completed: boolean;
  }>;
  currentRoomId: number;
  keyAvailableToCollect: boolean;
  keyCollected: boolean;
  gateUnlocked: boolean;
  isFinalChapter: boolean;
  finalExamUnlocked: boolean;
  spawnAt: 'start' | 'return_from_room' | 'after_gate';
  returnRoomId?: number;
}

export interface CinematicCaption {
  heading?: string;
  line: string;
  lines?: string[];
  emphasis?: boolean;
}
