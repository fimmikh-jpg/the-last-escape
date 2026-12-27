import { useEffect, useRef, useState } from 'react';
import { ASSETS } from '../assets/assets';
import { MansionSceneEngine } from '../engine/mansionScene';
import type {
  ActiveRoomSnapshot,
  CharacterCustomization,
  CinematicCaption,
  CorridorSnapshot,
  GraphicsQuality,
  InteractionTarget,
  SceneMode,
} from '../types/game';

interface MansionViewportProps {
  mode: SceneMode;
  paused: boolean;
  quizActive?: boolean;
  studioCloseup?: boolean;
  character: CharacterCustomization;
  roomSnapshot: ActiveRoomSnapshot | null;
  corridorSnapshot: CorridorSnapshot | null;
  graphics: GraphicsQuality;
  performanceMode: boolean;
  sensitivity: number;
  touchMove: { x: number; y: number };
  touchLook: { x: number; y: number };
  gateUnlockNonce: number;
  openDoorTarget: { roomId: number; nonce: number } | null;
  onInteractionTarget?: (target: InteractionTarget) => void;
  onWalkedOutRoom?: () => void;
  onWalkedThroughGate?: (chapterId: number) => void;
  onCinematicCaption?: (caption: CinematicCaption | null) => void;
  onIntroComplete?: () => void;
  onGameOverComplete?: () => void;
  onEndingComplete?: () => void;
}

export function MansionViewport({
  mode,
  paused,
  quizActive = false,
  studioCloseup = false,
  character,
  roomSnapshot,
  corridorSnapshot,
  graphics,
  performanceMode,
  sensitivity,
  touchMove,
  touchLook,
  gateUnlockNonce,
  openDoorTarget,
  onInteractionTarget,
  onWalkedOutRoom,
  onWalkedThroughGate,
  onCinematicCaption,
  onIntroComplete,
  onGameOverComplete,
  onEndingComplete,
}: MansionViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MansionSceneEngine | null>(null);
  const [fallback, setFallback] = useState(false);

  const cbRef = useRef({
    onInteractionTarget,
    onWalkedOutRoom,
    onWalkedThroughGate,
    onCinematicCaption,
    onIntroComplete,
    onGameOverComplete,
    onEndingComplete,
  });
  cbRef.current = {
    onInteractionTarget,
    onWalkedOutRoom,
    onWalkedThroughGate,
    onCinematicCaption,
    onIntroComplete,
    onGameOverComplete,
    onEndingComplete,
  };

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    try {
      const engine = new MansionSceneEngine(el, {
        onInteractionTarget: (t) => cbRef.current.onInteractionTarget?.(t),
        onWalkedOutRoom: () => cbRef.current.onWalkedOutRoom?.(),
        onWalkedThroughGate: (id) => cbRef.current.onWalkedThroughGate?.(id),
        onCinematicCaption: (c) => cbRef.current.onCinematicCaption?.(c),
        onIntroComplete: () => cbRef.current.onIntroComplete?.(),
        onGameOverComplete: () => cbRef.current.onGameOverComplete?.(),
        onEndingComplete: () => cbRef.current.onEndingComplete?.(),
        onContextLost: (lost) => setFallback(lost),
      });
      engineRef.current = engine;
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch {
      setFallback(true);
    }
  }, []);

  useEffect(() => {
    engineRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    engineRef.current?.setQuizActive(quizActive);
  }, [quizActive]);

  useEffect(() => {
    engineRef.current?.setStudioCloseup(studioCloseup);
  }, [studioCloseup]);

  useEffect(() => {
    engineRef.current?.setMode(mode);
  }, [mode]);

  useEffect(() => {
    engineRef.current?.updateCharacter(character);
  }, [character]);

  useEffect(() => {
    if (roomSnapshot) {
      engineRef.current?.setRoomState(roomSnapshot);
    }
  }, [roomSnapshot]);

  useEffect(() => {
    if (corridorSnapshot) {
      engineRef.current?.setCorridorState(corridorSnapshot);
    }
  }, [corridorSnapshot]);

  useEffect(() => {
    engineRef.current?.applySettings(graphics, performanceMode, sensitivity);
  }, [graphics, performanceMode, sensitivity]);

  useEffect(() => {
    engineRef.current?.setTouchMove(touchMove.x, touchMove.y);
  }, [touchMove.x, touchMove.y]);

  useEffect(() => {
    engineRef.current?.setTouchLook(touchLook.x, touchLook.y);
  }, [touchLook.x, touchLook.y]);

  useEffect(() => {
    if (gateUnlockNonce > 0) {
      engineRef.current?.triggerGateUnlockAnimation();
    }
  }, [gateUnlockNonce]);

  useEffect(() => {
    if (openDoorTarget && openDoorTarget.nonce > 0) {
      engineRef.current?.openCorridorDoor(openDoorTarget.roomId);
    }
  }, [openDoorTarget]);

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#07090e]">
      {fallback && (
        <img
          src={ASSETS.mansionHero}
          alt="Haunted mansion backdrop"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-50"
        />
      )}
      <div ref={mountRef} className="h-full w-full" />
    </div>
  );
}
