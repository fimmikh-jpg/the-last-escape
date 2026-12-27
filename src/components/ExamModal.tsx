import { useMemo, useState } from 'react';
import { Award, CheckCircle2, RotateCcw, X, XCircle } from 'lucide-react';
import type { QuizQuestion } from '../types/game';

interface ExamModalProps {
  title: string;
  subtitle: string;
  questions: QuizQuestion[];
  passPercent: number;
  onComplete: (result: {
    score: number;
    total: number;
    percent: number;
    passed: boolean;
    topicBreakdown: Record<string, { correct: number; total: number }>;
  }) => void;
  onClose: () => void;
}

export function ExamModal({
  title,
  subtitle,
  questions,
  passPercent,
  onComplete,
  onClose,
}: ExamModalProps) {
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const q = questions[idx];
  const chosen = q ? answers[q.id] : undefined;

  const summary = useMemo(() => {
    let correct = 0;
    const breakdown: Record<string, { correct: number; total: number }> = {};
    questions.forEach((item) => {
      const entry = breakdown[item.topic] ?? { correct: 0, total: 0 };
      entry.total += 1;
      if (answers[item.id] === item.correctIndex) {
        correct += 1;
        entry.correct += 1;
      }
      breakdown[item.topic] = entry;
    });
    const total = questions.length;
    const percent = total > 0 ? Math.round((correct / total) * 100) : 0;
    const passed = percent >= passPercent;
    return { score: correct, total, percent, passed, breakdown };
  }, [answers, questions, passPercent]);

  const handleFinish = () => {
    setSubmitted(true);
    onComplete({
      score: summary.score,
      total: summary.total,
      percent: summary.percent,
      passed: summary.passed,
      topicBreakdown: summary.breakdown,
    });
  };

  if (submitted) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-6">
        <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-white/15 bg-[#0f121a] shadow-2xl">
          <div className="border-b border-white/10 px-6 py-5 text-center">
            <Award
              className={`mx-auto h-12 w-12 ${
                summary.passed ? 'text-[#e6a94b]' : 'text-[#ef6f6c]'
              }`}
            />
            <h2 className="mt-3 font-display text-2xl text-[#ece9e2]">
              {summary.passed ? 'Examination Passed' : 'More Review Needed'}
            </h2>
            <p className="mt-1 text-sm text-[#a6abb5] tabular-nums">
              Score: <strong className="text-white">{summary.score}/{summary.total}</strong> ({summary.percent}%) · Required: {passPercent}%
            </p>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-4">
            <h3 className="text-xs font-semibold text-[#93b4d4]">
              Topic-Wise Performance
            </h3>
            <div className="mt-3 divide-y divide-white/8">
              {Object.entries(summary.breakdown).map(([topic, stat]) => {
                const ok = stat.correct === stat.total;
                return (
                  <div
                    key={topic}
                    className="flex items-center justify-between gap-4 py-2 text-xs"
                  >
                    <span className="truncate text-[#e0ddd6]">{topic}</span>
                    <span
                      className={`flex shrink-0 items-center gap-1.5 tabular-nums ${
                        ok ? 'text-[#6fcf97]' : 'text-[#f28482]'
                      }`}
                    >
                      {ok ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" />
                      )}
                      {stat.correct}/{stat.total}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-[#141822] px-6 py-4">
            <button
              type="button"
              onClick={() => {
                setAnswers({});
                setIdx(0);
                setSubmitted(false);
              }}
              className="flex items-center gap-1.5 rounded-md border border-white/15 bg-[#1b202b] px-4 py-2 text-xs font-medium text-white hover:bg-[#262d3d]"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Retake Exam
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md bg-[#e6a94b] px-5 py-2 text-xs font-semibold text-[#0b0d12] hover:bg-[#f0b85e]"
            >
              Continue
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-white/15 bg-[#0f121a] shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div className="min-w-0">
            <div className="text-xs text-[#969ba6] tabular-nums">
              {subtitle} · Question {idx + 1} of {questions.length} · Pass at{' '}
              {passPercent}%
            </div>
            <h2 className="mt-0.5 font-display text-xl text-[#ece9e2] truncate">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded border border-white/10 text-[#969ba6] hover:bg-white/5 hover:text-white"
            aria-label="Close exam"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          <div className="text-xs text-[#93b4d4]">Topic: {q.topic}</div>
          <p className="mt-2 text-base font-medium leading-relaxed text-[#ece9e2]">
            {q.prompt}
          </p>
          {q.code && (
            <pre className="font-mono-code mt-3 overflow-x-auto rounded-md border border-white/10 bg-[#090b10] p-4 text-xs leading-6 text-[#d6e4f5]">
              <code>{q.code}</code>
            </pre>
          )}
          <div className="mt-5 space-y-2.5">
            {q.options.map((opt, oIdx) => (
              <button
                key={oIdx}
                type="button"
                onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                className={`flex w-full items-center gap-3 rounded-md border px-4 py-3 text-left text-sm transition-colors ${
                  chosen === oIdx
                    ? 'border-[#e6a94b] bg-[#261f14] text-white'
                    : 'border-white/12 bg-[#161a24] text-[#e0ddd6] hover:border-white/30'
                }`}
              >
                <span className="font-mono-code text-xs text-[#969ba6]">
                  {String.fromCharCode(65 + oIdx)}.
                </span>
                <span>{opt}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#141822] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={idx === 0}
              onClick={() => setIdx(Math.max(0, idx - 1))}
              className="rounded border border-white/15 px-3 py-1.5 text-xs text-[#d6d3cb] disabled:opacity-40 hover:bg-white/5"
            >
              Previous
            </button>
            <span className="text-xs text-[#969ba6] tabular-nums">
              {Object.keys(answers).length}/{questions.length} answered
            </span>
          </div>

          <div className="flex items-center gap-2">
            {idx < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setIdx(idx + 1)}
                className="rounded-md bg-[#2a3244] px-4 py-2 text-xs font-semibold text-white hover:bg-[#354057]"
              >
                Next
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="rounded-md bg-[#9b2226] px-5 py-2 text-xs font-semibold text-white hover:bg-[#b52a2f]"
              >
                Submit Exam
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
