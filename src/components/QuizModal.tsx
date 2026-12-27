import { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  DoorOpen,
  X,
  XCircle,
} from 'lucide-react';
import type { RoomData } from '../types/game';
import { audioEngine } from '../engine/audioEngine';
import { CandleStrip } from './CandleStrip';

interface QuizModalProps {
  room: RoomData;
  candles: number;
  onWrongAnswer: () => void;
  onRoomCleared: () => void;
  onReviewLesson: () => void;
  onClose: () => void;
}

const FORMAT_LABELS = {
  mcq: 'Multiple Choice',
  output: 'Predict Output',
  error: 'Find the Error',
  complete: 'Complete the Code',
  conceptual: 'Concept Check',
} as const;

export function QuizModal({
  room,
  candles,
  onWrongAnswer,
  onRoomCleared,
  onReviewLesson,
  onClose,
}: QuizModalProps) {
  const [qIndex, setQIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [answeredCorrectly, setAnsweredCorrectly] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [cleared, setCleared] = useState(false);
  const [wrongShake, setWrongShake] = useState(false);

  const q = room.questions[qIndex];
  const isGameOver = candles <= 0 && !cleared;

  const handleChoose = (optIdx: number) => {
    if (answeredCorrectly || isGameOver) return;
    setSelected(optIdx);
    if (optIdx === q.correctIndex) {
      audioEngine.playCorrect();
      setAnsweredCorrectly(true);
      const nextCorrect = correctCount + 1;
      setCorrectCount(nextCorrect);
    } else {
      audioEngine.playWrong();
      setWrongShake(false);
      window.requestAnimationFrame(() => {
        setWrongShake(true);
        window.setTimeout(() => setWrongShake(false), 450);
      });
      onWrongAnswer();
    }
  };

  const handleNext = () => {
    if (qIndex < 4) {
      setQIndex(qIndex + 1);
      setSelected(null);
      setAnsweredCorrectly(false);
    } else {
      setCleared(true);
      onRoomCleared();
    }
  };

  if (isGameOver) {
    return null;
  }

  if (cleared) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
        <div className="w-full max-w-md rounded-lg border border-[#e6a94b]/50 bg-[#14161f] p-6 text-center shadow-2xl">
          <DoorOpen className="mx-auto h-12 w-12 text-[#e6a94b]" />
          <div className="mt-2 text-xs text-[#93b4d4]">
            Level Completed · Room {room.id}
          </div>
          <h2 className="mt-1 font-display text-2xl text-[#ece9e2]">
            The Exit Door Is Unlocked
          </h2>
          <p className="mt-2 text-sm text-[#b4b9c4]">
            You mastered <span className="text-white">{room.topic}</span> with{' '}
            <span className="font-semibold text-[#e6a94b] tabular-nums">
              {candles} of 7
            </span>{' '}
            candles still burning. The ghost has retreated and the wooden exit
            door is open. Walk straight through the doorway into the corridor!
          </p>
          <button
            type="button"
            onClick={onClose}
            className="mt-6 w-full rounded-md bg-[#e6a94b] px-5 py-2.5 text-sm font-semibold text-[#0b0d12] hover:bg-[#f0b85e]"
          >
            Return to Room &amp; Exit
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex items-end justify-center bg-black/18 p-2 sm:p-4">
      <div
        className={`pointer-events-auto flex max-h-[56vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border bg-[#0f121a]/94 shadow-2xl transition-colors ${
          wrongShake
            ? 'quiz-shake-anim border-[#d94848]'
            : candles <= 2
              ? 'border-[#9b2226]/70'
              : 'border-white/15'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5 sm:px-5">
          <div className="min-w-0">
            <div className="text-[11px] text-[#969ba6] tabular-nums">
              Room {room.id} Quiz · Q{qIndex + 1}/5 · {FORMAT_LABELS[q.format]}
            </div>
            <h2 className="font-display text-base text-[#ece9e2] truncate">
              {room.topic}
            </h2>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <CandleStrip candles={candles} compact />
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded border border-white/10 text-[#969ba6] hover:bg-white/5 hover:text-white"
              aria-label="Close quiz"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3 sm:px-5">
          {candles <= 6 && candles > 0 && (
            <div
              className={`mb-2.5 flex items-center gap-2 rounded-md border px-3 py-1.5 text-[11px] ${
                candles === 1
                  ? 'border-[#d94848]/70 bg-[#2b1013] text-[#ffb3b3]'
                  : candles <= 3
                    ? 'border-[#c95b38]/60 bg-[#261411] text-[#ffd4b8]'
                    : 'border-[#d9a452]/45 bg-[#221a10] text-[#f5dfb3]'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>
                {candles === 1
                  ? 'LAST CANDLE! Look up — the ghost is right in front of you!'
                  : candles <= 3
                    ? 'Danger! The ghost is looming closer in the shadows!'
                    : 'Watch above — a candle went out and the ghost stepped closer.'}
              </span>
            </div>
          )}

          <p className="text-sm font-medium leading-snug text-[#ece9e2] sm:text-base">
            {q.prompt}
          </p>

          {q.code && (
            <pre className="font-mono-code mt-2 overflow-x-auto rounded-md border border-white/10 bg-[#090b10] p-2.5 text-[11px] leading-5 text-[#d6e4f5]">
              <code>{q.code}</code>
            </pre>
          )}

          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {q.options.map((opt, idx) => {
              const isSelected = selected === idx;
              const isRight = answeredCorrectly && idx === q.correctIndex;
              const isWrong = isSelected && idx !== q.correctIndex;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleChoose(idx)}
                  disabled={answeredCorrectly}
                  className={`flex w-full items-center justify-between gap-3 rounded-md border px-4 py-3 text-left text-sm transition-colors ${
                    isRight
                      ? 'border-[#52b788] bg-[#132920] text-[#d8f3dc]'
                      : isWrong
                        ? 'border-[#c12f35] bg-[#2a1417] text-[#ffd6d6]'
                        : 'border-white/12 bg-[#161a24] text-[#e0ddd6] hover:border-[#93b4d4]/60 hover:bg-[#1e2432]'
                  }`}
                >
                  <span>
                    <span className="mr-2 font-mono-code text-xs text-[#969ba6]">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    {opt}
                  </span>
                  {isRight && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#52b788]" />}
                  {isWrong && <XCircle className="h-4 w-4 shrink-0 text-[#ef6f6c]" />}
                </button>
              );
            })}
          </div>

          {selected !== null && (
            <div
              className={`mt-2.5 rounded-md border p-2.5 text-[11px] leading-relaxed ${
                answeredCorrectly
                  ? 'border-[#52b788]/40 bg-[#12241c] text-[#d8f3dc]'
                  : 'border-[#c12f35]/55 bg-[#241316] text-[#f7d5d5]'
              }`}
            >
              <div className="font-semibold">
                {answeredCorrectly
                  ? 'Correct!'
                  : 'Wrong! A candle went out — the ghost stepped closer! Try again.'}
              </div>
              {answeredCorrectly && <p className="mt-0.5">{q.explanation}</p>}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-[#141822] px-4 py-2.5 sm:px-5">
          <button
            type="button"
            onClick={onReviewLesson}
            className="flex items-center gap-1.5 text-xs font-medium text-[#93b4d4] hover:text-white whitespace-nowrap"
          >
            <BookOpen className="h-4 w-4" /> Review Lesson
          </button>

          {answeredCorrectly && (
            <button
              type="button"
              onClick={handleNext}
              className="rounded-md bg-[#e6a94b] px-5 py-2 text-xs font-semibold text-[#0b0d12] hover:bg-[#f0b85e] whitespace-nowrap"
            >
              {qIndex < 4 ? 'Next Question' : 'Unlock Exit Door'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
