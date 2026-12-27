import type { QuizQuestion, RoomData } from '../../types/game';
import { CHAPTERS } from '../chapters';
import { CH1_ROOMS } from './ch1_intro';
import { CH2_ROOMS } from './ch2_variables';
import { CH3_ROOMS } from './ch3_operators';
import { CH4_ROOMS } from './ch4_conditionals';
import { CH5_ROOMS } from './ch5_loops';
import { CH6_ROOMS } from './ch6_functions';
import { CH7_ROOMS } from './ch7_arrays';
import { CH8_ROOMS } from './ch8_strings';

export const ALL_ROOMS: RoomData[] = [
  ...CH1_ROOMS,
  ...CH2_ROOMS,
  ...CH3_ROOMS,
  ...CH4_ROOMS,
  ...CH5_ROOMS,
  ...CH6_ROOMS,
  ...CH7_ROOMS,
  ...CH8_ROOMS,
];

const ROOM_MAP = new Map<number, RoomData>(ALL_ROOMS.map((r) => [r.id, r]));

export function getRoomById(id: number): RoomData {
  return ROOM_MAP.get(id) ?? ALL_ROOMS[0];
}

export function getRoomsByChapter(chapterId: number): RoomData[] {
  return ALL_ROOMS.filter((r) => r.chapterId === chapterId);
}

/**
 * Generates a dedicated Chapter Test (distinct from individual room quiz runs)
 * covering every topic studied inside that chapter, rotated across question formats.
 */
export function buildChapterTestQuestions(chapterId: number): QuizQuestion[] {
  const rooms = getRoomsByChapter(chapterId);
  const questions: QuizQuestion[] = [];
  rooms.forEach((room, idx) => {
    // Rotate through output, conceptual, error, complete, mcq formats
    const pick = (idx * 2 + 1) % 5;
    const base = room.questions[pick];
    questions.push({
      ...base,
      id: `ch${chapterId}_test_${room.id}_${pick}`,
    });
  });
  return questions;
}

/**
 * Builds the comprehensive Final Examination covering all 8 chapters (24 curated questions:
 * 3 per chapter across MCQ, Predict Output, Find Error, Complete Code, and Conceptual).
 */
export function buildFinalExamQuestions(): QuizQuestion[] {
  const finalQuestions: QuizQuestion[] = [];
  CHAPTERS.forEach((chapter, chIdx) => {
    const rooms = getRoomsByChapter(chapter.id);
    if (rooms.length === 0) return;
    const first = rooms[0];
    const middle = rooms[Math.floor(rooms.length / 2)];
    const last = rooms[rooms.length - 1];
    const picks = [first, middle, last];
    picks.forEach((room, pIdx) => {
      const qIdx = (chIdx + pIdx * 2) % 5;
      const base = room.questions[qIdx];
      finalQuestions.push({
        ...base,
        id: `final_ch${chapter.id}_r${room.id}_${qIdx}`,
      });
    });
  });
  return finalQuestions;
}

export const TOTAL_ROOMS = ALL_ROOMS.length; // 100
export const TOTAL_QUESTIONS = ALL_ROOMS.reduce(
  (sum, r) => sum + r.questions.length,
  0,
); // 500
