import type { QuizQuestion, RoomData, RoomTheme } from '../../types/game';
import { CHAPTERS } from '../chapters';

export interface CompactRoomSpec {
  id: number;
  ch: number;
  topic: string;
  room: string;
  what: string;
  def: string;
  why: string;
  how: string;
  syntax: string;
  synExp: string;
  ex1Title: string;
  ex1Code: string;
  ex1Line: string;
  ex1Out: string;
  ex2Title: string;
  ex2Code: string;
  ex2Line: string;
  ex2Out: string;
  practical: string;
  mistake: string;
  summary: string;
  romanUr: string;
  ur: string;
  q: [
    // [format, prompt, options[4], correctIdx, explanation, optionalCode]
    ['mcq', string, [string, string, string, string], number, string, string?],
    ['output', string, [string, string, string, string], number, string, string?],
    ['error', string, [string, string, string, string], number, string, string?],
    ['complete', string, [string, string, string, string], number, string, string?],
    ['conceptual', string, [string, string, string, string], number, string, string?],
  ];
}

const THEME_ROTATION: RoomTheme[] = [
  'foyer',
  'library',
  'classroom',
  'laboratory',
  'computer',
  'gallery',
  'basement',
  'archive',
];

export function buildRoom(spec: CompactRoomSpec): RoomData {
  const chapter = CHAPTERS.find((c) => c.id === spec.ch) ?? CHAPTERS[0];
  const makeQ = (
    idx: number,
    tuple: CompactRoomSpec['q'][number],
  ): QuizQuestion => ({
    id: `r${spec.id}_q${idx + 1}`,
    roomId: spec.id,
    chapterId: spec.ch,
    topic: spec.topic,
    format: tuple[0],
    prompt: tuple[1],
    options: tuple[2],
    correctIndex: tuple[3],
    explanation: tuple[4],
    code: tuple[5],
  });

  // Vary room visual theme subtly inside each chapter so every room feels distinct
  const theme =
    spec.id % 5 === 0
      ? THEME_ROTATION[(spec.id + spec.ch) % THEME_ROTATION.length]
      : chapter.theme;

  return {
    id: spec.id,
    chapterId: spec.ch,
    topic: spec.topic,
    roomName: spec.room,
    theme,
    accentHex: chapter.accentHex,
    floor: chapter.floor,
    wing: chapter.wing,
    lesson: {
      whatIsIt: spec.what,
      definition: spec.def,
      whyUsed: spec.why,
      howItWorks: spec.how,
      syntax: spec.syntax,
      syntaxExplanation: spec.synExp,
      examples: [
        {
          title: spec.ex1Title,
          code: spec.ex1Code,
          lineByLine: spec.ex1Line,
          output: spec.ex1Out,
        },
        {
          title: spec.ex2Title,
          code: spec.ex2Code,
          lineByLine: spec.ex2Line,
          output: spec.ex2Out,
        },
      ],
      practicalExample: spec.practical,
      commonMistakes: spec.mistake,
      revisionSummary: spec.summary,
      romanUrdu: spec.romanUr,
      urdu: spec.ur,
    },
    questions: [
      makeQ(0, spec.q[0]),
      makeQ(1, spec.q[1]),
      makeQ(2, spec.q[2]),
      makeQ(3, spec.q[3]),
      makeQ(4, spec.q[4]),
    ],
  };
}
