import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  X,
} from 'lucide-react';
import { speechEngine } from '../engine/speechEngine';
import type { LanguageMode, RoomData, StudyMode } from '../types/game';

interface LessonDrawerProps {
  room: RoomData;
  language: LanguageMode;
  onLanguageChange: (lang: LanguageMode) => void;
  completed: boolean;
  onMarkComplete: () => void;
  onStartQuiz: () => void;
  onClose: () => void;
}

const SECTION_KEYS = [
  'overview',
  'syntax',
  'examples',
  'practice',
] as const;

export function LessonDrawer({
  room,
  language,
  onLanguageChange,
  completed,
  onMarkComplete,
  onStartQuiz,
  onClose,
}: LessonDrawerProps) {
  const [studyMode, setStudyMode] = useState<StudyMode>('both');
  const [sectionIdx, setSectionIdx] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [rate, setRate] = useState(1);

  const l = room.lesson;

  const narrationText = useMemo(() => {
    if (language === 'roman_ur') {
      return `Room ${room.id}, ${room.topic}. ${l.romanUrdu}. ${l.revisionSummary}`;
    }
    if (language === 'ur') {
      return `${l.urdu}`;
    }
    return `Room ${room.id}: ${room.topic}. ${l.whatIsIt} Definition: ${l.definition} Why is it used? ${l.whyUsed} How it works: ${l.howItWorks} Syntax explanation: ${l.syntaxExplanation} Common mistake: ${l.commonMistakes} Revision summary: ${l.revisionSummary}`;
  }, [room, l, language]);

  useEffect(() => {
    setSectionIdx(0);
    speechEngine.stop();
    setSpeaking(false);
    setPaused(false);
    return () => {
      speechEngine.stop();
    };
  }, [room.id]);

  const handlePlay = () => {
    setPaused(false);
    setSpeaking(true);
    const ok = speechEngine.speak(narrationText, {
      rate,
      language,
      onEnd: () => {
        setSpeaking(false);
        setPaused(false);
      },
      onError: () => {
        setSpeaking(false);
        setPaused(false);
      },
    });
    if (!ok) setSpeaking(false);
  };

  const handlePauseToggle = () => {
    if (!speaking) return;
    if (paused) {
      speechEngine.resume();
      setPaused(false);
    } else {
      speechEngine.pause();
      setPaused(true);
    }
  };

  const handleReplay = () => {
    speechEngine.stop();
    handlePlay();
  };

  const handleNextSection = () => {
    if (sectionIdx < SECTION_KEYS.length - 1) {
      setSectionIdx(sectionIdx + 1);
    } else {
      onMarkComplete();
      onStartQuiz();
    }
  };

  const currentSection = SECTION_KEYS[sectionIdx];
  const showAudioBar = studyMode === 'listen' || studyMode === 'both';
  const showText = studyMode === 'read' || studyMode === 'both';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2 sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-white/15 bg-[#0f121a] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#969ba6] tabular-nums">
              <span>Room {room.id}</span>
              <span aria-hidden="true">·</span>
              <span>Chapter {room.chapterId}</span>
              <span aria-hidden="true">·</span>
              <span>{room.wing}</span>
            </div>
            <h2 className="mt-1 font-display text-xl text-[#ece9e2] sm:text-2xl truncate">
              {room.topic}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              speechEngine.stop();
              onClose();
            }}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-white/10 text-[#969ba6] hover:bg-white/5 hover:text-white"
            aria-label="Close lesson"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode & Language Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#141822] px-5 py-3">
          <div className="flex items-center gap-1 rounded-md bg-[#0b0d12] p-1">
            {(
              [
                ['read', 'Read'],
                ['listen', 'Listen'],
                ['both', 'Read + Listen'],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => setStudyMode(m)}
                className={`whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                  studyMode === m
                    ? 'bg-[#2a3244] text-white'
                    : 'text-[#969ba6] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-md bg-[#0b0d12] p-1">
            {(
              [
                ['en', 'English'],
                ['roman_ur', 'Roman Urdu'],
                ['ur', 'اردو'],
              ] as const
            ).map(([lang, label]) => (
              <button
                key={lang}
                type="button"
                onClick={() => {
                  speechEngine.stop();
                  setSpeaking(false);
                  onLanguageChange(lang);
                }}
                className={`whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                  language === lang
                    ? 'bg-[#2a3244] text-[#e6a94b]'
                    : 'text-[#969ba6] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Offline Audio Control Bar */}
        {showAudioBar && (
          <div className="flex flex-wrap items-center gap-3 border-b border-white/10 bg-[#121620] px-5 py-2.5 text-xs">
            <Volume2 className="h-4 w-4 text-[#e6a94b]" />
            <button
              type="button"
              onClick={speaking ? handlePauseToggle : handlePlay}
              className="flex items-center gap-1.5 rounded border border-white/15 bg-[#1b2130] px-3 py-1.5 font-medium text-white hover:bg-[#252d40] whitespace-nowrap"
            >
              {speaking && !paused ? (
                <>
                  <Pause className="h-3.5 w-3.5" /> Pause
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />{' '}
                  {paused ? 'Resume' : 'Play'}
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleReplay}
              className="flex items-center gap-1.5 rounded border border-white/10 px-3 py-1.5 text-[#c7cbd3] hover:bg-white/5 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Replay
            </button>
            <label className="ml-auto flex items-center gap-2 text-[#969ba6]">
              <span>Speed</span>
              <select
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
                className="rounded border border-white/15 bg-[#0b0d12] px-2 py-1 text-xs text-white"
              >
                <option value={0.75}>0.75x</option>
                <option value={1}>1.0x</option>
                <option value={1.25}>1.25x</option>
                <option value={1.5}>1.5x</option>
              </select>
            </label>
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex items-center gap-5 overflow-x-auto border-b border-white/10 px-5 text-xs font-medium">
          {[
            '1. Overview',
            '2. Syntax',
            '3. Code Examples',
            '4. Mistakes & Summary',
          ].map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setSectionIdx(idx)}
              className={`whitespace-nowrap border-b-2 py-3 transition-colors ${
                sectionIdx === idx
                  ? 'border-[#e6a94b] text-[#ece9e2]'
                  : 'border-transparent text-[#969ba6] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 text-sm leading-relaxed text-[#d9d5cc]">
          {!showText ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Volume2 className="h-10 w-10 text-[#e6a94b]" />
              <h3 className="mt-4 font-display text-lg text-[#ece9e2]">
                Audio Focus Mode
              </h3>
              <p className="mt-2 max-w-md text-xs text-[#969ba6]">
                Use Play, Pause, Resume, Replay, and Speed above to listen using
                your device&apos;s offline speech synthesizer. Switch to Read +
                Listen to inspect the C++ code examples simultaneously.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Language summary banner when non-English selected */}
              {language === 'roman_ur' && (
                <div className="rounded-md border border-[#e6a94b]/30 bg-[#1c1914] p-4 text-sm text-[#f0e6d2]">
                  <div className="text-xs font-semibold text-[#e6a94b]">
                    Roman Urdu Summary
                  </div>
                  <p className="mt-1.5">{l.romanUrdu}</p>
                </div>
              )}
              {language === 'ur' && (
                <div className="dir-rtl rounded-md border border-[#e6a94b]/30 bg-[#1c1914] p-4 text-base text-[#f0e6d2]">
                  <div className="text-xs font-semibold text-[#e6a94b]">
                    اردو خلاصہ
                  </div>
                  <p className="mt-2">{l.urdu}</p>
                </div>
              )}

              {currentSection === 'overview' && (
                <div className="space-y-4">
                  <section>
                    <h3 className="text-xs font-semibold text-[#e6a94b]">
                      What is {room.topic}?
                    </h3>
                    <p className="mt-1.5">{l.whatIsIt}</p>
                  </section>
                  <section className="border-t border-white/10 pt-4">
                    <h3 className="text-xs font-semibold text-[#93b4d4]">
                      Definition
                    </h3>
                    <p className="mt-1.5">{l.definition}</p>
                  </section>
                  <section className="border-t border-white/10 pt-4">
                    <h3 className="text-xs font-semibold text-[#93b4d4]">
                      Why is it used?
                    </h3>
                    <p className="mt-1.5">{l.whyUsed}</p>
                  </section>
                  <section className="border-t border-white/10 pt-4">
                    <h3 className="text-xs font-semibold text-[#93b4d4]">
                      How does it work?
                    </h3>
                    <p className="mt-1.5">{l.howItWorks}</p>
                  </section>
                </div>
              )}

              {currentSection === 'syntax' && (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-xs font-semibold text-[#e6a94b]">
                      Standard C++ Syntax
                    </h3>
                    <pre className="font-mono-code mt-2 overflow-x-auto rounded-md border border-white/10 bg-[#090b10] p-4 text-xs leading-6 text-[#d6e4f5]">
                      <code>{l.syntax}</code>
                    </pre>
                  </div>
                  <div className="border-t border-white/10 pt-4">
                    <h3 className="text-xs font-semibold text-[#93b4d4]">
                      Explanation of Syntax
                    </h3>
                    <p className="mt-1.5">{l.syntaxExplanation}</p>
                  </div>
                  <div className="border-t border-white/10 pt-4">
                    <h3 className="text-xs font-semibold text-[#93b4d4]">
                      Practical Real-World Example
                    </h3>
                    <p className="mt-1.5">{l.practicalExample}</p>
                  </div>
                </div>
              )}

              {currentSection === 'examples' && (
                <div className="space-y-5">
                  {l.examples.map((ex, i) => (
                    <div
                      key={i}
                      className="rounded-md border border-white/10 bg-[#141822] p-4"
                    >
                      <h3 className="text-sm font-semibold text-[#ece9e2]">
                        Example {i + 1}: {ex.title}
                      </h3>
                      <pre className="font-mono-code mt-2.5 overflow-x-auto rounded border border-white/10 bg-[#090b10] p-3.5 text-xs leading-6 text-[#d6e4f5]">
                        <code>{ex.code}</code>
                      </pre>
                      <p className="mt-2.5 text-xs text-[#b9bec9]">
                        <span className="font-semibold text-[#93b4d4]">
                          Line-by-line:{' '}
                        </span>
                        {ex.lineByLine}
                      </p>
                      <div className="mt-2 rounded border border-white/10 bg-[#0b0f14] px-3 py-2 text-xs">
                        <span className="font-semibold text-[#e6a94b]">
                          Expected Output:{' '}
                        </span>
                        <span className="font-mono-code text-[#d6f5e0]">
                          {ex.output}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {currentSection === 'practice' && (
                <div className="space-y-4">
                  <div className="rounded-md border border-[#9b2226]/40 bg-[#1d1214] p-4">
                    <h3 className="text-xs font-semibold text-[#f28482]">
                      Common Mistake to Avoid
                    </h3>
                    <p className="mt-1.5">{l.commonMistakes}</p>
                  </div>
                  <div className="rounded-md border border-[#e6a94b]/35 bg-[#1b1711] p-4">
                    <h3 className="text-xs font-semibold text-[#e6a94b]">
                      Revision Summary
                    </h3>
                    <p className="mt-1.5">{l.revisionSummary}</p>
                  </div>
                  <div className="border-t border-white/10 pt-4 text-xs text-[#969ba6]">
                    Ready to escape {room.roomName}? Pass all 5 quiz questions
                    without losing all 7 candles to unlock the exit door.
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#141822] px-5 py-3.5">
          <button
            type="button"
            onClick={onMarkComplete}
            className="flex items-center gap-1.5 text-xs font-medium text-[#93b4d4] hover:text-white whitespace-nowrap"
          >
            <CheckCircle2
              className={`h-4 w-4 ${completed ? 'text-[#6fcf97]' : 'text-[#5b6578]'}`}
            />
            {completed ? 'Lesson Completed' : 'Mark Lesson Completed'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleNextSection}
              className="flex items-center gap-1 rounded-md border border-white/15 bg-[#1c2230] px-4 py-2 text-xs font-semibold text-white hover:bg-[#273044] whitespace-nowrap"
            >
              {sectionIdx < SECTION_KEYS.length - 1
                ? 'Next Section'
                : 'Start Room Quiz'}
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                speechEngine.stop();
                onMarkComplete();
                onStartQuiz();
              }}
              className="rounded-md bg-[#9b2226] px-4 py-2 text-xs font-semibold text-white hover:bg-[#b52a2f] whitespace-nowrap"
            >
              Take Quiz (5 Questions)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
