import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getChapterById } from '../data/chapters';
import type {
  ActiveRoomSnapshot,
  CharacterCustomization,
  CinematicCaption,
  CorridorSnapshot,
  GraphicsQuality,
  InteractionTarget,
  SceneMode,
} from '../types/game';
import { audioEngine } from './audioEngine';
import {
  type ChapterGateRig,
  createChapterGateRig,
  createOrnateKeyMesh,
  createRealisticExplorerRig,
  createRealisticGhostRig,
  type ExplorerRig,
  type GhostRig,
} from './entities';
import {
  getRoomVisualConfig,
  populateArchetypeRoomProps,
} from './roomArchetypes';
import {
  createBrokenWindowTexture,
  createContactShadowTexture,
  createDamagedWallPBR,
  createDoorPlateTexture,
  createDoorWoodPBR,
  createPaintingTexture,
  createRugTexture,
  createStonePBR,
  createWoodFloorPBR,
  type PBRTextureSet,
} from './textures';

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camPos = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface MansionCallbacks {
  onInteractionTarget?: (target: InteractionTarget) => void;
  onWalkedOutRoom?: () => void;
  onWalkedThroughGate?: (chapterId: number) => void;
  onCinematicCaption?: (caption: CinematicCaption | null) => void;
  onIntroComplete?: () => void;
  onGameOverComplete?: () => void;
  onEndingComplete?: () => void;
  onContextLost?: (lost: boolean) => void;
}

interface CandleUnit {
  flame: THREE.Mesh;
  light: THREE.PointLight;
  phase: number;
}

interface CorridorDoorRef {
  roomId: number;
  topic: string;
  unlocked: boolean;
  completed: boolean;
  x: number;
  z: number;
  side: -1 | 1;
  pivot: THREE.Group;
  openProgress: number;
}

export class MansionSceneEngine {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmremGenerator: THREE.PMREMGenerator;
  private envTex: THREE.Texture;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private maxAniso = 4;

  // Scene mode groups
  private mode: SceneMode = 'title';
  private titleGroup = new THREE.Group();
  private studioGroup = new THREE.Group();
  private introGroup = new THREE.Group();
  private corridorGroup = new THREE.Group();
  private roomGroup = new THREE.Group();
  private endingGroup = new THREE.Group();
  private victoryGroup = new THREE.Group();

  // Shared disposable base PBR texture sets
  private woodPBR: PBRTextureSet;
  private stonePBR: PBRTextureSet;
  private doorPBR: PBRTextureSet;
  private brokenWinTex: THREE.CanvasTexture;
  private shadowTex: THREE.CanvasTexture;
  private dynamicTextures: THREE.Texture[] = [];
  private corridorTextures: THREE.Texture[] = [];

  // Title / exterior elements
  private titleWindows: THREE.MeshStandardMaterial[] = [];
  private titleRain: THREE.Points | null = null;
  private titleRainPos: Float32Array | null = null;
  private titleLightning: THREE.DirectionalLight | null = null;
  private nextLightning = 5.5;
  private lightningFlash = 0;

  // Intro cinematic state
  private introTime = 0;
  private introLastCue = -1;
  private introChar: ExplorerRig | null = null;
  private introGhost: GhostRig | null = null;
  private introDoorL: THREE.Group | null = null;
  private introDoorR: THREE.Group | null = null;
  private introRain: THREE.Points | null = null;
  private introRainPos: Float32Array | null = null;
  private introLightning: THREE.DirectionalLight | null = null;
  private introInteriorGroup = new THREE.Group();
  private introSlammed = false;
  private introDoorTried = false;

  // Game Over cinematic state
  private gameOverTime = 0;
  private gameOverFinished = false;

  // Ending cinematic state
  private endingTime = 0;
  private endingLastCue = -1;
  private endingChar: ExplorerRig | null = null;
  private endingGhost: GhostRig | null = null;
  private endingGateL: THREE.Group | null = null;
  private endingGateR: THREE.Group | null = null;
  private endingLights: THREE.PointLight[] = [];

  // Character studio & victory
  private studioChar: ExplorerRig | null = null;
  private victoryChar: ExplorerRig | null = null;

  // Room gameplay elements
  private roomChar: ExplorerRig | null = null;
  private roomGhost: GhostRig | null = null;
  private roomDoorPivot: THREE.Group | null = null;
  private roomDoorGlowMat: THREE.MeshStandardMaterial | null = null;
  private roomAmbient: THREE.HemisphereLight | null = null;
  private roomKeyLight: THREE.DirectionalLight | null = null;
  private roomCandles: CandleUnit[] = [];
  private roomSpinners: THREE.Mesh[] = [];
  private roomDust: THREE.Points | null = null;
  private roomDustPos: Float32Array | null = null;
  private roomHalfW = 7.5;
  private roomHalfD = 7.5;
  private roomLecternZ = 1.2;
  private builtRoomKey = '';
  private walkedOutTriggered = false;
  private lastGhostVisibleRoom = false;

  // Corridor gameplay elements
  private corridorChar: ExplorerRig | null = null;
  private corridorGhost: GhostRig | null = null;
  private corridorDoors: CorridorDoorRef[] = [];
  private corridorKeyPedestal: THREE.Group | null = null;
  private corridorKeyMesh: THREE.Group | null = null;
  private corridorGate: ChapterGateRig | null = null;
  private corridorDust: THREE.Points | null = null;
  private corridorDustPos: Float32Array | null = null;
  private corridorSconces: THREE.PointLight[] = [];
  private corridorLength = 34;
  private corridorGateZ = -28;
  private corridorKeyZ = -22;
  private corridorGhostTimer = 3.5;
  private corridorGhostActive = false;
  private corridorGhostZ = -18;
  private corridorGhostX = 0;
  private gateUnlockAnim = -1; // -1 inactive, 0..2.4 animating
  private walkedThroughGateTriggered = false;
  private builtCorridorKey = '';
  private currentCorridor: CorridorSnapshot | null = null;

  // Movement & Camera Input
  private keys = new Set<string>();
  private touchMove = { x: 0, y: 0 };
  private touchLook = { x: 0, y: 0 };
  private yaw = 0;
  private pitch = 0.18;
  private sensitivity = 1;
  private isDragging = false;
  private lastPtr = { x: 0, y: 0 };
  private playerPos = new THREE.Vector3(0, 0, 5.2);
  private playerVel = new THREE.Vector2(0, 0);
  private playerFacing = Math.PI;
  private doorOpenProgress = 0;
  private ghostTargetZ = -11.5;
  private ghostOpacity = 0;
  private walkPhase = 0;
  private lastTargetKey = 'none';
  private paused = false;
  private studioCloseup = false;
  private quizActive = false;

  private currentRoom: ActiveRoomSnapshot | null = null;
  private currentChar: CharacterCustomization = {
    gender: 'boy',
    jacketColor: '#243040',
    hairColor: '#1f1712',
    lanternColor: '#d99a45',
    skinTone: '#d9b092',
    eyeColor: '#4b3120',
    hairStyle: 'short_classic',
  };
  private callbacks: MansionCallbacks;
  private boundResize: () => void;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundPtrDown: (e: PointerEvent) => void;
  private boundPtrMove: (e: PointerEvent) => void;
  private boundPtrUp: () => void;
  private boundContextLost: (e: Event) => void;
  private boundContextRestored: () => void;

  constructor(container: HTMLElement, callbacks: MansionCallbacks = {}) {
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const w = Math.max(container.clientWidth || window.innerWidth, 320);
    const h = Math.max(container.clientHeight || window.innerHeight, 240);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#07090e');
    this.scene.fog = new THREE.FogExp2('#07090e', 0.036);

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTex = this.pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    this.scene.environment = this.envTex;

    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.1, 160);
    this.camera.position.set(0, 5.5, 19);

    // Base procedural PBR textures
    this.woodPBR = createWoodFloorPBR(this.maxAniso, 4, 4);
    this.stonePBR = createStonePBR(this.maxAniso, 4, 2);
    this.doorPBR = createDoorWoodPBR(this.maxAniso);
    this.brokenWinTex = createBrokenWindowTexture();
    this.shadowTex = createContactShadowTexture();

    this.scene.add(
      this.titleGroup,
      this.studioGroup,
      this.introGroup,
      this.corridorGroup,
      this.roomGroup,
      this.endingGroup,
      this.victoryGroup,
    );

    this.buildTitleExterior();
    this.buildCharacterStudio();
    this.buildIntroScene();
    this.buildEndingScene();
    this.buildVictoryScene();
    this.setSceneVisibility('title');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Input listeners
    this.boundResize = () => this.handleResize();
    this.boundKeyDown = (e) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      this.keys.add(e.code);
    };
    this.boundKeyUp = (e) => this.keys.delete(e.code);
    this.boundPtrDown = (e) => {
      this.isDragging = true;
      this.lastPtr.x = e.clientX;
      this.lastPtr.y = e.clientY;
    };
    this.boundPtrMove = (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPtr.x;
      const dy = e.clientY - this.lastPtr.y;
      this.lastPtr.x = e.clientX;
      this.lastPtr.y = e.clientY;
      if (this.mode === 'room' || this.mode === 'corridor') {
        this.yaw -= dx * 0.005 * this.sensitivity;
        this.pitch = THREE.MathUtils.clamp(
          this.pitch + dy * 0.0035 * this.sensitivity,
          -0.25,
          0.62,
        );
      } else if (this.mode === 'character' && this.studioChar) {
        this.studioChar.root.rotation.y += dx * 0.012;
      }
    };
    this.boundPtrUp = () => {
      this.isDragging = false;
    };
    this.boundContextLost = (e) => {
      e.preventDefault();
      this.callbacks.onContextLost?.(true);
    };
    this.boundContextRestored = () => {
      this.callbacks.onContextLost?.(false);
    };

    window.addEventListener('resize', this.boundResize);
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.boundPtrDown);
    window.addEventListener('pointermove', this.boundPtrMove);
    window.addEventListener('pointerup', this.boundPtrUp);
    dom.addEventListener('webglcontextlost', this.boundContextLost);
    dom.addEventListener('webglcontextrestored', this.boundContextRestored);

    this.tick();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.keys.clear();
      this.touchMove.x = 0;
      this.touchMove.y = 0;
      this.touchLook.x = 0;
      this.touchLook.y = 0;
    }
  }

  public setStudioCloseup(closeup: boolean): void {
    this.studioCloseup = closeup;
    if (closeup && this.studioChar) {
      // Smoothly bring character face forward toward camera
      this.studioChar.root.rotation.y = 0;
    }
  }

  public setQuizActive(active: boolean): void {
    this.quizActive = active;
    if (active) {
      this.keys.clear();
      this.touchMove.x = 0;
      this.touchMove.y = 0;
      this.touchLook.x = 0;
      this.touchLook.y = 0;
    }
  }

  public setMode(mode: SceneMode): void {
    this.mode = mode;
    this.setSceneVisibility(mode);
    this.lastTargetKey = 'none';
    this.callbacks.onInteractionTarget?.({ kind: 'none' });

    if (mode === 'title' || mode === 'overview') {
      this.scene.background = new THREE.Color('#07090e');
      this.scene.fog = new THREE.FogExp2('#07090e', mode === 'overview' ? 0.024 : 0.032);
      audioEngine.setExteriorRain(true);
      audioEngine.updateGhostProximity(99, false);
    } else if (mode === 'intro') {
      this.introTime = 0;
      this.introLastCue = -1;
      this.introSlammed = false;
      this.introDoorTried = false;
      this.scene.background = new THREE.Color('#06080d');
      this.scene.fog = new THREE.FogExp2('#06080d', 0.032);
      audioEngine.setExteriorRain(true);
      audioEngine.startAmbient();
      if (this.introDoorL && this.introDoorR) {
        this.introDoorL.rotation.y = 0;
        this.introDoorR.rotation.y = 0;
      }
      if (this.introChar) {
        this.introChar.root.position.set(0, 0, 21.5);
        this.introChar.root.rotation.y = Math.PI;
      }
      if (this.introGhost) {
        this.setGhostOpacity(this.introGhost, 0);
        this.introGhost.root.position.set(0, 0, -14.5);
      }
    } else if (mode === 'gameover') {
      this.gameOverTime = 0;
      this.gameOverFinished = false;
      audioEngine.setExteriorRain(false);
      audioEngine.playGameOverSting();
      this.callbacks.onCinematicCaption?.({
        heading: 'THE CANDLES ARE GONE',
        line: 'Darkness closes in as the ghost reaches you…',
        emphasis: true,
      });
    } else if (mode === 'character') {
      this.scene.background = new THREE.Color('#0c0e14');
      this.scene.fog = new THREE.FogExp2('#0c0e14', 0.048);
      audioEngine.setExteriorRain(false);
    } else if (mode === 'ending') {
      this.endingTime = 0;
      this.endingLastCue = -1;
      this.scene.background = new THREE.Color('#090b10');
      this.scene.fog = new THREE.FogExp2('#090b10', 0.036);
      audioEngine.setExteriorRain(false);
      audioEngine.playDoorOpenCreak();
    } else if (mode === 'victory') {
      this.scene.background = new THREE.Color('#1f2f45');
      this.scene.fog = new THREE.FogExp2('#2e3e54', 0.02);
      audioEngine.setExteriorRain(false);
      audioEngine.updateGhostProximity(99, false);
    } else {
      audioEngine.setExteriorRain(false);
    }
  }

  private setSceneVisibility(mode: SceneMode): void {
    this.titleGroup.visible = mode === 'title' || mode === 'overview';
    this.studioGroup.visible = mode === 'character';
    this.introGroup.visible = mode === 'intro';
    this.corridorGroup.visible = mode === 'corridor';
    this.roomGroup.visible = mode === 'room' || mode === 'gameover';
    this.endingGroup.visible = mode === 'ending';
    this.victoryGroup.visible = mode === 'victory';
  }

  public applySettings(
    graphics: GraphicsQuality,
    performanceMode: boolean,
    sensitivity: number,
  ): void {
    this.sensitivity = sensitivity;
    const cap =
      this.isSoftwareGl || graphics === 'low' || performanceMode
        ? 1
        : graphics === 'medium'
          ? 1.5
          : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    this.renderer.shadowMap.enabled =
      !this.isSoftwareGl && graphics === 'high' && !performanceMode;
  }

  public setTouchMove(x: number, y: number): void {
    this.touchMove.x = x;
    this.touchMove.y = y;
  }

  public setTouchLook(dx: number, dy: number): void {
    this.touchLook.x = dx;
    this.touchLook.y = dy;
  }

  public triggerGateUnlockAnimation(): void {
    if (!this.corridorGate || this.gateUnlockAnim >= 0) return;
    this.gateUnlockAnim = 0;
    this.corridorGate.keyInsertMesh.visible = true;
    this.corridorGate.keyInsertMesh.position.set(0, 2.0, 1.45);
    audioEngine.playKeyInsertAndUnlock();
  }

  public openCorridorDoor(roomId: number): void {
    const d = this.corridorDoors.find((x) => x.roomId === roomId);
    if (d) {
      d.openProgress = 0.05;
      audioEngine.playDoorOpenCreak();
    }
  }

  public updateCharacter(custom: CharacterCustomization): void {
    this.currentChar = custom;
    const replace = (
      parent: THREE.Group,
      oldRig: ExplorerRig | null,
      pos: THREE.Vector3,
      rotY: number,
    ): ExplorerRig => {
      if (oldRig) {
        oldRig.disposableTextures?.forEach((t) => t.dispose());
        parent.remove(oldRig.root);
      }
      const next = createRealisticExplorerRig(custom, this.shadowTex);
      next.root.position.copy(pos);
      next.root.rotation.y = rotY;
      parent.add(next.root);
      return next;
    };
    this.studioChar = replace(
      this.studioGroup,
      this.studioChar,
      new THREE.Vector3(0, 0, 0),
      0,
    );
    this.introChar = replace(
      this.introGroup,
      this.introChar,
      new THREE.Vector3(0, 0, 14.5),
      Math.PI,
    );
    this.endingChar = replace(
      this.endingGroup,
      this.endingChar,
      new THREE.Vector3(0, 0, 11.5),
      Math.PI,
    );
    this.victoryChar = replace(
      this.victoryGroup,
      this.victoryChar,
      new THREE.Vector3(0, 0, 4.5),
      Math.PI,
    );
    if (this.roomChar) {
      this.roomChar = replace(
        this.roomGroup,
        this.roomChar,
        this.playerPos,
        this.playerFacing,
      );
    }
    if (this.corridorChar) {
      this.corridorChar = replace(
        this.corridorGroup,
        this.corridorChar,
        this.playerPos,
        this.playerFacing,
      );
    }
  }

  public setRoomState(snapshot: ActiveRoomSnapshot): void {
    const prevRoomId = this.currentRoom?.roomId;
    const prevCandles = this.currentRoom?.candles;
    this.currentRoom = snapshot;

    const roomKey = `${snapshot.roomId}_${snapshot.theme}_${snapshot.accentHex}`;
    if (this.builtRoomKey !== roomKey || prevRoomId !== snapshot.roomId) {
      this.builtRoomKey = roomKey;
      this.rebuildRoom(snapshot);
      this.playerPos.set(0, 0, Math.min(5.2, this.roomHalfD - 2.0));
      this.playerVel.set(0, 0);
      this.playerFacing = Math.PI;
      this.yaw = 0;
      this.pitch = 0.16;
      this.doorOpenProgress = snapshot.escaped ? 1 : 0;
      this.walkedOutTriggered = false;
      this.lastGhostVisibleRoom = false;
    }

    this.roomCandles.forEach((unit, idx) => {
      const lit = idx < snapshot.candles || snapshot.escaped;
      unit.flame.visible = lit;
      unit.light.intensity = lit ? 1.9 : 0;
    });

    if (prevCandles !== undefined && snapshot.candles < prevCandles) {
      audioEngine.setTension(snapshot.candles);
      if (snapshot.candles === 6) {
        audioEngine.playGhostWhisper(0.38);
      } else if (snapshot.candles === 5) {
        audioEngine.playGhostWhisper(0.55);
      } else if (snapshot.candles === 4) {
        audioEngine.playGhostWhisper(0.75);
      } else if (snapshot.candles === 3) {
        audioEngine.playGhostAppear();
      } else if (snapshot.candles === 2) {
        audioEngine.playGhostApproaching();
        audioEngine.playGhostWhisper(0.95);
      } else if (snapshot.candles === 1) {
        audioEngine.playGhostApproaching();
        audioEngine.playHeartbeat(1.0);
      }
    }

    // Ghost visibly steps closer on EVERY single wrong answer!
    if (snapshot.escaped || snapshot.candles >= 7) {
      this.ghostTargetZ = -(this.roomHalfD + 4);
    } else if (snapshot.candles === 6) {
      this.ghostTargetZ = -(this.roomHalfD - 0.5);
    } else if (snapshot.candles === 5) {
      this.ghostTargetZ = -(this.roomHalfD - 2.0);
    } else if (snapshot.candles === 4) {
      this.ghostTargetZ = -4.2;
    } else if (snapshot.candles === 3) {
      this.ghostTargetZ = -2.5;
    } else if (snapshot.candles === 2) {
      this.ghostTargetZ = -0.9;
    } else if (snapshot.candles === 1) {
      this.ghostTargetZ = 0.75;
    } else {
      this.ghostTargetZ = Math.max(0.8, this.playerPos.z - 0.9);
    }
  }

  public setCorridorState(snapshot: CorridorSnapshot): void {
    const key = `${snapshot.chapterId}_${snapshot.rooms.map((r) => `${r.id}${r.unlocked ? 'u' : ''}${r.completed ? 'c' : ''}`).join(',')}_${snapshot.keyAvailableToCollect}_${snapshot.keyCollected}_${snapshot.gateUnlocked}`;
    const chapterChanged =
      !this.currentCorridor || this.currentCorridor.chapterId !== snapshot.chapterId;
    this.currentCorridor = snapshot;

    if (chapterChanged || snapshot.spawnAt === 'start' || snapshot.spawnAt === 'after_gate') {
      this.playerPos.set(0, 0, 2.2);
      this.playerVel.set(0, 0);
      this.playerFacing = Math.PI;
      this.yaw = 0;
      this.pitch = 0.14;
      this.walkedThroughGateTriggered = false;
      this.gateUnlockAnim = snapshot.gateUnlocked ? 2.4 : -1;
    }

    if (this.builtCorridorKey !== key) {
      this.builtCorridorKey = key;
      this.rebuildCorridor(snapshot);
    }

    if (snapshot.spawnAt === 'return_from_room' && snapshot.returnRoomId) {
      const targetDoor = this.corridorDoors.find(
        (d) => d.roomId === snapshot.returnRoomId,
      );
      if (targetDoor) {
        this.playerPos.set(targetDoor.side * 1.4, 0, targetDoor.z);
        this.playerVel.set(0, 0);
        this.playerFacing = targetDoor.side > 0 ? -Math.PI / 2 : Math.PI / 2;
        this.yaw = 0;
        this.pitch = 0.14;
        if (this.corridorChar) {
          this.corridorChar.root.position.copy(this.playerPos);
          this.corridorChar.root.rotation.y = this.playerFacing;
        }
      }
      this.walkedThroughGateTriggered = false;
    }

    const ch = getChapterById(snapshot.chapterId);
    this.scene.background = new THREE.Color(ch.fogHex);
    this.scene.fog = new THREE.FogExp2(ch.fogHex, 0.044);
  }

  // ===================== SCENE BUILDERS =====================

  private createRainField(
    count: number,
    width: number,
    height: number,
    depth: number,
  ): { points: THREE.Points; positions: Float32Array } {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * width;
      arr[i * 3 + 1] = Math.random() * height;
      arr[i * 3 + 2] = (Math.random() - 0.5) * depth;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const mat = new THREE.PointsMaterial({
      color: '#a8bed6',
      size: 0.14,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    return { points: new THREE.Points(geo, mat), positions: arr };
  }

  private buildMansionExteriorMesh(target: THREE.Group, storeWindows: boolean): void {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: this.stonePBR.map,
      bumpMap: this.stonePBR.bumpMap,
      bumpScale: 0.12,
      color: '#252a33',
      roughness: 0.92,
      metalness: 0.06,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: '#0e1015',
      roughness: 0.68,
      metalness: 0.28,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#323842',
      roughness: 0.62,
      metalness: 0.18,
    });

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshStandardMaterial({
        color: '#0c1014',
        roughness: 0.85,
        metalness: 0.08,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    target.add(ground);

    // Wet cobblestone approach path
    const path = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.08, 34),
      new THREE.MeshStandardMaterial({
        map: this.stonePBR.map,
        bumpMap: this.stonePBR.bumpMap,
        bumpScale: 0.08,
        color: '#2b3038',
        roughness: 0.42, // damp rain sheen
        metalness: 0.12,
      }),
    );
    path.position.set(0, 0.04, 10);
    path.receiveShadow = true;
    target.add(path);

    // Full Moon behind storm clouds
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(4.5, 24, 24),
      new THREE.MeshBasicMaterial({ color: '#d4dfed', fog: false }),
    );
    moon.position.set(16, 22, -40);
    target.add(moon);
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(9.2, 24, 24),
      new THREE.MeshBasicMaterial({
        color: '#6b8cb3',
        transparent: true,
        opacity: 0.11,
        depthWrite: false,
        fog: false,
      }),
    );
    halo.position.copy(moon.position);
    target.add(halo);

    // Main central gothic hall + side wings (reads as a massive multi-floor building)
    const center = new THREE.Mesh(new THREE.BoxGeometry(17, 10.5, 9), stoneMat);
    center.position.set(0, 5.25, -6);
    center.castShadow = true;
    center.receiveShadow = true;
    target.add(center);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(13.5, 5.6, 4), roofMat);
    roof.position.set(0, 13.2, -6);
    roof.rotation.y = Math.PI / 4;
    target.add(roof);

    [-12, 12].forEach((wx) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(8, 7.6, 7), stoneMat);
      wing.position.set(wx, 3.8, -5.5);
      wing.castShadow = true;
      target.add(wing);
      const wRoof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 3.8, 4), roofMat);
      wRoof.position.set(wx, 9.4, -5.5);
      wRoof.rotation.y = Math.PI / 4;
      target.add(wRoof);
    });

    // Twin gothic towers with iron spires
    [-9.5, 9.5].forEach((tx, idx) => {
      const h = idx === 0 ? 13.5 : 15.2;
      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(2.6, 2.9, h, 8),
        stoneMat,
      );
      tower.position.set(tx, h / 2, -5.0);
      tower.castShadow = true;
      target.add(tower);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(3.4, 5.6, 8), roofMat);
      spire.position.set(tx, h + 2.8, -5.0);
      target.add(spire);
      const finial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.08, 1.8, 6),
        trimMat,
      );
      finial.position.set(tx, h + 6.4, -5.0);
      target.add(finial);
    });

    // Stone entrance porch + pillars
    const porch = new THREE.Mesh(new THREE.BoxGeometry(6.2, 4.8, 3.2), trimMat);
    porch.position.set(0, 2.4, -0.2);
    target.add(porch);

    const porchGlow = new THREE.PointLight('#c98f3f', 3.4, 13, 1.6);
    porchGlow.position.set(0, 3.6, 2.0);
    target.add(porchGlow);

    // Tall mullioned windows
    const wins = [
      [-12, 4.8, -1.95],
      [12, 4.8, -1.95],
      [-5.5, 7.6, -1.45],
      [0, 7.6, -1.45],
      [5.5, 7.6, -1.45],
      [-5.5, 3.5, -1.45],
      [5.5, 3.5, -1.45],
      [-9.5, 10.2, -2.35],
      [9.5, 11.4, -2.35],
    ];
    wins.forEach(([x, y, z], i) => {
      const m = new THREE.MeshStandardMaterial({
        color: '#dba95c',
        emissive: '#c98830',
        emissiveIntensity: i % 3 === 0 ? 1.45 : 0.45,
        roughness: 0.28,
      });
      if (storeWindows) this.titleWindows.push(m);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.2, 0.14), m);
      pane.position.set(x, y, z);
      target.add(pane);
    });

    // Wrought-iron perimeter fence & gate pillars
    const ironMat = new THREE.MeshStandardMaterial({
      color: '#12151a',
      roughness: 0.42,
      metalness: 0.86,
    });
    for (let x = -16; x <= 16; x += 1.05) {
      if (Math.abs(x) < 2.6) continue;
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 2.8, 6),
        ironMat,
      );
      bar.position.set(x, 1.4, 9.5);
      target.add(bar);
    }
    [-2.7, 2.7].forEach((px) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.0, 3.8, 1.0), trimMat);
      p.position.set(px, 1.9, 9.5);
      target.add(p);
    });

    // Bare gnarled trees around courtyard
    const barkMat = new THREE.MeshStandardMaterial({
      color: '#141110',
      roughness: 0.96,
    });
    [
      [-15, 5, 1.25],
      [14.5, 4, 1.3],
      [-18, -9, 1.45],
      [18.5, -8, 1.4],
    ].forEach(([tx, tz, sc]) => {
      const tree = new THREE.Group();
      tree.position.set(tx, 0, tz);
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24 * sc, 0.52 * sc, 6.4 * sc, 7),
        barkMat,
      );
      trunk.position.y = 3.2 * sc;
      tree.add(trunk);
      for (let b = 0; b < 5; b++) {
        const a = (b / 5) * Math.PI * 2 + 0.3;
        const limb = new THREE.Mesh(
          new THREE.CylinderGeometry(0.07 * sc, 0.18 * sc, 3.8 * sc, 6),
          barkMat,
        );
        limb.position.set(
          Math.cos(a) * 1.0 * sc,
          5.8 * sc,
          Math.sin(a) * 1.0 * sc,
        );
        limb.rotation.z = Math.cos(a) * 0.72;
        limb.rotation.x = Math.sin(a) * 0.68;
        tree.add(limb);
      }
      target.add(tree);
    });
  }

  private buildTitleExterior(): void {
    this.titleGroup.add(new THREE.HemisphereLight('#4f6a8a', '#0f0c10', 0.85));
    const moonKey = new THREE.DirectionalLight('#a8c4e6', 1.45);
    moonKey.position.set(16, 28, -20);
    moonKey.castShadow = !this.isSoftwareGl;
    moonKey.shadow.mapSize.set(1024, 1024);
    this.titleGroup.add(moonKey);

    this.titleLightning = new THREE.DirectionalLight('#dce9ff', 0);
    this.titleLightning.position.set(-14, 30, 10);
    this.titleGroup.add(this.titleLightning);

    this.buildMansionExteriorMesh(this.titleGroup, true);

    const doubleDoor = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 3.5, 0.25),
      new THREE.MeshStandardMaterial({
        map: this.doorPBR.map,
        bumpMap: this.doorPBR.bumpMap,
        bumpScale: 0.08,
        roughness: 0.75,
      }),
    );
    doubleDoor.position.set(0, 1.75, 1.42);
    this.titleGroup.add(doubleDoor);

    // Steady rain field
    const rain = this.createRainField(480, 42, 22, 34);
    this.titleRain = rain.points;
    this.titleRainPos = rain.positions;
    this.titleRain.position.set(0, 0, 4);
    this.titleGroup.add(this.titleRain);
  }

  private buildCharacterStudio(): void {
    this.studioGroup.add(new THREE.HemisphereLight('#7894b0', '#181210', 1.05));
    const key = new THREE.DirectionalLight('#ebd0ab', 2.1);
    key.position.set(3, 5, 4);
    this.studioGroup.add(key);
    const rim = new THREE.DirectionalLight('#6c90b8', 1.5);
    rim.position.set(-3, 3, -3);
    this.studioGroup.add(rim);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 2.0, 0.28, 32),
      new THREE.MeshStandardMaterial({
        map: this.stonePBR.map,
        bumpMap: this.stonePBR.bumpMap,
        bumpScale: 0.05,
        color: '#22262e',
        roughness: 0.72,
        metalness: 0.2,
      }),
    );
    base.position.y = -0.14;
    this.studioGroup.add(base);

    this.studioChar = createRealisticExplorerRig(this.currentChar, this.shadowTex);
    this.studioGroup.add(this.studioChar.root);
  }

  private buildIntroScene(): void {
    this.introGroup.add(new THREE.HemisphereLight('#47607d', '#0e0c10', 0.78));
    const moonKey = new THREE.DirectionalLight('#9ab8db', 1.35);
    moonKey.position.set(16, 26, -18);
    this.introGroup.add(moonKey);

    this.introLightning = new THREE.DirectionalLight('#e3eeff', 0);
    this.introLightning.position.set(-12, 30, 8);
    this.introGroup.add(this.introLightning);

    this.buildMansionExteriorMesh(this.introGroup, false);

    // Abandoned dirt road & dark forest treeline framing the opening walk
    const forestBark = new THREE.MeshStandardMaterial({
      color: '#110e0d',
      roughness: 0.96,
    });
    const forestRoad = new THREE.Mesh(
      new THREE.PlaneGeometry(6.2, 22),
      new THREE.MeshStandardMaterial({
        color: '#1a1816',
        roughness: 0.92,
      }),
    );
    forestRoad.rotation.x = -Math.PI / 2;
    forestRoad.position.set(0, 0.03, 21);
    this.introGroup.add(forestRoad);

    // Dense flanking bare forest trees lining the abandoned road
    for (let i = 0; i < 16; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = 11 + Math.floor(i / 2) * 2.5 + (i % 3) * 0.4;
      const x = side * (4.8 + (i % 4) * 1.45);
      const sc = 0.95 + (i % 3) * 0.25;
      const tree = new THREE.Group();
      tree.position.set(x, 0, z);
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18 * sc, 0.38 * sc, 6.2 * sc, 6),
        forestBark,
      );
      trunk.position.y = 3.1 * sc;
      tree.add(trunk);
      for (let b = 0; b < 3; b++) {
        const limb = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05 * sc, 0.14 * sc, 2.8 * sc, 5),
          forestBark,
        );
        const ang = (b / 3) * Math.PI * 2 + i;
        limb.position.set(Math.cos(ang) * 0.65, 5.1 * sc, Math.sin(ang) * 0.65);
        limb.rotation.z = Math.cos(ang) * 0.7;
        limb.rotation.x = Math.sin(ang) * 0.55;
        tree.add(limb);
      }
      this.introGroup.add(tree);
    }

    // Flickering roadside iron lantern post guiding the eye to the mansion
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.09, 3.2, 6),
      new THREE.MeshStandardMaterial({ color: '#181b21', metalness: 0.8, roughness: 0.45 }),
    );
    post.position.set(-3.1, 1.6, 17.5);
    const roadLamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.36, 0.28),
      new THREE.MeshBasicMaterial({ color: '#d9a452' }),
    );
    roadLamp.position.set(-3.1, 3.2, 17.5);
    const roadLight = new THREE.PointLight('#d9a452', 2.4, 10, 1.6);
    roadLight.position.set(-3.1, 3.1, 17.5);
    this.introGroup.add(post, roadLamp, roadLight);

    // Animated double entrance doors at z = 1.4
    const doorMat = new THREE.MeshStandardMaterial({
      map: this.doorPBR.map,
      bumpMap: this.doorPBR.bumpMap,
      bumpScale: 0.09,
      roughness: 0.72,
    });
    this.introDoorL = new THREE.Group();
    this.introDoorL.position.set(-1.42, 0, 1.42);
    const leafL = new THREE.Mesh(new THREE.BoxGeometry(1.42, 3.6, 0.2), doorMat);
    leafL.position.set(0.71, 1.8, 0);
    this.introDoorL.add(leafL);

    this.introDoorR = new THREE.Group();
    this.introDoorR.position.set(1.42, 0, 1.42);
    const leafR = new THREE.Mesh(new THREE.BoxGeometry(1.42, 3.6, 0.2), doorMat);
    leafR.position.set(-0.71, 1.8, 0);
    this.introDoorR.add(leafR);
    this.introGroup.add(this.introDoorL, this.introDoorR);

    // Haunted foyer corridor interior behind the entrance doors (z: 1.4 -> -18)
    this.introInteriorGroup = new THREE.Group();
    const fWall = createDamagedWallPBR('#1c1c21', '#7d98b3', this.maxAniso, 3, 1);
    this.dynamicTextures.push(fWall.map, fWall.bumpMap);
    const iWallMat = new THREE.MeshStandardMaterial({
      map: fWall.map,
      bumpMap: fWall.bumpMap,
      bumpScale: 0.08,
      roughness: 0.9,
    });
    const iFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(6.4, 21),
      new THREE.MeshStandardMaterial({
        map: this.woodPBR.map,
        bumpMap: this.woodPBR.bumpMap,
        bumpScale: 0.07,
        roughness: 0.78,
      }),
    );
    iFloor.rotation.x = -Math.PI / 2;
    iFloor.position.set(0, 0.02, -9.2);
    const lW = new THREE.Mesh(new THREE.PlaneGeometry(21, 5.6), iWallMat);
    lW.position.set(-3.2, 2.8, -9.2);
    lW.rotation.y = Math.PI / 2;
    const rW = new THREE.Mesh(new THREE.PlaneGeometry(21, 5.6), iWallMat);
    rW.position.set(3.2, 2.8, -9.2);
    rW.rotation.y = -Math.PI / 2;
    const ceil = new THREE.Mesh(
      new THREE.PlaneGeometry(6.4, 21),
      new THREE.MeshStandardMaterial({ color: '#0d0f14', roughness: 0.95 }),
    );
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, 5.6, -9.2);
    const endW = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 5.6), iWallMat);
    endW.position.set(0, 2.8, -19.2);
    const faintLamp = new THREE.PointLight('#6d8fb5', 1.8, 12, 1.8);
    faintLamp.position.set(0, 4.2, -13.5);
    this.introInteriorGroup.add(iFloor, lW, rW, ceil, endW, faintLamp);
    this.introGroup.add(this.introInteriorGroup);

    const rain = this.createRainField(520, 40, 22, 42);
    this.introRain = rain.points;
    this.introRainPos = rain.positions;
    this.introRain.position.set(0, 0, 12);
    this.introGroup.add(this.introRain);

    this.introChar = createRealisticExplorerRig(this.currentChar, this.shadowTex);
    this.introChar.root.position.set(0, 0, 21.5);
    this.introChar.root.rotation.y = Math.PI;
    this.introGroup.add(this.introChar.root);

    this.introGhost = createRealisticGhostRig(this.shadowTex);
    this.introGhost.root.position.set(0, 0, -14.5);
    this.introGroup.add(this.introGhost.root);
  }

  private buildEndingScene(): void {
    this.endingGroup.add(new THREE.HemisphereLight('#7894b0', '#201812', 0.9));
    const dawnDir = new THREE.DirectionalLight('#ffd79a', 3.2);
    dawnDir.position.set(0, 8, -28);
    this.endingGroup.add(dawnDir);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 40),
      new THREE.MeshStandardMaterial({
        map: this.woodPBR.map,
        bumpMap: this.woodPBR.bumpMap,
        bumpScale: 0.06,
        roughness: 0.78,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 0);
    this.endingGroup.add(floor);

    const wallTex = createDamagedWallPBR('#1b181d', '#b09158', this.maxAniso, 3, 1);
    this.dynamicTextures.push(wallTex.map, wallTex.bumpMap);
    const wMat = new THREE.MeshStandardMaterial({
      map: wallTex.map,
      bumpMap: wallTex.bumpMap,
      bumpScale: 0.08,
      roughness: 0.9,
    });
    const lW = new THREE.Mesh(new THREE.PlaneGeometry(24, 6), wMat);
    lW.position.set(-4.2, 3, 4);
    lW.rotation.y = Math.PI / 2;
    const rW = new THREE.Mesh(new THREE.PlaneGeometry(24, 6), wMat);
    rW.position.set(4.2, 3, 4);
    rW.rotation.y = -Math.PI / 2;
    const ceil = new THREE.Mesh(
      new THREE.PlaneGeometry(8.4, 24),
      new THREE.MeshStandardMaterial({ color: '#111014', roughness: 0.95 }),
    );
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, 6, 4);
    this.endingGroup.add(lW, rW, ceil);

    // Flickering corridor lights
    this.endingLights = [];
    for (const lz of [8, 2, -4]) {
      const pt = new THREE.PointLight('#e3a656', 2.4, 10, 1.8);
      pt.position.set(0, 4.4, lz);
      this.endingGroup.add(pt);
      this.endingLights.push(pt);
    }

    // Blinding warm dawn sky outside the exit
    const sunDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 12),
      new THREE.MeshBasicMaterial({ color: '#ffe8b8', fog: false }),
    );
    sunDisc.position.set(0, 3.6, -12);
    this.endingGroup.add(sunDisc);

    // Towering main exit doors swinging outward
    const doorMat = new THREE.MeshStandardMaterial({
      map: this.doorPBR.map,
      color: '#422c1b',
      roughness: 0.65,
    });
    this.endingGateL = new THREE.Group();
    this.endingGateL.position.set(-2.2, 0, -7.8);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.8, 0.25), doorMat);
    gl.position.set(1.1, 2.4, 0);
    this.endingGateL.add(gl);

    this.endingGateR = new THREE.Group();
    this.endingGateR.position.set(2.2, 0, -7.8);
    const gr = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.8, 0.25), doorMat);
    gr.position.set(-1.1, 2.4, 0);
    this.endingGateR.add(gr);
    this.endingGroup.add(this.endingGateL, this.endingGateR);

    this.endingChar = createRealisticExplorerRig(this.currentChar, this.shadowTex);
    this.endingChar.root.position.set(0, 0, 11.5);
    this.endingChar.root.rotation.y = Math.PI;
    this.endingGroup.add(this.endingChar.root);

    this.endingGhost = createRealisticGhostRig(this.shadowTex);
    this.endingGhost.root.position.set(0, 0, 14.5);
    this.endingGroup.add(this.endingGhost.root);
  }

  private buildVictoryScene(): void {
    this.victoryGroup.add(new THREE.HemisphereLight('#c4dcf5', '#362d20', 1.65));
    const dawn = new THREE.DirectionalLight('#ffd79a', 3.0);
    dawn.position.set(8, 12, -16);
    this.victoryGroup.add(dawn);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 140),
      new THREE.MeshStandardMaterial({ color: '#1b2820', roughness: 0.92 }),
    );
    ground.rotation.x = -Math.PI / 2;
    this.victoryGroup.add(ground);

    const path = new THREE.Mesh(
      new THREE.BoxGeometry(5.5, 0.06, 32),
      new THREE.MeshStandardMaterial({
        map: this.stonePBR.map,
        bumpMap: this.stonePBR.bumpMap,
        bumpScale: 0.06,
        roughness: 0.8,
      }),
    );
    path.position.set(0, 0.03, 0);
    this.victoryGroup.add(path);

    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(5.8, 24, 24),
      new THREE.MeshBasicMaterial({ color: '#ffebb8', fog: false }),
    );
    sun.position.set(0, 9, -34);
    this.victoryGroup.add(sun);

    this.victoryChar = createRealisticExplorerRig(this.currentChar, this.shadowTex);
    this.victoryChar.root.position.set(0, 0, 4.5);
    this.victoryChar.root.rotation.y = Math.PI;
    this.victoryGroup.add(this.victoryChar.root);
  }

  private clearGroup(group: THREE.Group, texList: THREE.Texture[]): void {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mt) => mt.dispose());
        } else if (m.material) {
          m.material.dispose();
        }
      }
    });
    texList.forEach((t) => t.dispose());
    texList.length = 0;
    group.clear();
  }

  private rebuildCorridor(snapshot: CorridorSnapshot): void {
    this.clearGroup(this.corridorGroup, this.corridorTextures);
    this.corridorDoors = [];
    this.corridorSconces = [];
    this.corridorKeyPedestal = null;
    this.corridorKeyMesh = null;
    this.corridorGate = null;

    const ch = getChapterById(snapshot.chapterId);
    const pairs = Math.ceil(snapshot.rooms.length / 2);
    const spacing = 4.6;
    const len = pairs * spacing + 14;
    this.corridorLength = len;
    this.corridorGateZ = -len + 4.5;
    this.corridorKeyZ = this.corridorGateZ + 5.8;

    const wallPBR = createDamagedWallPBR(
      ch.wallHex,
      ch.accentHex,
      this.maxAniso,
      Math.max(4, Math.ceil(len / 5)),
      1,
    );
    const rugTex = createRugTexture(ch.accentHex);
    this.corridorTextures.push(wallPBR.map, wallPBR.bumpMap, rugTex);

    this.corridorGroup.add(new THREE.HemisphereLight('#5c738f', '#151210', 0.72));

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, len + 2),
      new THREE.MeshStandardMaterial({
        map: this.woodPBR.map,
        bumpMap: this.woodPBR.bumpMap,
        bumpScale: 0.08,
        roughness: 0.8,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -len / 2 + 4);
    floor.receiveShadow = true;
    this.corridorGroup.add(floor);

    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, len - 4),
      new THREE.MeshStandardMaterial({
        map: rugTex,
        roughness: 0.95,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.02, -len / 2 + 4);
    this.corridorGroup.add(rug);

    const wallMat = new THREE.MeshStandardMaterial({
      map: wallPBR.map,
      bumpMap: wallPBR.bumpMap,
      bumpScale: 0.1,
      roughness: 0.9,
    });
    const lWall = new THREE.Mesh(new THREE.PlaneGeometry(len + 2, 5.4), wallMat);
    lWall.position.set(-3.6, 2.7, -len / 2 + 4);
    lWall.rotation.y = Math.PI / 2;
    const rWall = new THREE.Mesh(new THREE.PlaneGeometry(len + 2, 5.4), wallMat);
    rWall.position.set(3.6, 2.7, -len / 2 + 4);
    rWall.rotation.y = -Math.PI / 2;
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 5.4), wallMat);
    backWall.position.set(0, 2.7, 4.8);
    backWall.rotation.y = Math.PI;
    const endWall = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 5.4), wallMat);
    endWall.position.set(0, 2.7, -len + 3.2);
    const ceil = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, len + 2),
      new THREE.MeshStandardMaterial({ color: '#0d0f13', roughness: 0.96 }),
    );
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, 5.4, -len / 2 + 4);
    this.corridorGroup.add(lWall, rWall, backWall, endWall, ceil);

    const beamMat = new THREE.MeshStandardMaterial({
      color: '#191310',
      roughness: 0.88,
    });
    const frameMat = new THREE.MeshStandardMaterial({
      color: '#221c18',
      roughness: 0.72,
      metalness: 0.25,
    });
    const doorMat = new THREE.MeshStandardMaterial({
      map: this.doorPBR.map,
      bumpMap: this.doorPBR.bumpMap,
      bumpScale: 0.08,
      roughness: 0.75,
    });

    // Overhead gothic rib arches & flickering oil sconces
    for (let z = 2; z > -len + 5; z -= 6.5) {
      const arch = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.34, 0.42), beamMat);
      arch.position.set(0, 5.2, z);
      this.corridorGroup.add(arch);

      [-3.5, 3.5].forEach((sx) => {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5.4, 0.36), beamMat);
        pil.position.set(sx, 2.7, z);
        this.corridorGroup.add(pil);
      });

      const sconceLight = new THREE.PointLight('#d99343', 1.45, 9.5, 1.8);
      sconceLight.position.set(0, 4.1, z);
      this.corridorGroup.add(sconceLight);
      this.corridorSconces.push(sconceLight);
    }

    // Physical Room Doors lining both sides of the corridor
    snapshot.rooms.forEach((rm, idx) => {
      const side: -1 | 1 = idx % 2 === 0 ? -1 : 1;
      const pairIdx = Math.floor(idx / 2);
      const z = -2.2 - pairIdx * spacing;
      const x = side * 3.52;

      const jamb = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 3.1, 1.95),
        frameMat,
      );
      jamb.position.set(x, 1.55, z);
      this.corridorGroup.add(jamb);

      // Door nameplate
      const pTex = createDoorPlateTexture(
        `Room ${rm.id}`,
        rm.topic,
        rm.completed ? '#6fcf97' : rm.unlocked ? ch.accentHex : '#5a606c',
        rm.unlocked,
      );
      this.corridorTextures.push(pTex);
      const plate = new THREE.Mesh(
        new THREE.PlaneGeometry(1.15, 0.44),
        new THREE.MeshBasicMaterial({ map: pTex }),
      );
      plate.position.set(side * 3.36, 3.35, z);
      plate.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      this.corridorGroup.add(plate);

      // Hinged door leaf
      const pivot = new THREE.Group();
      pivot.position.set(side * 3.4, 0, z - 0.78);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.9, 1.56), doorMat);
      leaf.position.set(0, 1.45, 0.78);
      const knob = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 10, 8),
        new THREE.MeshStandardMaterial({
          color: rm.unlocked ? '#c99b4f' : '#4a4d54',
          metalness: 0.85,
          roughness: 0.3,
        }),
      );
      knob.position.set(-side * 0.12, 1.38, 1.32);
      pivot.add(leaf, knob);
      this.corridorGroup.add(pivot);

      this.corridorDoors.push({
        roomId: rm.id,
        topic: rm.topic,
        unlocked: rm.unlocked,
        completed: rm.completed,
        x,
        z,
        side,
        pivot,
        openProgress: 0,
      });
    });

    // Floating chapter key pedestal if chapter test passed & key waiting
    if (snapshot.keyAvailableToCollect && !snapshot.keyCollected) {
      const ped = new THREE.Group();
      ped.position.set(0, 0, this.corridorKeyZ);
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.85, 1.15, 8),
        new THREE.MeshStandardMaterial({
          map: this.stonePBR.map,
          bumpMap: this.stonePBR.bumpMap,
          bumpScale: 0.06,
          roughness: 0.75,
        }),
      );
      base.position.y = 0.575;
      const keyMesh = createOrnateKeyMesh(ch.gateColorHex);
      keyMesh.position.y = 1.75;
      keyMesh.scale.setScalar(1.25);
      const keyGlow = new THREE.PointLight('#f0c869', 3.4, 8, 1.5);
      keyGlow.position.y = 2.0;
      ped.add(base, keyMesh, keyGlow);
      this.corridorGroup.add(ped);
      this.corridorKeyPedestal = ped;
      this.corridorKeyMesh = keyMesh;
    }

    // Massive locked Chapter Gate at the far end of the corridor
    this.corridorGate = createChapterGateRig(ch);
    this.corridorGate.group.position.set(0, 0, this.corridorGateZ);
    this.corridorGroup.add(this.corridorGate.group);
    if (snapshot.gateUnlocked) {
      this.corridorGate.leftPivot.rotation.y = 1.48;
      this.corridorGate.rightPivot.rotation.y = -1.48;
      this.corridorGate.lockGlowMat.color.set('#e6c163');
      this.corridorGate.lockGlowMat.emissive.set('#e6c163');
    }

    // Corridor dust motes
    const mCount = 120;
    const mArr = new Float32Array(mCount * 3);
    for (let i = 0; i < mCount; i++) {
      mArr[i * 3] = (Math.random() - 0.5) * 6;
      mArr[i * 3 + 1] = 0.5 + Math.random() * 4.4;
      mArr[i * 3 + 2] = 3 - Math.random() * (len - 2);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(mArr, 3));
    this.corridorDust = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({
        color: '#c9c2b2',
        size: 0.065,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      }),
    );
    this.corridorDustPos = mArr;
    this.corridorGroup.add(this.corridorDust);

    // Roaming Corridor Ghost
    this.corridorGhost = createRealisticGhostRig(this.shadowTex);
    this.corridorGhost.root.position.set(0, 0, -18);
    this.corridorGroup.add(this.corridorGhost.root);

    // Player Explorer
    this.corridorChar = createRealisticExplorerRig(this.currentChar, this.shadowTex);
    this.corridorChar.root.position.copy(this.playerPos);
    this.corridorChar.root.rotation.y = this.playerFacing;
    this.corridorGroup.add(this.corridorChar.root);
  }

  private rebuildRoom(snapshot: ActiveRoomSnapshot): void {
    this.clearGroup(this.roomGroup, this.dynamicTextures);
    this.roomCandles = [];
    this.roomSpinners = [];

    const cfg = getRoomVisualConfig(snapshot.roomId, snapshot.chapterId);
    const w = cfg.width;
    const d = cfg.depth;
    const h = cfg.height;
    const hw = w / 2;
    const hd = d / 2;
    this.roomHalfW = hw;
    this.roomHalfD = hd;
    this.roomLecternZ = Math.min(1.2, hd * 0.2);

    const wallPBR = createDamagedWallPBR(
      cfg.wallColor,
      cfg.accentColor,
      this.maxAniso,
      Math.max(2, Math.round(w / 6)),
      1,
    );
    const rugTex = createRugTexture(cfg.rugColor);
    const paintTex = createPaintingTexture(snapshot.roomId, cfg.accentColor);
    this.dynamicTextures.push(wallPBR.map, wallPBR.bumpMap, rugTex, paintTex);

    this.scene.background = new THREE.Color(cfg.fogColor);
    this.scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);

    this.roomAmbient = new THREE.HemisphereLight(cfg.ambientSky, '#18110e', 0.85);
    this.roomGroup.add(this.roomAmbient);

    this.roomKeyLight = new THREE.DirectionalLight(cfg.lightColor, 1.25);
    this.roomKeyLight.position.set(cfg.windowSide * (hw - 1), h + 0.8, 2);
    this.roomKeyLight.castShadow = !this.isSoftwareGl;
    this.roomKeyLight.shadow.mapSize.set(1024, 1024);
    this.roomGroup.add(this.roomKeyLight);

    const floorPBR = cfg.floorType === 'stone' ? this.stonePBR : this.woodPBR;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({
        map: floorPBR.map,
        bumpMap: floorPBR.bumpMap,
        bumpScale: cfg.floorType === 'stone' ? 0.12 : 0.09,
        roughnessMap: floorPBR.roughnessMap,
        color: cfg.floorTint,
        roughness: cfg.floorType === 'stone' ? 0.86 : 0.9,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.roomGroup.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({
      map: wallPBR.map,
      bumpMap: wallPBR.bumpMap,
      bumpScale: 0.11,
      roughness: 0.92,
    });
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
    backWall.position.set(0, h / 2, -hd);
    const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
    frontWall.position.set(0, h / 2, hd);
    frontWall.rotation.y = Math.PI;
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(d, h), wallMat);
    leftWall.position.set(-hw, h / 2, 0);
    leftWall.rotation.y = Math.PI / 2;
    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(d, h), wallMat);
    rightWall.position.set(hw, h / 2, 0);
    rightWall.rotation.y = -Math.PI / 2;
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ color: cfg.ceilingColor, roughness: 0.96 }),
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = h;
    this.roomGroup.add(backWall, frontWall, leftWall, rightWall, ceiling);

    // Corner pilasters
    const beamMat = new THREE.MeshStandardMaterial({
      color: cfg.floorType === 'stone' ? '#252930' : '#1b120e',
      roughness: 0.88,
    });
    [
      [-hw + 0.3, -hd + 0.3],
      [hw - 0.3, -hd + 0.3],
      [-hw + 0.3, hd - 0.3],
      [hw - 0.3, hd - 0.3],
    ].forEach(([px, pz]) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.62, h, 0.62), beamMat);
      col.position.set(px, h / 2, pz);
      this.roomGroup.add(col);
    });

    // Runner rug (varies per room)
    if (cfg.hasRug) {
      const rug = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.min(3.4, w * 0.28), d * 0.74),
        new THREE.MeshStandardMaterial({
          map: rugTex,
          roughness: 0.95,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      );
      rug.rotation.x = -Math.PI / 2;
      rug.position.set(0, 0.02, -0.35);
      this.roomGroup.add(rug);
    }

    // Cracked rain-streaked gothic window + volumetric moonlight beam (switches sides per room)
    if (cfg.hasWindow) {
      const ws = cfg.windowSide;
      const winMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, Math.min(3.8, h * 0.58)),
        new THREE.MeshBasicMaterial({ map: this.brokenWinTex }),
      );
      winMesh.position.set(ws * (hw - 0.08), Math.min(3.4, h * 0.52), -0.5);
      winMesh.rotation.y = ws < 0 ? Math.PI / 2 : -Math.PI / 2;
      this.roomGroup.add(winMesh);

      const moonShaft = new THREE.Mesh(
        new THREE.ConeGeometry(2.3, 6.8, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: cfg.lightColor,
          transparent: true,
          opacity: 0.06,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      moonShaft.position.set(ws * (hw - 3.0), 2.1, -0.5);
      moonShaft.rotation.z = ws < 0 ? -1.08 : 1.08;
      this.roomGroup.add(moonShaft);
    }

    // Aged framed painting on opposite wall from window
    const pSide = cfg.hasWindow ? -cfg.windowSide : snapshot.roomId % 2 === 0 ? 1 : -1;
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 2.2, 2.9),
      new THREE.MeshStandardMaterial({
        color: '#735730',
        roughness: 0.38,
        metalness: 0.72,
      }),
    );
    frame.position.set(pSide * (hw - 0.08), Math.min(3.2, h * 0.54), -1.2);
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(2.55, 1.85),
      new THREE.MeshStandardMaterial({ map: paintTex, roughness: 0.78 }),
    );
    art.position.set(pSide * (hw - 0.18), Math.min(3.2, h * 0.54), -1.2);
    art.rotation.y = pSide > 0 ? -Math.PI / 2 : Math.PI / 2;
    this.roomGroup.add(frame, art);

    // 10-archetype detailed furniture & architectural variation!
    this.roomSpinners = populateArchetypeRoomProps(
      this.roomGroup,
      cfg,
      cfg.accentColor,
      this.dynamicTextures,
    );

    // Heavy Exit Door leading back to the Haunted Corridor
    const doorZ = -hd + 0.25;
    const doorFrameMat = new THREE.MeshStandardMaterial({
      color: '#22262e',
      roughness: 0.62,
      metalness: 0.4,
    });
    [-1.4, 1.4].forEach((dx) => {
      const jamb = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 3.9, 0.48),
        doorFrameMat,
      );
      jamb.position.set(dx, 1.95, doorZ);
      this.roomGroup.add(jamb);
    });
    const lintel = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.48, 0.48),
      doorFrameMat,
    );
    lintel.position.set(0, 3.95, doorZ);
    this.roomGroup.add(lintel);

    this.roomDoorGlowMat = new THREE.MeshStandardMaterial({
      color: '#8f2226',
      emissive: '#8f2226',
      emissiveIntensity: 0.9,
      roughness: 0.3,
    });
    const seal = new THREE.Mesh(
      new THREE.TorusGeometry(0.4, 0.06, 10, 24),
      this.roomDoorGlowMat,
    );
    seal.position.set(0, 4.46, doorZ + 0.05);
    this.roomGroup.add(seal);

    // Warm corridor light beckoning behind unlocked door
    const escapeGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 3.8),
      new THREE.MeshBasicMaterial({ color: '#c9a66b' }),
    );
    escapeGlow.position.set(0, 1.9, doorZ - 0.16);
    this.roomGroup.add(escapeGlow);

    this.roomDoorPivot = new THREE.Group();
    this.roomDoorPivot.position.set(-1.22, 0, doorZ + 0.05);
    const doorLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(2.44, 3.7, 0.18),
      new THREE.MeshStandardMaterial({
        map: this.doorPBR.map,
        bumpMap: this.doorPBR.bumpMap,
        bumpScale: 0.08,
        roughness: 0.72,
      }),
    );
    doorLeaf.position.set(1.22, 1.85, 0);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 10, 8),
      new THREE.MeshStandardMaterial({
        color: '#8f6b36',
        metalness: 0.86,
        roughness: 0.3,
      }),
    );
    knob.position.set(2.12, 1.75, 0.14);
    this.roomDoorPivot.add(doorLeaf, knob);
    this.roomGroup.add(this.roomDoorPivot);

    // Interactive Study Lectern with ancient C++ Codex
    const lectern = new THREE.Group();
    lectern.position.set(0, 0, this.roomLecternZ);
    const pBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.72, 0.22, 8),
      beamMat,
    );
    pBase.position.y = 0.11;
    const pShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.28, 1.05, 8),
      beamMat,
    );
    pShaft.position.y = 0.65;
    const deskTop = new THREE.Mesh(
      new THREE.BoxGeometry(1.08, 0.1, 0.78),
      beamMat,
    );
    deskTop.position.set(0, 1.22, 0);
    deskTop.rotation.x = 0.32;
    const book = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.08, 0.54),
      new THREE.MeshStandardMaterial({
        color: '#d8cbb2',
        emissive: cfg.accentColor,
        emissiveIntensity: 0.35,
        roughness: 0.68,
      }),
    );
    book.position.set(0, 1.3, 0.02);
    book.rotation.x = 0.32;
    const lectLight = new THREE.PointLight(cfg.accentColor, 2.1, 6.5, 1.6);
    lectLight.position.set(0, 1.9, 0.2);
    lectern.add(pBase, pShaft, deskTop, book, lectLight);
    this.roomGroup.add(lectern);

    // 7 Ceremonial Brass Wax Candles sized cleanly inside the room
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#a37b3d',
      roughness: 0.28,
      metalness: 0.88,
    });
    const waxMat = new THREE.MeshStandardMaterial({
      color: '#cfc4ae',
      roughness: 0.82,
    });
    const cRadius = Math.min(2.85, hw - 2.3);
    for (let i = 0; i < 7; i++) {
      const t = (i / 6) * Math.PI - Math.PI / 2;
      const stand = new THREE.Group();
      stand.position.set(
        Math.sin(t) * cRadius,
        0,
        -1.5 + (1 - Math.cos(t)) * 1.35,
      );
      const sBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.25, 0.1, 10),
        brassMat,
      );
      sBase.position.y = 0.05;
      const sPole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.044, 0.96, 8),
        brassMat,
      );
      sPole.position.y = 0.55;
      const waxH = 0.32 + (i % 3) * 0.05;
      const wax = new THREE.Mesh(
        new THREE.CylinderGeometry(0.062, 0.072, waxH, 10),
        waxMat,
      );
      wax.position.y = 1.02 + waxH / 2;
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.052, 0.21, 8),
        new THREE.MeshBasicMaterial({ color: '#ffca63' }),
      );
      flame.position.y = 1.02 + waxH + 0.12;
      const cLight = new THREE.PointLight('#ffaa44', 1.85, 7.2, 1.8);
      cLight.position.y = flame.position.y + 0.08;
      stand.add(sBase, sPole, wax, flame, cLight);
      this.roomGroup.add(stand);
      this.roomCandles.push({ flame, light: cLight, phase: i * 1.4 });
    }

    // Floating dust motes
    const moteCount = 110;
    const mArr = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      mArr[i * 3] = (Math.random() - 0.5) * (w - 2);
      mArr[i * 3 + 1] = 0.4 + Math.random() * (h - 1.2);
      mArr[i * 3 + 2] = (Math.random() - 0.5) * (d - 2);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(mArr, 3));
    this.roomDust = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({
        color: '#cec5b4',
        size: 0.06,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
    this.roomDustPos = mArr;
    this.roomGroup.add(this.roomDust);

    // Realistic 3D Ghost Entity
    this.roomGhost = createRealisticGhostRig(this.shadowTex);
    this.roomGhost.root.position.set(0, 0, -(hd + 4));
    this.roomGroup.add(this.roomGhost.root);

    // Player Explorer Rig
    this.roomChar = createRealisticExplorerRig(this.currentChar, this.shadowTex);
    this.roomChar.root.position.copy(this.playerPos);
    this.roomChar.root.rotation.y = this.playerFacing;
    this.roomGroup.add(this.roomChar.root);
  }

  // ===================== HELPERS =====================

  private setGhostOpacity(ghost: GhostRig, opacity: number): void {
    ghost.fadeMaterials.forEach((m) => {
      m.opacity = opacity;
    });
    (ghost.mistPoints.material as THREE.PointsMaterial).opacity = opacity * 0.55;
    ghost.auraLight.intensity = opacity * 2.2;
    ghost.root.visible = opacity > 0.025;
  }

  private animateGhostRig(ghost: GhostRig, intensity: number): void {
    const t = this.elapsed;
    // Unnatural erratic twitching head tilt
    ghost.headPivot.rotation.z =
      Math.sin(t * 2.1) * 0.14 +
      (Math.sin(t * 17) > 0.96 ? 0.22 * intensity : 0);
    ghost.headPivot.rotation.x = 0.12 + Math.sin(t * 1.4) * 0.08;
    // Reaching skeletal arms sway creepily
    ghost.leftArm.rotation.x = -0.58 + Math.sin(t * 1.8) * 0.16;
    ghost.rightArm.rotation.x = -0.68 + Math.cos(t * 1.6) * 0.16;
    // Shredded cloak tendrils drift in cold wind
    ghost.shroudStrips.forEach((strip, idx) => {
      strip.rotation.x = Math.sin(t * 2.4 + idx * 1.1) * 0.14;
    });
    ghost.mistPoints.rotation.y = t * 0.45;
  }

  private animateExplorer(rig: ExplorerRig, moving: boolean, dt: number): void {
    if (moving) {
      this.walkPhase += dt * 9.5;
      audioEngine.playFootstep();
    }
    const stride = moving ? Math.sin(this.walkPhase) * 0.58 : 0;
    const bob = moving ? Math.abs(Math.sin(this.walkPhase)) * 0.06 : Math.sin(this.elapsed * 1.8) * 0.015;
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, stride, 14, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -stride, 14, dt);
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -stride * 0.65, 14, dt);
    rig.torsoPivot.position.y = 0.8 + bob;
    rig.torsoPivot.rotation.x = THREE.MathUtils.damp(rig.torsoPivot.rotation.x, moving ? 0.08 : 0, 10, dt);
    rig.lanternLight.intensity = 4.2 + Math.sin(this.elapsed * 6.8) * 0.48;
  }

  private stepRain(points: THREE.Points | null, arr: Float32Array | null, dt: number, height = 22): void {
    if (!points || !arr) return;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i + 1] -= 22 * dt;
      arr[i] -= 1.8 * dt;
      if (arr[i + 1] < 0) {
        arr[i + 1] = height;
      }
    }
    points.geometry.attributes.position.needsUpdate = true;
  }

  private emitTarget(next: InteractionTarget): void {
    const key =
      next.kind === 'room_door'
        ? `rd_${next.roomId}_${next.unlocked}`
        : next.kind === 'chapter_gate'
          ? `cg_${next.chapterId}_${next.hasKey}`
          : next.kind === 'exit_door'
            ? `ed_${next.unlocked}`
            : next.kind;
    if (key !== this.lastTargetKey) {
      this.lastTargetKey = key;
      this.callbacks.onInteractionTarget?.(next);
    }
  }

  // ===================== MAIN RENDER LOOP =====================

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    if (!this.paused) {
      switch (this.mode) {
        case 'title':
          this.updateTitle(dt);
          break;
        case 'overview':
          this.updateOverview(dt);
          break;
        case 'character':
          this.updateStudio(dt);
          break;
        case 'intro':
          this.updateIntro(dt);
          break;
        case 'corridor':
          this.updateCorridor(dt);
          break;
        case 'room':
          this.updateRoom(dt);
          break;
        case 'gameover':
          this.updateGameOver(dt);
          break;
        case 'ending':
          this.updateEnding(dt);
          break;
        case 'victory':
          this.updateVictory(dt);
          break;
      }
    }

    this.renderer.render(this.scene, this.camera);
    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  };

  private updateTitle(dt: number): void {
    const sway = Math.sin(this.elapsed * 0.2) * 5.8;
    _camPos.set(sway, 5.1 + Math.sin(this.elapsed * 0.28) * 0.5, 19.5 + Math.sin(this.elapsed * 0.14) * 2.0);
    _camTarget.set(0, 5.2, -5.0);
    this.camera.position.lerp(_camPos, 1 - Math.exp(-2.8 * dt));
    this.camera.lookAt(_camTarget);

    this.titleWindows.forEach((m, i) => {
      const f = 0.95 + Math.sin(this.elapsed * (3.4 + i * 0.8) + i) * 0.42;
      m.emissiveIntensity = Math.max(0.18, f);
    });

    this.stepRain(this.titleRain, this.titleRainPos, dt);

    // Periodic lightning flash
    this.nextLightning -= dt;
    if (this.nextLightning <= 0) {
      this.lightningFlash = 3.2;
      this.nextLightning = 6 + Math.random() * 8;
      audioEngine.playDistantThunder();
    }
    this.lightningFlash = THREE.MathUtils.damp(this.lightningFlash, 0, 7, dt);
    if (this.titleLightning) this.titleLightning.intensity = this.lightningFlash;
  }

  private updateOverview(dt: number): void {
    // High dramatic sweeping aerial orbit around the entire haunted mansion estate
    const a = this.elapsed * 0.18;
    _camPos.set(Math.sin(a) * 28, 13.5 + Math.sin(a * 2) * 1.5, Math.cos(a) * 24 - 2);
    _camTarget.set(0, 4.5, -5.5);
    this.camera.position.lerp(_camPos, 1 - Math.exp(-3 * dt));
    this.camera.lookAt(_camTarget);
    this.stepRain(this.titleRain, this.titleRainPos, dt);
  }

  private updateStudio(dt: number): void {
    if (this.studioCloseup) {
      _camPos.set(0, 1.72, 1.15);
      _camTarget.set(0, 1.66, 0);
    } else {
      _camPos.set(0, 1.4, 3.2);
      _camTarget.set(0, 1.05, 0);
    }
    this.camera.position.lerp(_camPos, 1 - Math.exp(-5.5 * dt));
    this.camera.lookAt(_camTarget);
    if (this.studioChar) {
      if (!this.isDragging && !this.studioCloseup) {
        this.studioChar.root.rotation.y += dt * 0.3;
      }
      this.animateExplorer(this.studioChar, false, dt);
    }
  }

  private updateIntro(dt: number): void {
    this.introTime += dt;
    const t = this.introTime;
    this.stepRain(this.introRain, this.introRainPos, dt);

    // Beat 1: 0 - 5.2s walking alone down the abandoned forest road toward the mansion
    if (t < 5.2) {
      if (this.introLastCue !== 0) {
        this.introLastCue = 0;
        audioEngine.playDistantThunder();
        this.callbacks.onCinematicCaption?.({
          line: 'Walking alone down an abandoned forest road, you discover a dark old mansion…',
        });
      }
      if (this.introChar) {
        this.introChar.root.position.z = THREE.MathUtils.lerp(21.5, 8.2, t / 5.2);
        this.introChar.root.rotation.y = Math.PI;
        this.animateExplorer(this.introChar, true, dt);
      }
      if (this.introLightning) {
        this.introLightning.intensity = t > 1.3 && t < 1.65 ? 3.8 : 0;
      }
      _camPos.set(3.4, 2.45, 22.8 - t * 2.1);
      _camTarget.set(0, 2.2, 2);
    }
    // Beat 2: 5.2 - 8.5s doors mysteriously creak open
    else if (t < 8.5) {
      if (this.introLastCue !== 1) {
        this.introLastCue = 1;
        audioEngine.playDoorOpenCreak();
        this.callbacks.onCinematicCaption?.({
          line: 'The heavy wooden entrance creaks open on its own…',
        });
      }
      const p = (t - 5.2) / 3.3;
      if (this.introChar) {
        this.introChar.root.position.z = THREE.MathUtils.lerp(8.2, 2.6, p);
        this.introChar.root.rotation.y = Math.PI;
        this.animateExplorer(this.introChar, true, dt);
      }
      if (this.introDoorL && this.introDoorR) {
        this.introDoorL.rotation.y = p * -1.35;
        this.introDoorR.rotation.y = p * 1.35;
      }
      _camPos.set(-1.7, 2.0, 9.6 - p * 1.9);
      _camTarget.set(0, 2.1, -1.0);
    }
    // Beat 3: 8.5 - 12.8s child enters, doors SLAM shut, child turns & tries to open locked door!
    else if (t < 12.8) {
      const p = (t - 8.5) / 4.3;
      if (p < 0.34) {
        if (this.introChar) {
          this.introChar.root.position.z = THREE.MathUtils.lerp(2.6, -1.6, p / 0.34);
          this.introChar.root.rotation.y = Math.PI;
          this.animateExplorer(this.introChar, true, dt);
        }
      } else {
        if (!this.introSlammed) {
          this.introSlammed = true;
          audioEngine.playDoorSlam();
          audioEngine.setExteriorRain(false);
          this.callbacks.onCinematicCaption?.({
            line: 'The main door SLAMS shut and locks behind you!',
          });
        }
        if (p > 0.52 && !this.introDoorTried) {
          this.introDoorTried = true;
          audioEngine.playDoorLock();
          this.callbacks.onCinematicCaption?.({
            line: 'You grab the handle and pull — it will not open! You are locked inside.',
          });
        }
        if (this.introChar) {
          // Child spins back toward the locked door and rattles it
          this.introChar.root.rotation.y = 0;
          this.introChar.root.position.z = THREE.MathUtils.lerp(-1.6, 0.25, Math.min(1, (p - 0.34) / 0.25));
          const rattle = p > 0.52 ? Math.sin(t * 36) * 0.08 : 0;
          this.introChar.rightArm.rotation.x = -1.25 + rattle;
          this.animateExplorer(this.introChar, false, dt);
        }
      }
      if (this.introDoorL && this.introDoorR) {
        const shake = this.introDoorTried ? Math.sin(t * 42) * 0.025 : 0;
        const snap = this.introSlammed ? shake : (1 - p / 0.34) * -1.35;
        this.introDoorL.rotation.y = snap;
        this.introDoorR.rotation.y = -snap;
      }
      _camPos.set(this.introDoorTried ? -1.4 : 0.4, 2.0, this.introDoorTried ? -3.4 : 0.2);
      _camTarget.set(0, 1.6, this.introDoorTried ? 1.2 : -10);
    }
    // Beat 4: 12.8 - 16.8s ghost appears briefly at end of corridor
    else if (t < 16.8) {
      if (this.introLastCue !== 3) {
        this.introLastCue = 3;
        audioEngine.playGhostAppear();
        audioEngine.playCreepyTwinkle(0.75);
        this.callbacks.onCinematicCaption?.({
          line: 'A cold whisper echoes down the hallway…',
        });
      }
      if (this.introChar) {
        this.introChar.root.rotation.y = Math.PI;
        this.introChar.rightArm.rotation.x = -0.68;
        this.animateExplorer(this.introChar, false, dt);
      }
      if (this.introGhost) {
        const p = (t - 12.8) / 4.0;
        const op = p < 0.72 ? Math.min(0.88, p * 1.6) : Math.max(0, (1 - p) * 3.4);
        this.setGhostOpacity(this.introGhost, op);
        this.introGhost.root.position.z = -14.5 + p * 4.5;
        this.animateGhostRig(this.introGhost, 1);
      }
      _camPos.set(0.3, 1.9, -0.3);
      _camTarget.set(0, 2.0, -12);
    }
    // Beat 5: 16.8 - 21.2s stark trap reveal
    else if (t < 21.2) {
      if (this.introLastCue !== 4) {
        this.introLastCue = 4;
        this.callbacks.onCinematicCaption?.({
          heading: 'YOU ARE TRAPPED.',
          lines: ['100 ROOMS.', '100 C++ CHALLENGES.', 'ONE WAY OUT.'],
          line: 'Master C++ to survive the night and unlock the final gate.',
          emphasis: true,
        });
      }
      if (this.introGhost) this.setGhostOpacity(this.introGhost, 0);
      _camPos.set(0, 2.3, 0.2);
      _camTarget.set(0, 2.0, -14);
    } else {
      this.callbacks.onCinematicCaption?.(null);
      this.callbacks.onIntroComplete?.();
      return;
    }

    this.camera.position.lerp(_camPos, 1 - Math.exp(-3.5 * dt));
    this.camera.lookAt(_camTarget);
  }

  private updateGameOver(dt: number): void {
    this.gameOverTime += dt;
    const t = this.gameOverTime;
    const p = Math.min(1, t / 2.2);

    // Extinguish all remaining room candles & plunge lighting to cold crimson dread
    this.roomCandles.forEach((u) => {
      u.flame.visible = false;
      u.light.intensity = 0;
    });
    if (this.roomAmbient) {
      this.roomAmbient.intensity = THREE.MathUtils.lerp(0.42, 0.06, p);
      this.roomAmbient.color.set('#6e191e');
    }
    if (this.roomKeyLight) {
      this.roomKeyLight.intensity = THREE.MathUtils.lerp(0.45, 0.08, p);
    }

    if (this.roomGhost && this.roomChar) {
      // Dramatic swift lunge right up to the player (non-graphic jump/strike)
      const lungeTargetZ = this.playerPos.z - 0.52;
      this.roomGhost.root.position.z = THREE.MathUtils.damp(
        this.roomGhost.root.position.z,
        lungeTargetZ,
        6.2,
        dt,
      );
      this.roomGhost.root.position.x = THREE.MathUtils.damp(
        this.roomGhost.root.position.x,
        this.playerPos.x,
        6.2,
        dt,
      );
      this.roomGhost.root.position.y = 0.08 + Math.sin(t * 9) * 0.09;
      this.setGhostOpacity(this.roomGhost, 0.99);
      this.roomGhost.auraLight.intensity = 3.6 + Math.sin(t * 24) * 1.1;
      this.roomGhost.root.lookAt(this.playerPos.x, 1.5, this.playerPos.z);
      this.animateGhostRig(this.roomGhost, 2.2);

      // Overhead reaching strike arms
      this.roomGhost.leftArm.rotation.x = -1.35 + Math.sin(t * 14) * 0.18;
      this.roomGhost.rightArm.rotation.x = -1.35 - Math.sin(t * 14) * 0.18;

      const shake = (1 - p * 0.35) * 0.18;
      _camPos.set(
        this.playerPos.x + Math.sin(t * 52) * shake,
        1.78 + Math.cos(t * 44) * shake * 0.7,
        this.playerPos.z + 2.2 - p * 1.2,
      );
      this.camera.position.lerp(_camPos, 1 - Math.exp(-9 * dt));
      _vec3B.set(this.roomGhost.root.position.x, 1.95, this.roomGhost.root.position.z);
      this.camera.lookAt(_vec3B);
    }

    if (t >= 2.65 && !this.gameOverFinished) {
      this.gameOverFinished = true;
      this.callbacks.onGameOverComplete?.();
    }
  }

  private updateEnding(dt: number): void {
    this.endingTime += dt;
    const t = this.endingTime;

    // Flickering mansion lights as escape builds
    this.endingLights.forEach((l, i) => {
      l.intensity = Math.max(0.2, 2.2 + Math.sin(this.elapsed * (11 + i * 3)) * 1.8);
    });

    if (t < 4.5) {
      if (this.endingLastCue !== 0) {
        this.endingLastCue = 0;
        this.callbacks.onCinematicCaption?.({
          line: 'The Master Lock breaks free. The main exit swings wide open…',
        });
      }
      const p = t / 4.5;
      if (this.endingGateL && this.endingGateR) {
        this.endingGateL.rotation.y = p * -1.42;
        this.endingGateR.rotation.y = p * 1.42;
      }
      if (this.endingChar) {
        this.endingChar.root.position.z = THREE.MathUtils.lerp(11.5, 4.0, p);
        this.animateExplorer(this.endingChar, true, dt);
      }
      if (this.endingGhost) {
        this.setGhostOpacity(this.endingGhost, p * 0.72);
        this.endingGhost.root.position.z = THREE.MathUtils.lerp(14.5, 8.2, p);
        this.animateGhostRig(this.endingGhost, 1);
      }
      _camPos.set(1.8, 2.3, 1.0 - p * 2.5);
      _camTarget.set(0, 2.0, -8);
    } else if (t < 9.2) {
      if (this.endingLastCue !== 1) {
        this.endingLastCue = 1;
        audioEngine.playGhostVanish();
        audioEngine.playVictory();
        this.callbacks.onCinematicCaption?.({
          line: 'Morning sunlight pours into the hall. The darkness cannot follow you!',
        });
      }
      const p = (t - 4.5) / 4.7;
      if (this.endingChar) {
        this.endingChar.root.position.z = THREE.MathUtils.lerp(4.0, -8.5, p);
        this.animateExplorer(this.endingChar, true, dt);
      }
      if (this.endingGhost) {
        this.setGhostOpacity(this.endingGhost, Math.max(0, 0.72 * (1 - p * 1.4)));
        this.animateGhostRig(this.endingGhost, 0.4);
      }
      this.scene.background = new THREE.Color('#090b10').lerp(
        new THREE.Color('#4a5f78'),
        p,
      );
      _camPos.set(0, 2.2, -10.2);
      _camTarget.set(0, 2.0, 2);
    } else if (t < 13.8) {
      if (this.endingLastCue !== 2) {
        this.endingLastCue = 2;
        this.callbacks.onCinematicCaption?.({
          heading: 'THE LAST ESCAPE',
          lines: ['YOU ARE FREE!'],
          line: 'Every room conquered. Every challenge mastered.',
          emphasis: true,
        });
      }
      _camPos.set(Math.sin(t * 0.25) * 4, 3.8, -11.8);
      _camTarget.set(0, 2.2, 6);
    } else {
      this.callbacks.onCinematicCaption?.(null);
      this.callbacks.onEndingComplete?.();
      return;
    }

    this.camera.position.lerp(_camPos, 1 - Math.exp(-3.5 * dt));
    this.camera.lookAt(_camTarget);
  }

  private updateVictory(dt: number): void {
    const a = Math.sin(this.elapsed * 0.28) * 2.5;
    _camPos.set(a, 2.6, 8.2);
    _camTarget.set(0, 1.4, 2.2);
    this.camera.position.lerp(_camPos, 1 - Math.exp(-3 * dt));
    this.camera.lookAt(_camTarget);
    if (this.victoryChar) this.animateExplorer(this.victoryChar, false, dt);
  }

  private readMoveInput(dt: number): { wx: number; wz: number; moving: boolean } {
    // Virtual touch camera look pad support
    if (Math.abs(this.touchLook.x) > 0.01 || Math.abs(this.touchLook.y) > 0.01) {
      this.yaw -= this.touchLook.x * 2.1 * this.sensitivity * dt;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch + this.touchLook.y * 1.4 * this.sensitivity * dt,
        -0.25,
        0.62,
      );
    }

    let mx = this.touchMove.x;
    let mz = this.touchMove.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) mz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) mz += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;

    const mag = Math.hypot(mx, mz);
    if (mag > 0.06) {
      const len = Math.max(1, mag);
      mx /= len;
      mz /= len;
    } else {
      mx = 0;
      mz = 0;
    }

    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const targetVx = (mx * cos + mz * sin) * 4.8;
    const targetVz = (-mx * sin + mz * cos) * 4.8;
    this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, targetVx, 11, dt);
    this.playerVel.y = THREE.MathUtils.damp(this.playerVel.y, targetVz, 11, dt);

    const speed = this.playerVel.length();
    const moving = speed > 0.35;
    if (moving) {
      const targetAngle = Math.atan2(this.playerVel.x, this.playerVel.y);
      let diff = targetAngle - this.playerFacing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerFacing += diff * (1 - Math.exp(-12 * dt));
    }
    return { wx: this.playerVel.x * dt, wz: this.playerVel.y * dt, moving };
  }

  private updateCorridor(dt: number): void {
    const { wx, wz, moving } = this.readMoveInput(dt);
    const gateOpen =
      this.currentCorridor?.gateUnlocked || this.gateUnlockAnim >= 1.5;
    const minZ = gateOpen ? this.corridorGateZ - 2.4 : this.corridorGateZ + 1.1;

    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x + wx, -2.6, 2.6);
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z + wz, minZ, 3.6);

    if (this.corridorChar) {
      this.corridorChar.root.position.copy(this.playerPos);
      this.corridorChar.root.rotation.y = this.playerFacing;
      this.animateExplorer(this.corridorChar, moving, dt);
    }

    // Smooth corridor follow camera
    const camDist = 4.4;
    _vec3A.set(
      THREE.MathUtils.clamp(this.playerPos.x + Math.sin(this.yaw) * camDist, -3.1, 3.1),
      2.2 + this.pitch * 1.9,
      THREE.MathUtils.clamp(this.playerPos.z + Math.cos(this.yaw) * camDist, minZ, 4.3),
    );
    this.camera.position.lerp(_vec3A, 1 - Math.exp(-8 * dt));
    _vec3B.set(this.playerPos.x, 1.45, this.playerPos.z - 1.2);
    this.camera.lookAt(_vec3B);

    // Flicker sconces
    this.corridorSconces.forEach((l, i) => {
      l.intensity = 1.25 + Math.sin(this.elapsed * (4.5 + i) + i * 2) * 0.35;
    });

    // Spin collectible key
    if (this.corridorKeyMesh) {
      this.corridorKeyMesh.rotation.y += dt * 1.9;
      this.corridorKeyMesh.position.y = 1.72 + Math.sin(this.elapsed * 2.4) * 0.14;
    }

    // Gate key insertion & double door opening animation
    if (this.corridorGate && this.gateUnlockAnim >= 0) {
      this.gateUnlockAnim += dt;
      const t = this.gateUnlockAnim;
      if (t < 0.75) {
        this.corridorGate.keyInsertMesh.position.z = THREE.MathUtils.lerp(1.45, 0.25, t / 0.75);
      } else if (t < 1.25) {
        this.corridorGate.keyInsertMesh.rotation.z = ((t - 0.75) / 0.5) * Math.PI;
        this.corridorGate.lockGlowMat.color.set('#e6c163');
        this.corridorGate.lockGlowMat.emissive.set('#e6c163');
        this.corridorGate.lockGlowMat.emissiveIntensity = 2.4;
      } else {
        this.corridorGate.keyInsertMesh.visible = false;
        const p = Math.min(1, (t - 1.25) / 1.15);
        this.corridorGate.leftPivot.rotation.y = p * 1.48;
        this.corridorGate.rightPivot.rotation.y = p * -1.48;
      }
    }

    // Physical trigger: walking through the unlocked chapter gate!
    if (
      gateOpen &&
      !this.walkedThroughGateTriggered &&
      this.playerPos.z < this.corridorGateZ - 0.9 &&
      this.currentCorridor
    ) {
      this.walkedThroughGateTriggered = true;
      this.callbacks.onWalkedThroughGate?.(this.currentCorridor.chapterId);
    }

    // Roaming Corridor Ghost AI (appears in distance, drifts closer, vanishes behind doors)
    if (this.corridorGhost) {
      this.corridorGhostTimer -= dt;
      if (this.corridorGhostTimer <= 0) {
        this.corridorGhostActive = !this.corridorGhostActive;
        if (this.corridorGhostActive) {
          this.corridorGhostZ = Math.max(
            this.corridorGateZ + 2.5,
            this.playerPos.z - (11 + Math.random() * 8),
          );
          this.corridorGhostX = (Math.random() - 0.5) * 2.2;
          this.corridorGhostTimer = 5.5 + Math.random() * 3.5;
          audioEngine.playGhostAppear();
          audioEngine.playGhostWhisper(0.75);
        } else {
          this.corridorGhostTimer = 6.5 + Math.random() * 6.0;
          audioEngine.playGhostVanish();
        }
      }

      const targetOp = this.corridorGhostActive ? 0.68 : 0;
      const curOp = (this.corridorGhost.faceMat.opacity ?? 0);
      const nextOp = THREE.MathUtils.damp(curOp, targetOp, 2.4, dt);
      this.setGhostOpacity(this.corridorGhost, nextOp);

      if (this.corridorGhostActive) {
        this.corridorGhostZ = THREE.MathUtils.damp(
          this.corridorGhostZ,
          this.playerPos.z - 5.2,
          0.28,
          dt,
        );
        this.corridorGhost.root.position.set(
          this.corridorGhostX + Math.sin(this.elapsed * 0.9) * 0.45,
          0.12 + Math.sin(this.elapsed * 2.1) * 0.14,
          this.corridorGhostZ,
        );
        this.corridorGhost.root.lookAt(this.playerPos.x, 1.5, this.playerPos.z);
        this.animateGhostRig(this.corridorGhost, 0.85);
      }
      audioEngine.updateGhostProximity(
        this.corridorGhost.root.position.distanceTo(this.playerPos),
        this.corridorGhostActive,
      );
    }

    // Animate any opening corridor doors
    this.corridorDoors.forEach((d) => {
      if (d.openProgress > 0) {
        d.openProgress = Math.min(1, d.openProgress + dt * 2.2);
        d.pivot.rotation.y = d.side * -d.openProgress * 1.45;
      }
    });

    // Corridor dust drift
    if (this.corridorDust && this.corridorDustPos) {
      for (let i = 0; i < this.corridorDustPos.length; i += 3) {
        this.corridorDustPos[i + 1] += Math.sin(this.elapsed + i) * 0.0022;
      }
      this.corridorDust.geometry.attributes.position.needsUpdate = true;
    }

    // Determine closest interactable target in corridor
    if (
      this.corridorKeyPedestal &&
      Math.hypot(this.playerPos.x, this.playerPos.z - this.corridorKeyZ) < 2.7 &&
      this.currentCorridor
    ) {
      const ch = getChapterById(this.currentCorridor.chapterId);
      this.emitTarget({
        kind: 'key_pedestal',
        chapterId: ch.id,
        keyName: ch.keyName,
      });
      return;
    }

    if (
      Math.hypot(this.playerPos.x, this.playerPos.z - this.corridorGateZ) < 3.6 &&
      this.currentCorridor
    ) {
      const ch = getChapterById(this.currentCorridor.chapterId);
      this.emitTarget({
        kind: 'chapter_gate',
        chapterId: ch.id,
        gateName: ch.gateName,
        hasKey: this.currentCorridor.keyCollected,
        isFinal: this.currentCorridor.isFinalChapter,
      });
      return;
    }

    let closest: CorridorDoorRef | null = null;
    let bestD = 2.6;
    for (const d of this.corridorDoors) {
      const dist = Math.hypot(this.playerPos.x - d.side * 2.6, this.playerPos.z - d.z);
      if (dist < bestD) {
        bestD = dist;
        closest = d;
      }
    }
    if (closest) {
      this.emitTarget({
        kind: 'room_door',
        roomId: closest.roomId,
        topic: closest.topic,
        unlocked: closest.unlocked,
        completed: closest.completed,
      });
    } else {
      this.emitTarget({ kind: 'none' });
    }
  }

  private updateRoom(dt: number): void {
    const escaped = this.currentRoom?.escaped ?? false;
    let moving = false;

    if (!this.quizActive) {
      const inp = this.readMoveInput(dt);
      moving = inp.moving;
      const maxX = Math.max(2.5, this.roomHalfW - 1.3);
      const maxZ = Math.max(2.5, this.roomHalfD - 1.2);
      const minZ = escaped ? -(this.roomHalfD - 0.05) : -(this.roomHalfD - 1.35);
      this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x + inp.wx, -maxX, maxX);
      this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z + inp.wz, minZ, maxZ);
    } else {
      // During quiz keep the explorer steadily facing the ghost & burning candles
      this.playerPos.x = THREE.MathUtils.damp(this.playerPos.x, 0, 4, dt);
      this.playerPos.z = THREE.MathUtils.damp(this.playerPos.z, Math.min(3.8, this.roomHalfD - 2.4), 4, dt);
      this.playerFacing = THREE.MathUtils.damp(this.playerFacing, Math.PI, 6, dt);
    }

    if (this.roomChar) {
      this.roomChar.root.position.copy(this.playerPos);
      this.roomChar.root.rotation.y = this.playerFacing;
      this.animateExplorer(this.roomChar, moving, dt);
    }

    // Physical walk-through doorway transition into the Corridor!
    if (escaped && !this.walkedOutTriggered && this.playerPos.z < -(this.roomHalfD - 0.95)) {
      this.walkedOutTriggered = true;
      this.callbacks.onWalkedOutRoom?.();
      return;
    }

    // Smooth camera clamped inside chamber (with slight dread shake at low candles!)
    const cCount = this.currentRoom?.candles ?? 7;
    const shiver = !escaped && cCount <= 2 ? (cCount <= 1 ? 0.065 : 0.028) : 0;

    if (this.quizActive) {
      // Cinematic live framing pushed slightly lower-looking-up so ghost & 7 candles sit clearly in the TOP half above QuizModal!
      _vec3A.set(
        THREE.MathUtils.clamp(this.playerPos.x + 1.05 + Math.sin(this.elapsed * 28) * shiver, -(this.roomHalfW - 0.8), this.roomHalfW - 0.8),
        1.78 + Math.cos(this.elapsed * 22) * shiver * 0.5,
        Math.min(this.playerPos.z + 2.55, this.roomHalfD - 0.6),
      );
      this.camera.position.lerp(_vec3A, 1 - Math.exp(-5 * dt));
      const lookZ = this.roomGhost && this.roomGhost.root.visible
        ? THREE.MathUtils.lerp(this.ghostTargetZ, -1.8, 0.35)
        : -2.4;
      _vec3B.set(0, 0.72, lookZ);
      this.camera.lookAt(_vec3B);
    } else {
      const dist = 4.6;
      _vec3A.set(
        THREE.MathUtils.clamp(
          this.playerPos.x + Math.sin(this.yaw) * dist + Math.sin(this.elapsed * 32) * shiver,
          -(this.roomHalfW - 0.6),
          this.roomHalfW - 0.6,
        ),
        2.3 + this.pitch * 2.0,
        THREE.MathUtils.clamp(
          this.playerPos.z + Math.cos(this.yaw) * dist,
          -(this.roomHalfD - 0.7),
          this.roomHalfD - 0.5,
        ),
      );
      this.camera.position.lerp(_vec3A, 1 - Math.exp(-8 * dt));
      _vec3B.set(this.playerPos.x, 1.38, this.playerPos.z - 0.6);
      this.camera.lookAt(_vec3B);
    }

    // Spinning mechanical gears / turbines
    this.roomSpinners.forEach((s, i) => {
      s.rotation.x += dt * (i % 2 === 0 ? 0.55 : -0.45);
    });

    // Dynamic flickering candles & progressive darkening
    const flickerFactor = !escaped && cCount <= 5 ? 0.68 : 0.18;
    this.roomCandles.forEach((u) => {
      if (!u.flame.visible) return;
      const f = Math.sin(this.elapsed * 9.5 + u.phase) * flickerFactor;
      u.flame.scale.y = Math.max(0.55, 1 + f * 0.48);
      u.light.intensity = Math.max(0.45, 1.85 + f * 1.25);
    });

    if (this.roomAmbient && this.roomKeyLight) {
      const targetAmb = escaped ? 2.0 : 0.22 + (cCount / 7) * 0.68;
      this.roomAmbient.intensity = THREE.MathUtils.damp(
        this.roomAmbient.intensity,
        targetAmb,
        3,
        dt,
      );
      this.roomKeyLight.intensity = THREE.MathUtils.damp(
        this.roomKeyLight.intensity,
        escaped ? 2.5 : 0.32 + (cCount / 7) * 0.92,
        3,
        dt,
      );
    }

    // Realistic 3D Ghost progression inside room (visible warning starting at 5 candles!)
    if (this.roomGhost) {
      this.roomGhost.root.position.z = THREE.MathUtils.damp(
        this.roomGhost.root.position.z,
        this.ghostTargetZ,
        2.2,
        dt,
      );
      this.roomGhost.root.position.y = 0.08 + Math.sin(this.elapsed * 2.1) * 0.14;
      this.roomGhost.root.position.x = Math.sin(this.elapsed * 1.0) * 0.72;
      const targetOp =
        escaped || cCount >= 7
          ? 0
          : cCount === 6
            ? 0.2
            : cCount === 5
              ? 0.36
              : cCount === 4
                ? 0.54
                : cCount === 3
                  ? 0.72
                  : cCount === 2
                    ? 0.88
                    : 0.98;
      this.ghostOpacity = THREE.MathUtils.damp(this.ghostOpacity, targetOp, 3, dt);
      this.setGhostOpacity(this.roomGhost, this.ghostOpacity);
      this.roomGhost.root.lookAt(this.playerPos.x, 1.5, this.playerPos.z);
      this.animateGhostRig(this.roomGhost, Math.max(0.3, (7 - cCount) / 6));

      const isVis = this.ghostOpacity > 0.05;
      if (!isVis && this.lastGhostVisibleRoom && escaped) {
        audioEngine.playGhostVanish();
      }
      this.lastGhostVisibleRoom = isVis;
      audioEngine.updateGhostProximity(
        this.roomGhost.root.position.distanceTo(this.playerPos),
        isVis,
      );
    }

    // Exit door swing open animation
    if (this.roomDoorPivot && this.roomDoorGlowMat) {
      this.doorOpenProgress = THREE.MathUtils.damp(
        this.doorOpenProgress,
        escaped ? 1 : 0,
        2.8,
        dt,
      );
      this.roomDoorPivot.rotation.y = this.doorOpenProgress * -1.72;
      const hex = escaped ? '#f0c463' : '#8f2226';
      this.roomDoorGlowMat.color.set(hex);
      this.roomDoorGlowMat.emissive.set(hex);
      this.roomDoorGlowMat.emissiveIntensity = escaped ? 2.4 : 0.85;
    }

    // Floating dust drift
    if (this.roomDust && this.roomDustPos) {
      for (let i = 0; i < this.roomDustPos.length; i += 3) {
        this.roomDustPos[i + 1] += Math.sin(this.elapsed + i) * 0.0024;
      }
      this.roomDust.geometry.attributes.position.needsUpdate = true;
    }

    // Contextual interaction prompt
    const distLectern = Math.hypot(this.playerPos.x, this.playerPos.z - this.roomLecternZ);
    const distDoor = Math.hypot(this.playerPos.x, this.playerPos.z + (this.roomHalfD - 1.35));
    if (distDoor < 2.65) {
      this.emitTarget({ kind: 'exit_door', unlocked: escaped });
    } else if (distLectern < 2.7) {
      this.emitTarget({ kind: 'lectern' });
    } else {
      this.emitTarget({ kind: 'none' });
    }
  }

  private handleResize(): void {
    const parent = this.renderer.domElement.parentElement;
    const w = Math.max(parent?.clientWidth || window.innerWidth, 320);
    const h = Math.max(parent?.clientHeight || window.innerHeight, 240);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.boundPtrDown);
    window.removeEventListener('pointermove', this.boundPtrMove);
    window.removeEventListener('pointerup', this.boundPtrUp);
    dom.removeEventListener('webglcontextlost', this.boundContextLost);
    dom.removeEventListener('webglcontextrestored', this.boundContextRestored);

    this.clearGroup(this.roomGroup, this.dynamicTextures);
    this.clearGroup(this.corridorGroup, this.corridorTextures);
    this.woodPBR.map.dispose();
    this.woodPBR.bumpMap.dispose();
    this.woodPBR.roughnessMap?.dispose();
    this.stonePBR.map.dispose();
    this.stonePBR.bumpMap.dispose();
    this.doorPBR.map.dispose();
    this.doorPBR.bumpMap.dispose();
    this.brokenWinTex.dispose();
    this.shadowTex.dispose();
    this.envTex.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
  }
}
