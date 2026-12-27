import { useRef } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  DoorOpen,
  Hand,
  Map as MapIcon,
  Pause,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import type { InteractionTarget } from '../types/game';

interface TouchControlsProps {
  visible: boolean;
  inCorridor: boolean;
  target: InteractionTarget;
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onInteract: () => void;
  onOpenLesson: () => void;
  onDoorAction: () => void;
  onOpenMap: () => void;
  onPause: () => void;
}

export function TouchControls({
  visible,
  inCorridor,
  target,
  onMove,
  onLook,
  onInteract,
  onOpenLesson,
  onDoorAction,
  onOpenMap,
  onPause,
}: TouchControlsProps) {
  const activeDirs = useRef(new Set<string>());

  if (!visible) return null;

  const pushDir = () => {
    let x = 0;
    let y = 0;
    if (activeDirs.current.has('up')) y -= 1;
    if (activeDirs.current.has('down')) y += 1;
    if (activeDirs.current.has('left')) x -= 1;
    if (activeDirs.current.has('right')) x += 1;
    onMove(x, y);
  };

  const bindDir = (dir: 'up' | 'down' | 'left' | 'right') => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      activeDirs.current.add(dir);
      pushDir();
    },
    onPointerUp: () => {
      activeDirs.current.delete(dir);
      pushDir();
    },
    onPointerCancel: () => {
      activeDirs.current.delete(dir);
      pushDir();
    },
    onPointerLeave: () => {
      activeDirs.current.delete(dir);
      pushDir();
    },
  });

  const bindLook = (dx: number) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      onLook(dx, 0);
    },
    onPointerUp: () => onLook(0, 0),
    onPointerCancel: () => onLook(0, 0),
    onPointerLeave: () => onLook(0, 0),
  });

  const hasTarget = target.kind !== 'none';
  const btnBase =
    'flex h-12 w-12 select-none touch-none items-center justify-center rounded-md border border-white/20 bg-[#0d1016]/88 text-[#e5e2dc] active:bg-[#2a3140] active:border-[#c99b52]';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between gap-2 p-3 sm:p-5">
      {/* Explicit 4-Direction Arrow Pad (Android + optional PC touch mode) */}
      <div
        className="pointer-events-auto grid grid-cols-3 grid-rows-3 gap-1.5"
        aria-label="Movement controls"
      >
        <div />
        <button type="button" className={btnBase} aria-label="Move forward" {...bindDir('up')}>
          <ArrowUp className="h-5 w-5" />
        </button>
        <div />
        <button type="button" className={btnBase} aria-label="Move left" {...bindDir('left')}>
          <ArrowLeft className="h-5 w-5" />
        </button>
        <button type="button" className={btnBase} aria-label="Move backward" {...bindDir('down')}>
          <ArrowDown className="h-5 w-5" />
        </button>
        <button type="button" className={btnBase} aria-label="Move right" {...bindDir('right')}>
          <ArrowRight className="h-5 w-5" />
        </button>
        <div />
        <div />
        <div />
      </div>

      {/* Camera Rotation + Interact + Door + Map + Pause */}
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className="flex h-10 w-10 select-none touch-none items-center justify-center rounded-md border border-white/15 bg-[#0d1016]/85 text-[#c7ccd6] active:bg-[#262c38]"
            aria-label="Rotate camera left"
            {...bindLook(-1)}
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            className="flex h-10 w-10 select-none touch-none items-center justify-center rounded-md border border-white/15 bg-[#0d1016]/85 text-[#c7ccd6] active:bg-[#262c38]"
            aria-label="Rotate camera right"
            {...bindLook(1)}
          >
            <RotateCw className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onInteract}
            className={`flex h-12 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold whitespace-nowrap ${
              hasTarget
                ? 'border-[#d6a451] bg-[#2e2313] text-[#f5d595]'
                : 'border-white/20 bg-[#0d1016]/88 text-[#d8d4cc]'
            }`}
            aria-label="Interact"
          >
            <Hand className="h-4 w-4" /> Interact
          </button>

          {!inCorridor && (
            <button
              type="button"
              onClick={onOpenLesson}
              className="flex h-12 w-12 items-center justify-center rounded-md border border-white/20 bg-[#0d1016]/88 text-[#ece9e2]"
              aria-label="Study lesson"
              title="Lesson"
            >
              <BookOpen className="h-5 w-5" />
            </button>
          )}

          <button
            type="button"
            onClick={onDoorAction}
            className={`flex h-12 w-12 items-center justify-center rounded-md border text-[#ece9e2] ${
              target.kind === 'room_door' ||
              target.kind === 'chapter_gate' ||
              (target.kind === 'exit_door' && target.unlocked)
                ? 'border-[#d6a451] bg-[#8f2226]'
                : 'border-white/20 bg-[#0d1016]/88'
            }`}
            aria-label="Door action"
            title="Door"
          >
            <DoorOpen className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={onOpenMap}
            className="flex h-12 w-12 items-center justify-center rounded-md border border-white/20 bg-[#0d1016]/88 text-[#ece9e2]"
            aria-label="Mansion map"
            title="Map"
          >
            <MapIcon className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={onPause}
            className="flex h-12 w-12 items-center justify-center rounded-md border border-white/20 bg-[#0d1016]/88 text-[#ece9e2]"
            aria-label="Pause"
            title="Pause"
          >
            <Pause className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
