import { useState } from 'react';
import { Download, FileCode2, ShieldCheck, X } from 'lucide-react';
import { GODOT_BLUEPRINT_FILES } from '../data/godotExport';
import { ALL_ROOMS, TOTAL_QUESTIONS, TOTAL_ROOMS } from '../data/rooms';
import { CHAPTERS } from '../data/chapters';

interface PlatformKitModalProps {
  onClose: () => void;
}

function triggerDownload(filename: string, content: string, mime = 'text/plain') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function PlatformKitModal({ onClose }: PlatformKitModalProps) {
  const [selectedFile, setSelectedFile] = useState(0);
  const current = GODOT_BLUEPRINT_FILES[selectedFile];

  const handleDownloadCurriculum = () => {
    const payload = JSON.stringify(
      {
        title: 'The Last Escape',
        totalRooms: TOTAL_ROOMS,
        totalQuestions: TOTAL_QUESTIONS,
        offlineOnly: true,
        chapters: CHAPTERS,
        rooms: ALL_ROOMS,
      },
      null,
      2,
    );
    triggerDownload(
      'curriculum_100_rooms.json',
      payload,
      'application/json',
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-2 sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-white/15 bg-[#0f121a] shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3.5">
            <img
              src="/pwa-512x512.png"
              alt="The Last Escape App Icon"
              className="h-12 w-12 rounded-lg border border-white/15 object-cover shrink-0"
            />
            <div>
              <div className="text-xs text-[#969ba6]">
                The Last Escape · v1.0.0 · LEARN. SURVIVE. ESCAPE.
              </div>
              <h2 className="mt-0.5 font-display text-xl text-[#ece9e2]">
                Android APK/AAB, Windows EXE &amp; Store Kit
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded border border-white/10 text-[#969ba6] hover:bg-white/5 hover:text-white"
            aria-label="Close publishing kit"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-white/10 bg-[#141822] px-5 py-3 text-xs leading-relaxed text-[#c7cbd3]">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#e6a94b]" />
            <p>
              This game is fully playable offline right now and can be installed
              as an offline app on Windows (Edge/Chrome) and Android (Chrome).
              Native compiled <strong className="text-white">.exe</strong>,{' '}
              <strong className="text-white">.apk</strong>, and{' '}
              <strong className="text-white">.aab</strong> binaries require
              running Godot 4 locally on your computer — download the starter
              scripts, local Windows export helper (
              <code className="text-[#e6a94b]">build_windows.bat</code>), and
              complete 100-room JSON dataset below. Store publishing is not yet
              live on Google Play.
            </p>
          </div>
        </div>

        <div className="flex flex-1 flex-col overflow-hidden md:flex-row">
          {/* File list */}
          <div className="flex shrink-0 flex-row gap-1 overflow-x-auto border-b border-white/10 bg-[#12151e] p-3 md:w-60 md:flex-col md:border-b-0 md:border-r">
            {GODOT_BLUEPRINT_FILES.map((file, idx) => (
              <button
                key={file.filename}
                type="button"
                onClick={() => setSelectedFile(idx)}
                className={`flex items-center gap-2 rounded-md px-3 py-2 text-left text-xs transition-colors whitespace-nowrap ${
                  selectedFile === idx
                    ? 'bg-[#252c3d] text-[#e6a94b]'
                    : 'text-[#a6abb5] hover:bg-white/5 hover:text-white'
                }`}
              >
                <FileCode2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{file.label}</span>
              </button>
            ))}

            <button
              type="button"
              onClick={handleDownloadCurriculum}
              className="mt-auto flex items-center justify-center gap-2 rounded-md border border-[#e6a94b]/40 bg-[#231d12] px-3 py-2.5 text-xs font-semibold text-[#e6a94b] hover:bg-[#2f2616] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" /> Export 100-Room JSON
            </button>
          </div>

          {/* Code preview */}
          <div className="flex flex-1 flex-col overflow-hidden p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <div>
                <div className="text-sm font-semibold text-[#ece9e2]">
                  {current.filename}
                </div>
                <div className="text-xs text-[#969ba6]">
                  {current.description}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  triggerDownload(current.filename.split('/').pop() || current.filename, current.content)
                }
                className="flex items-center gap-1.5 rounded bg-[#2a3244] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#364057]"
              >
                <Download className="h-3.5 w-3.5" /> Download File
              </button>
            </div>
            <pre className="font-mono-code flex-1 overflow-auto rounded-md border border-white/10 bg-[#090b10] p-4 text-xs leading-6 text-[#d6e4f5]">
              <code>{current.content}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
