/**
 * Real Local Audio Engine for THE LAST ESCAPE.
 *
 * Uses bundled offline MP3 files in /public/audio/*.mp3 played via
 * HTML5 HTMLAudioElement so horror music, ambience, ghost cues, and
 * gameplay SFX are crisp, unmistakable, and reliable in Chrome, Edge,
 * mobile browsers, cross-origin iframes, and offline PWA installs.
 */

export type AudioBus = 'music' | 'env' | 'ghost' | 'sfx';

export interface AudioConfig {
  enabled: boolean;
  musicVolume: number;
  envVolume: number;
  ghostVolume: number;
  sfxVolume: number;
}

export type SoundEffectId =
  | 'bgm'
  | 'ghost_appear'
  | 'ghost_move'
  | 'ghost_attack'
  | 'ghost_vanish'
  | 'twinkle'
  | 'creak'
  | 'door_open'
  | 'door_close'
  | 'door_lock'
  | 'wind'
  | 'rain'
  | 'thunder'
  | 'heartbeat'
  | 'wrong'
  | 'correct'
  | 'candle_out'
  | 'key'
  | 'gate_open'
  | 'footsteps'
  | 'victory';

export interface SoundEffectMeta {
  id: SoundEffectId;
  label: string;
  file: string;
  bus: AudioBus;
}

const BASE_URL =
  typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
    ? import.meta.env.BASE_URL
    : '/';

const audioUrl = (fileName: string): string =>
  `${BASE_URL.replace(/\/?$/, '/')}audio/${fileName.replace(/^\/+/, '')}`;

const AUDIO_FILES: Record<SoundEffectId, string> = {
  bgm: audioUrl('background-horror.mp3'),
  ghost_appear: audioUrl('ghost-appearance.mp3'),
  ghost_move: audioUrl('ghost-movement.mp3'),
  ghost_attack: audioUrl('ghost-attack.mp3'),
  ghost_vanish: audioUrl('ghost-disappear.mp3'),
  twinkle: audioUrl('creepy-twinkle.mp3'),
  creak: audioUrl('wood-creak.mp3'),
  door_open: audioUrl('door-open.mp3'),
  door_close: audioUrl('door-close.mp3'),
  door_lock: audioUrl('door-lock.mp3'),
  wind: audioUrl('wind.mp3'),
  rain: audioUrl('rain.mp3'),
  thunder: audioUrl('thunder.mp3'),
  heartbeat: audioUrl('heartbeat.mp3'),
  wrong: audioUrl('wrong-answer.mp3'),
  correct: audioUrl('correct-answer.mp3'),
  candle_out: audioUrl('candle-out.mp3'),
  key: audioUrl('key-collect.mp3'),
  gate_open: audioUrl('gate-open.mp3'),
  footsteps: audioUrl('footsteps.mp3'),
  victory: audioUrl('victory.mp3'),
};

export const SOUND_EFFECT_LIST: SoundEffectMeta[] = [
  { id: 'bgm', label: 'BG Music', file: 'background-horror.mp3', bus: 'music' },
  { id: 'ghost_appear', label: 'Ghost Appear', file: 'ghost-appearance.mp3', bus: 'ghost' },
  { id: 'ghost_move', label: 'Ghost Move', file: 'ghost-movement.mp3', bus: 'ghost' },
  { id: 'ghost_attack', label: 'Ghost Attack', file: 'ghost-attack.mp3', bus: 'ghost' },
  { id: 'ghost_vanish', label: 'Ghost Vanish', file: 'ghost-disappear.mp3', bus: 'ghost' },
  { id: 'twinkle', label: 'Creepy Twinkle', file: 'creepy-twinkle.mp3', bus: 'ghost' },
  { id: 'creak', label: 'Wood Creak', file: 'wood-creak.mp3', bus: 'env' },
  { id: 'door_open', label: 'Door Open', file: 'door-open.mp3', bus: 'sfx' },
  { id: 'door_close', label: 'Door Close', file: 'door-close.mp3', bus: 'sfx' },
  { id: 'door_lock', label: 'Door Lock', file: 'door-lock.mp3', bus: 'sfx' },
  { id: 'wind', label: 'Wind', file: 'wind.mp3', bus: 'env' },
  { id: 'rain', label: 'Rain', file: 'rain.mp3', bus: 'env' },
  { id: 'thunder', label: 'Thunder', file: 'thunder.mp3', bus: 'env' },
  { id: 'heartbeat', label: 'Heartbeat', file: 'heartbeat.mp3', bus: 'sfx' },
  { id: 'wrong', label: 'Wrong Answer', file: 'wrong-answer.mp3', bus: 'sfx' },
  { id: 'correct', label: 'Correct Answer', file: 'correct-answer.mp3', bus: 'sfx' },
  { id: 'candle_out', label: 'Candle Out', file: 'candle-out.mp3', bus: 'sfx' },
  { id: 'key', label: 'Key Collect', file: 'key-collect.mp3', bus: 'sfx' },
  { id: 'gate_open', label: 'Chapter Gate', file: 'gate-open.mp3', bus: 'sfx' },
  { id: 'footsteps', label: 'Footsteps', file: 'footsteps.mp3', bus: 'sfx' },
];

interface ActiveSfxEntry {
  el: HTMLAudioElement;
  bus: AudioBus;
  gain: number;
}

class MansionAudioEngine {
  private enabled = true;
  private musicVol = 0.72;
  private envVol = 0.75;
  private ghostVol = 0.85;
  private sfxVol = 0.9;

  private ambientStarted = false;
  private inExterior = true;
  private tension = 0; // 0 = calm (7 candles) .. 1 = critical (1 candle)

  // Single looping instances — prevents duplicate background music/ambience
  private bgmAudio: HTMLAudioElement | null = null;
  private windAudio: HTMLAudioElement | null = null;
  private rainAudio: HTMLAudioElement | null = null;

  // Preloaded template elements for zero-latency SFX cloning
  private preloaded = false;
  private preloadCache = new Map<SoundEffectId, HTMLAudioElement>();

  // Currently playing one-shot SFX so Sound OFF mutes & stops them immediately
  private activeSfx = new Set<ActiveSfxEntry>();
  private maxConcurrentSfx = 16;

  // Timers & throttles
  private ambientTimer: number | null = null;
  private testTimers: number[] = [];
  private unlockTimers: number[] = [];
  private lastFootstepAt = 0;
  private lastHeartbeatAt = 0;
  private lastGhostMoveAt = 0;
  private lastWhisperAt = 0;
  private lastClickAt = 0;

  private lastError: string | null = null;
  private audioUnlocked = false;

  private isBrowser(): boolean {
    return typeof window !== 'undefined' && typeof Audio !== 'undefined';
  }

  private clamp01(v: number): number {
    if (!Number.isFinite(v)) return 0;
    return Math.max(0, Math.min(1, v));
  }

  private busVolume(bus: AudioBus): number {
    if (!this.enabled) return 0;
    switch (bus) {
      case 'music':
        return this.musicVol;
      case 'env':
        return this.envVol;
      case 'ghost':
        return this.ghostVol;
      case 'sfx':
        return this.sfxVol;
    }
  }

  private preloadAll(): void {
    if (this.preloaded || !this.isBrowser()) return;
    this.preloaded = true;
    (Object.keys(AUDIO_FILES) as SoundEffectId[]).forEach((id) => {
      try {
        const el = new Audio(AUDIO_FILES[id]);
        el.preload = 'auto';
        this.preloadCache.set(id, el);
      } catch {
        // Ignore preload errors in restricted environments
      }
    });
  }

  private ensureLoops(): void {
    if (!this.isBrowser()) return;
    if (!this.bgmAudio) {
      const a = new Audio(AUDIO_FILES.bgm);
      a.loop = true;
      a.preload = 'auto';
      a.volume = this.clamp01(this.busVolume('music') * 0.56);
      this.bgmAudio = a;
    }
    if (!this.windAudio) {
      const a = new Audio(AUDIO_FILES.wind);
      a.loop = true;
      a.preload = 'auto';
      a.volume = this.clamp01(this.busVolume('env') * 0.36);
      this.windAudio = a;
    }
    if (!this.rainAudio) {
      const a = new Audio(AUDIO_FILES.rain);
      a.loop = true;
      a.preload = 'auto';
      a.volume = this.clamp01(
        this.busVolume('env') * (this.inExterior ? 0.42 : 0.16),
      );
      this.rainAudio = a;
    }
  }

  private applyLoopVolumes(): void {
    if (this.bgmAudio) {
      this.bgmAudio.muted = !this.enabled;
      this.bgmAudio.volume = this.clamp01(
        this.busVolume('music') * (0.5 + this.tension * 0.12),
      );
      this.bgmAudio.playbackRate = 1 + this.tension * 0.06;
    }
    if (this.windAudio) {
      this.windAudio.muted = !this.enabled;
      this.windAudio.volume = this.clamp01(
        this.busVolume('env') * (this.inExterior ? 0.38 : 0.24),
      );
    }
    if (this.rainAudio) {
      this.rainAudio.muted = !this.enabled;
      this.rainAudio.volume = this.clamp01(
        this.busVolume('env') * (this.inExterior ? 0.44 : 0.16),
      );
    }
    this.activeSfx.forEach((entry) => {
      entry.el.muted = !this.enabled;
      entry.el.volume = this.clamp01(this.busVolume(entry.bus) * entry.gain);
    });
  }

  private safePlay(el: HTMLAudioElement): void {
    try {
      const result = el.play();
      if (result && typeof result.then === 'function') {
        result
          .then(() => {
            this.audioUnlocked = true;
            this.lastError = null;
          })
          .catch((err: unknown) => {
            this.lastError = err instanceof Error ? err.message : String(err);
          });
      }
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err);
    }
  }

  private startLoopsIfEnabled(): void {
    if (!this.enabled || !this.isBrowser()) return;
    this.ensureLoops();
    this.applyLoopVolumes();

    if (this.bgmAudio && this.bgmAudio.paused) {
      this.safePlay(this.bgmAudio);
    }
    if (this.windAudio && this.windAudio.paused) {
      this.safePlay(this.windAudio);
    }
    if (this.rainAudio && this.rainAudio.paused) {
      this.safePlay(this.rainAudio);
    }
  }

  private pauseAllImmediate(): void {
    this.clearTestTimers();
    this.clearUnlockTimers();
    if (this.ambientTimer !== null) {
      window.clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }

    if (this.bgmAudio) {
      this.bgmAudio.muted = true;
      this.bgmAudio.pause();
    }
    if (this.windAudio) {
      this.windAudio.muted = true;
      this.windAudio.pause();
    }
    if (this.rainAudio) {
      this.rainAudio.muted = true;
      this.rainAudio.pause();
    }

    this.activeSfx.forEach((entry) => {
      try {
        entry.el.muted = true;
        entry.el.pause();
        entry.el.currentTime = 0;
      } catch {
        // Ignore media reset errors
      }
    });
    this.activeSfx.clear();
  }

  private clearTestTimers(): void {
    if (!this.isBrowser()) return;
    this.testTimers.forEach((id) => window.clearTimeout(id));
    this.testTimers = [];
  }

  private clearUnlockTimers(): void {
    if (!this.isBrowser()) return;
    this.unlockTimers.forEach((id) => window.clearTimeout(id));
    this.unlockTimers = [];
  }

  private scheduleAmbientEvents(): void {
    if (!this.isBrowser() || this.ambientTimer !== null) return;
    this.ambientTimer = window.setInterval(() => {
      if (!this.enabled || !this.ambientStarted) return;
      const roll = Math.random();
      if (roll < 0.24) {
        this.playDistantThunder();
      } else if (roll < 0.48) {
        this.playWoodCreak();
      } else if (roll < 0.68) {
        this.playCreepyTwinkle(0.55);
      } else if (roll < 0.84) {
        this.playGhostMovement(0.5);
      }
    }, 8500);
  }

  /** Plays a one-shot sound effect independently so overlapping cues never mute each other. */
  private playSfx(
    id: SoundEffectId,
    bus: AudioBus,
    gain = 0.85,
    opts?: { playbackRate?: number; force?: boolean },
  ): void {
    if (!this.isBrowser()) return;
    if (!this.enabled && !opts?.force) return;

    this.preloadAll();

    // Trim oldest sound only if too many overlap simultaneously
    if (this.activeSfx.size >= this.maxConcurrentSfx) {
      const oldest = this.activeSfx.values().next().value as ActiveSfxEntry | undefined;
      if (oldest) {
        try {
          oldest.el.pause();
        } catch {
          // ignore
        }
        this.activeSfx.delete(oldest);
      }
    }

    const src = AUDIO_FILES[id];
    const el = new Audio(src);
    el.preload = 'auto';
    el.muted = false;
    el.volume = this.clamp01(
      (opts?.force ? Math.max(0.7, this.busVolume(bus)) : this.busVolume(bus)) *
        gain,
    );
    if (opts?.playbackRate) {
      el.playbackRate = Math.max(0.5, Math.min(2, opts.playbackRate));
    }

    const entry: ActiveSfxEntry = { el, bus, gain };
    this.activeSfx.add(entry);

    const cleanup = () => {
      this.activeSfx.delete(entry);
    };
    el.addEventListener('ended', cleanup, { once: true });
    el.addEventListener('error', cleanup, { once: true });

    this.safePlay(el);
  }

  // ==================== Public Lifecycle & Settings API ====================

  public unlock(): void {
    if (!this.enabled || !this.isBrowser()) return;
    this.preloadAll();
    this.ambientStarted = true;
    this.startLoopsIfEnabled();
    this.scheduleAmbientEvents();
  }

  public setEnabledImmediate(enabled: boolean): void {
    this.enabled = enabled;
    if (!this.isBrowser()) return;

    if (!enabled) {
      this.pauseAllImmediate();
      return;
    }

    this.preloadAll();
    this.ambientStarted = true;
    this.startLoopsIfEnabled();
    this.scheduleAmbientEvents();
  }

  public isAudioReady(): boolean {
    return this.enabled && this.audioUnlocked;
  }

  public getStatus(): {
    enabled: boolean;
    unlocked: boolean;
    bgmPlaying: boolean;
    windPlaying: boolean;
    rainPlaying: boolean;
    activeSfxCount: number;
    lastError: string | null;
  } {
    return {
      enabled: this.enabled,
      unlocked: this.audioUnlocked,
      bgmPlaying: !!this.bgmAudio && !this.bgmAudio.paused,
      windPlaying: !!this.windAudio && !this.windAudio.paused,
      rainPlaying: !!this.rainAudio && !this.rainAudio.paused,
      activeSfxCount: this.activeSfx.size,
      lastError: this.lastError,
    };
  }

  public configure(cfg: AudioConfig): void {
    const wasEnabled = this.enabled;
    this.enabled = cfg.enabled;
    this.musicVol = this.clamp01(cfg.musicVolume);
    this.envVol = this.clamp01(cfg.envVolume);
    this.ghostVol = this.clamp01(cfg.ghostVolume);
    this.sfxVol = this.clamp01(cfg.sfxVolume);

    if (!this.enabled) {
      this.pauseAllImmediate();
      return;
    }

    this.applyLoopVolumes();
    if ((!wasEnabled || this.ambientStarted) && this.isBrowser()) {
      this.startLoopsIfEnabled();
      if (this.ambientStarted) {
        this.scheduleAmbientEvents();
      }
    }
  }

  public setExteriorRain(exterior: boolean): void {
    this.inExterior = exterior;
    this.applyLoopVolumes();
  }

  public startAmbient(): void {
    this.ambientStarted = true;
    if (!this.enabled || !this.isBrowser()) return;
    this.preloadAll();
    this.startLoopsIfEnabled();
    this.scheduleAmbientEvents();
  }

  public setTension(candlesRemaining: number): void {
    const clamped = Math.max(0, Math.min(7, candlesRemaining));
    this.tension = (7 - clamped) / 6;
    this.applyLoopVolumes();
  }

  public updateGhostProximity(distance: number, visible: boolean): void {
    if (!this.enabled || !visible) return;
    const now = performance.now();
    if (distance < 10.5) {
      const intensity = Math.max(0.35, Math.min(1, 1 - distance / 11));
      const minGap = 950 - intensity * 460;
      if (now - this.lastHeartbeatAt > minGap) {
        this.playHeartbeat(intensity);
      }
    }
    if (distance < 7.5 && now - this.lastGhostMoveAt > 2800) {
      this.playGhostMovement(0.55);
    }
  }

  // ==================== Interactive Sound Test / Soundboard ====================

  public playTestSound(): void {
    if (!this.isBrowser()) return;
    this.clearTestTimers();
    this.setEnabledImmediate(true);

    // Play unmistakably audible layered horror sample from real local MP3s
    this.playSfx('twinkle', 'sfx', 0.92, { force: true });
    this.testTimers.push(
      window.setTimeout(() => {
        if (!this.enabled) return;
        this.playSfx('ghost_appear', 'ghost', 0.88, { force: true });
      }, 420),
    );
    this.testTimers.push(
      window.setTimeout(() => {
        if (!this.enabled) return;
        this.playSfx('key', 'sfx', 0.9, { force: true });
      }, 1300),
    );
  }

  public playEffectById(id: SoundEffectId): void {
    if (!this.isBrowser()) return;
    this.setEnabledImmediate(true);

    if (id === 'bgm') {
      this.ensureLoops();
      this.applyLoopVolumes();
      if (this.bgmAudio) {
        this.bgmAudio.currentTime = 0;
        this.safePlay(this.bgmAudio);
      }
      return;
    }
    if (id === 'wind') {
      this.playSfx('wind', 'env', 0.9);
      return;
    }
    if (id === 'rain') {
      this.playSfx('rain', 'env', 0.9);
      return;
    }

    const meta = SOUND_EFFECT_LIST.find((item) => item.id === id);
    this.playSfx(id, meta?.bus ?? 'sfx', 0.95);
  }

  // ==================== Distinct Horror & Gameplay Events ====================

  public playDistantThunder(): void {
    this.playSfx('thunder', 'env', 0.78, {
      playbackRate: 0.92 + Math.random() * 0.14,
    });
  }

  public playWoodCreak(): void {
    this.playSfx('creak', 'env', 0.74, {
      playbackRate: 0.9 + Math.random() * 0.18,
    });
  }

  public playDistantDoor(): void {
    this.playSfx('door_close', 'env', 0.55, { playbackRate: 0.88 });
  }

  public playHeartbeat(intensity = 0.7): void {
    const now = performance.now();
    if (now - this.lastHeartbeatAt < 420) return;
    this.lastHeartbeatAt = now;
    this.playSfx('heartbeat', 'sfx', 0.45 + this.clamp01(intensity) * 0.52, {
      playbackRate: 0.95 + this.clamp01(intensity) * 0.15,
    });
  }

  public playGhostWhisper(strength = 0.7): void {
    const now = performance.now();
    if (now - this.lastWhisperAt < 1100) return;
    this.lastWhisperAt = now;
    // Use ghost_move for soft drifting whispers so it feels distinct from full appearance
    this.playSfx('ghost_move', 'ghost', 0.35 + this.clamp01(strength) * 0.48, {
      playbackRate: 0.92 + Math.random() * 0.14,
    });
  }

  public playGhostAppear(): void {
    this.playSfx('ghost_appear', 'ghost', 0.95);
  }

  public playGhostMovement(strength = 0.75): void {
    const now = performance.now();
    if (now - this.lastGhostMoveAt < 900) return;
    this.lastGhostMoveAt = now;
    this.playSfx('ghost_move', 'ghost', 0.45 + this.clamp01(strength) * 0.45, {
      playbackRate: 0.9 + Math.random() * 0.16,
    });
  }

  public playGhostApproaching(): void {
    this.playGhostMovement(0.95);
  }

  public playGhostAttack(): void {
    this.playSfx('ghost_attack', 'ghost', 1.0);
  }

  public playGameOverSting(): void {
    this.playGhostAttack();
  }

  public playGhostVanish(): void {
    this.playSfx('ghost_vanish', 'ghost', 0.85);
  }

  public playCreepyTwinkle(strength = 0.8): void {
    this.playSfx('twinkle', 'ghost', 0.35 + this.clamp01(strength) * 0.55, {
      playbackRate: 0.94 + Math.random() * 0.14,
    });
  }

  public playClick(): void {
    const now = performance.now();
    if (now - this.lastClickAt < 70) return;
    this.lastClickAt = now;
    this.playSfx('twinkle', 'sfx', 0.16, { playbackRate: 1.55 });
  }

  public playFootstep(): void {
    const now = performance.now();
    if (now - this.lastFootstepAt < 460) return;
    this.lastFootstepAt = now;
    this.playSfx('footsteps', 'sfx', 0.62, {
      playbackRate: 0.92 + Math.random() * 0.16,
    });
  }

  public playDoorOpenCreak(): void {
    this.playSfx('door_open', 'sfx', 0.88);
  }

  public playDoorSlam(): void {
    this.playSfx('door_close', 'sfx', 0.96);
  }

  public playDoorLock(): void {
    this.playSfx('door_lock', 'sfx', 0.9);
  }

  public playLockedDoorRattle(): void {
    this.playDoorLock();
  }

  public playKeyPickup(): void {
    this.playSfx('key', 'sfx', 0.96);
    if (this.isBrowser()) {
      this.unlockTimers.push(
        window.setTimeout(() => {
          this.playCreepyTwinkle(0.62);
        }, 180),
      );
    }
  }

  public playKeyInsertAndUnlock(): void {
    this.clearUnlockTimers();
    this.playDoorLock();
    if (this.isBrowser()) {
      this.unlockTimers.push(
        window.setTimeout(() => {
          this.playSfx('gate_open', 'sfx', 0.98);
        }, 320),
      );
    }
  }

  public playDoorUnlock(): void {
    this.playKeyPickup();
    if (this.isBrowser()) {
      this.unlockTimers.push(
        window.setTimeout(() => {
          this.playDoorOpenCreak();
        }, 360),
      );
    }
  }

  public playCorrect(): void {
    this.playSfx('correct', 'sfx', 0.92);
  }

  public playWrong(): void {
    this.playSfx('wrong', 'sfx', 0.96);
  }

  public playCandleExtinguish(): void {
    this.playSfx('candle_out', 'sfx', 0.96, {
      playbackRate: 0.92 + Math.random() * 0.18,
    });
  }

  public playVictory(): void {
    this.playSfx('victory', 'music', 0.95);
  }
}

export const audioEngine = new MansionAudioEngine();
