import { Printer } from 'lucide-react';
import { ASSETS } from '../assets/assets';
import type { GameSaveData } from '../types/game';

interface CertificateViewProps {
  save: GameSaveData;
  onReturnHub: () => void;
}

export function CertificateView({ save, onReturnHub }: CertificateViewProps) {
  const dateStr = save.finalExam?.dateIso
    ? new Date(save.finalExam.dateIso).toLocaleDateString()
    : new Date().toLocaleDateString();
  const scorePct = save.finalExam?.percent ?? 100;

  return (
    <div className="fixed inset-0 z-30 flex flex-col items-center justify-center overflow-y-auto bg-black/55 p-4 sm:p-8">
      <div className="relative w-full max-w-3xl overflow-hidden rounded-lg border border-[#c9a66b]/55 bg-[#0e1118] shadow-2xl">
        <img
          src={ASSETS.certificateBg}
          alt="Ornate gothic certificate background"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="relative z-10 px-6 py-10 text-center sm:px-14 sm:py-14">
          <div className="text-xs font-medium tracking-[0.22em] text-[#e6a94b]">
            Certificate of Mastery
          </div>
          <h1 className="mt-3 font-display text-3xl text-[#ece9e2] sm:text-5xl">
            The Last Escape
          </h1>
          <div className="mt-2 font-display text-lg text-[#93b4d4]">
            You Are Free!
          </div>

          <p className="mt-8 text-sm text-[#c7cbd3]">This certifies that</p>
          <div className="mt-2 font-display text-2xl text-[#f5d38c] sm:text-4xl">
            {save.playerName || 'Brave Explorer'}
          </div>
          <p className="mx-auto mt-5 max-w-lg text-sm leading-relaxed text-[#d9d5cc]">
            has successfully completed all 100 haunted rooms, mastered all 8
            core chapters of C++ programming, passed every chapter test, and
            achieved <strong className="text-white tabular-nums">{scorePct}%</strong>{' '}
            on the Final Examination.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-8 border-t border-[#c9a66b]/30 pt-6 text-xs text-[#b9bec9] tabular-nums">
            <div>
              <div className="text-[#969ba6]">Rooms Escaped</div>
              <div className="mt-1 text-sm font-semibold text-[#ece9e2]">
                {save.completedRooms.length} / 100
              </div>
            </div>
            <div>
              <div className="text-[#969ba6]">Completed On</div>
              <div className="mt-1 text-sm font-semibold text-[#ece9e2]">
                {dateStr}
              </div>
            </div>
            <div>
              <div className="text-[#969ba6]">Curriculum</div>
              <div className="mt-1 text-sm font-semibold text-[#ece9e2]">
                Core C++ (Ch 1–8)
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="no-print mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => window.print()}
          className="flex items-center gap-2 rounded-md bg-[#e6a94b] px-5 py-2.5 text-sm font-semibold text-[#0b0d12] hover:bg-[#f0b85e]"
        >
          <Printer className="h-4 w-4" /> Print / Save Certificate
        </button>
        <button
          type="button"
          onClick={onReturnHub}
          className="rounded-md border border-white/20 bg-[#141822] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#1e2432]"
        >
          Return to Mansion
        </button>
      </div>
    </div>
  );
}
