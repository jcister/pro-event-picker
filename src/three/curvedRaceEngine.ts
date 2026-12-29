import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Participant, RaceCameraMode } from '../types/raffle';
import { holidayAudio } from '../utils/audio';
import { getSegmentColor, secureRandom, secureRandomInt } from '../utils/storage';
import { buildDuckGeometries, buildReindeerGeometries } from './raceGeometry';
import type {
  ProjectedLeaderTag,
  RaceEngineConfig,
  RaceFrameSnapshot,
  RaceQualityMode,
} from './raceEngine';

/**
 * Winding-track race engine (cars, marbles, reindeer, ducks). The course is a CatmullRom spline
 * so the track bends, hairpins and (for marbles) descends. Finishing order is decided up-front
 * with a cryptographic shuffle, then visualised with overtakes that always resolve to that order,
 * and the whole race lasts exactly the duration chosen by the user.
 */

export interface SceneryOption {
  id: string;
  label: string;
}

export type CurvedThemeKey = 'cars' | 'marbles' | 'reindeer' | 'ducks';

export const SCENERY_OPTIONS: Record<CurvedThemeKey, SceneryOption[]> = {
  cars: [
    { id: 'city', label: 'Night City' },
    { id: 'desert', label: 'Desert Canyon' },
    { id: 'neon', label: 'Neon Synthwave' },
  ],
  marbles: [
    { id: 'candy', label: 'Candy Land' },
    { id: 'space', label: 'Outer Space' },
  ],
  reindeer: [
    { id: 'alpine', label: 'Alpine Snow Village' },
    { id: 'aurora', label: 'Northern Lights' },
  ],
  ducks: [
    { id: 'river', label: 'Sunny Village River' },
    { id: 'bayou', label: 'Sunset Lagoon' },
  ],
};

export function defaultScenery(theme: string): string {
  if (theme === 'marbles') return 'candy';
  if (theme === 'reindeer') return 'alpine';
  if (theme === 'ducks') return 'river';
  return 'city';
}

export function isCurvedTheme(_theme: string): boolean {
  return true;
}

interface TrackPalette {
  road: string;
  curbA: string;
  curbB: string;
  line: string;
  glossyWater?: boolean;
}

const TRACK_PALETTES: Record<string, TrackPalette> = {
  city: { road: '#262833', curbA: '#e63946', curbB: '#f1f1f1', line: '#f4d35e' },
  desert: { road: '#4b4541', curbA: '#d94f30', curbB: '#f4ead2', line: '#f4ead2' },
  neon: { road: '#14102e', curbA: '#00f0ff', curbB: '#ff2bd6', line: '#ffe600' },
  candy: { road: '#fff4fb', curbA: '#ff6fae', curbB: '#6fd3ff', line: '#ffd86f' },
  space: { road: '#1c2447', curbA: '#00f0ff', curbB: '#8a6bff', line: '#ffffff' },
  alpine: { road: '#dce8f5', curbA: '#b91c1c', curbB: '#fef3c7', line: '#e5c17b' },
  aurora: { road: '#cfdcf0', curbA: '#10b981', curbB: '#818cf8', line: '#67e8f9' },
  river: { road: '#1ea7c9', curbA: '#78716c', curbB: '#a8a29e', line: '#7dd3fc', glossyWater: true },
  bayou: { road: '#217694', curbA: '#92400e', curbB: '#d97706', line: '#fcd34d', glossyWater: true },
};

// 4 non-intersecting winding circuits [x, z] — monotonic forward progression with wide S-bends,
// chicanes, and sweeping curves (minimum clearance > 40m so roads & streetlamps NEVER overlap).
const LAYOUTS: number[][][] = [
  // 1. Grand S-Curves
  [[-40, 0], [0, 0], [45, 0], [95, -28], [150, -64], [210, -48], [265, 10], [320, 62], [380, 48], [435, -18], [495, -52], [555, -20], [610, 0]],
  // 2. Alpine Switchback Chicane
  [[-40, 0], [0, 0], [42, 4], [92, 42], [148, 72], [206, 40], [258, -18], [312, -62], [372, -46], [426, 22], [486, 56], [546, 24], [600, -4]],
  // 3. Canyon Serpentine
  [[-40, 0], [0, 0], [46, -6], [96, -54], [154, -82], [214, -56], [268, 4], [324, 58], [384, 78], [444, 42], [500, -16], [556, -42], [612, -12]],
  // 4. Stadium Sweeper
  [[-40, 0], [0, 0], [48, 0], [104, 24], [164, 68], [228, 86], [292, 62], [350, 12], [408, -46], [468, -74], [528, -48], [584, -8], [636, 0]],
];

const RUN_IN = 34;
const RUN_OUT = 30;
const ROAD_W = 17;
const HALF_LIMIT = ROAD_W / 2 - 1.3;

interface TrackObstacle {
  dist: number;
  lat: number;
  radius: number;
}

interface TrackBoostPad {
  dist: number;
  lat: number;
}

interface Sim {
  participant: Participant;
  colorHex: string;
  color: THREE.Color;
  gridDist: number; // meters (<=0) behind the start line
  gridLane: number;
  targetLane: number;
  cruiseMult: number; // tiny natural ±3% variance around baseSpeed
  laneTimer: number; // seconds until racer picks a new racing line
  boostTimer: number; // remaining turbo boost duration (s)
  hitTimer: number; // brief hop/wobble after clipping an obstacle (s)
  lastHitIdx: number; // prevents double-colliding the same obstacle
  lastPadIdx: number; // prevents re-triggering the same boost pad
  finishRank: number; // 0 = still racing; 1, 2, 3... = exact crossing order
  dist: number; // meters from start line
  lat: number;
  speed: number;
  latSpeed: number;
  yaw: number;
  roll: number;
  pitch: number;
  x: number;
  y: number;
  z: number;
  travelled: number; // for marble rolling / leg stride
}

const _d = new THREE.Object3D();
const _m = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _aeroQ = new THREE.Quaternion();
const _aeroE = new THREE.Euler(0, 0, 0, 'YXZ');
const _tPrev = new THREE.Vector3();
const _tNext = new THREE.Vector3();
const _p = new THREE.Vector3();
const _t = new THREE.Vector3();
const _r = new THREE.Vector3();
const _u = new THREE.Vector3();
const _x = new THREE.Vector3();
const _vec = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _look = new THREE.Vector3(0, 0, 0);
const _col = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export class CurvedRaceEngine {
  private container: HTMLDivElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private envTexture: THREE.Texture | null = null;
  private isSoftwareGl: boolean;
  private world = new THREE.Group();
  private itemsGroup = new THREE.Group();
  private racersGroup = new THREE.Group();
  private meshes: Record<string, THREE.InstancedMesh> = {};
  private obstacles: TrackObstacle[] = [];
  private boostPads: TrackBoostPad[] = [];
  private baseSpeed = 45;

  private config: RaceEngineConfig;
  private participants: Participant[] = [];
  private sims: Sim[] = [];
  private cameraMode: RaceCameraMode = 'broadcast';

  // Track tables
  private layoutIndex = 0;
  private length = 1;
  private N = 1;
  private posT = new Float32Array(3);
  private tanT = new Float32Array(3);
  private rightT = new Float32Array(3);
  private startU = 0;
  private finishU = 1;
  private spanM = 1;
  private bbox = new THREE.Box3();
  private sampleXZ: number[] = [];
  private builtKey = '';

  // State
  private isRunning = false;
  private isFinished = false;
  private isPhotoFinish = false;
  private raceStart = 0;
  private raceMs = 9000;
  private order: number[] = [];
  private winner: Participant | null = null;
  private finishedOrder: Sim[] = [];
  private lastBell = 0;
  private placementCount = 1;
  private speedMultiplier = 1;
  private simElapsedMs = 0;

  private onFrameHud: (s: RaceFrameSnapshot) => void;
  private onPhotoFinishCb: () => void;
  private onWinnerCb: (w: Participant) => void;
  private onFinishedCb?: (ranking: Participant[]) => void;

  private frameId = 0;
  private lastTime = 0;
  private lastHudEmit = 0;
  private disposed = false;
  private vw = 800;
  private vh = 480;

  // Adaptive quality
  private qualityMode: RaceQualityMode = 'auto';
  private maxPR = 2;
  private pr = 1;
  private ema = 16.7;
  private lastAdapt = 0;
  private lastDown = 0;
  private lastRenderAt = 0;
  private lastRaw = 0;
  private camReady = false;

  constructor(
    container: HTMLDivElement,
    config: RaceEngineConfig,
    callbacks: {
      onFrameHud: (s: RaceFrameSnapshot) => void;
      onPhotoFinish: () => void;
      onWinnerSelected: (w: Participant) => void;
      onRaceFinished?: (ranking: Participant[]) => void;
    }
  ) {
    this.container = container;
    this.config = config;
    this.onFrameHud = callbacks.onFrameHud;
    this.onPhotoFinishCb = callbacks.onPhotoFinish;
    this.onWinnerCb = callbacks.onWinnerSelected;
    this.onFinishedCb = callbacks.onRaceFinished;
    this.isSoftwareGl = detectSoftwareWebGL();

    const rect = container.getBoundingClientRect();
    this.vw = Math.max(320, Math.floor(rect.width || 800));
    this.vh = Math.max(300, Math.floor(rect.height || 480));

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.maxPR = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.pr = this.maxPR;
    this.renderer.setPixelRatio(this.pr);
    this.renderer.setSize(this.vw, this.vh, false);
    this.renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(52, this.vw / this.vh, 0.5, 1600);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    this.scene.add(this.world);
    this.scene.add(this.itemsGroup);
    this.scene.add(this.racersGroup);
    this.layoutIndex = secureRandomInt(LAYOUTS.length);
    this.rebuildAll();
    this.lastTime = performance.now();
    this.tick();
  }

  // ---------------------------------------------------------------- public API
  public setParticipants(participants: Participant[]): void {
    this.participants = participants;
    if (!this.isRunning) this.buildRacers();
  }

  public setPlacementCount(n: number): void {
    this.placementCount = Math.max(1, Math.floor(n));
  }

  public setSpeedMultiplier(mult: number): void {
    this.speedMultiplier = THREE.MathUtils.clamp(mult, 0.25, 4);
  }

  public updateConfig(next: RaceEngineConfig): void {
    const prev = this.config;
    this.config = next;
    const themeChanged = prev.raceTheme !== next.raceTheme;
    const sceneryChanged = (prev.scenery ?? '') !== (next.scenery ?? '');
    if (themeChanged) {
      this.rebuildAll();
    } else if (sceneryChanged) {
      // Swap sky, lighting, surrounding scenery, and road palette live without resetting racers or obstacles!
      this.disposeGroup(this.world);
      this.buildScenery();
    } else if (prev.paletteId !== next.paletteId && !this.isRunning) {
      this.buildRacers();
    }
  }

  public setCameraMode(mode: RaceCameraMode): void {
    this.cameraMode = mode;
  }

  public resize(width: number, height: number): void {
    if (this.disposed) return;
    this.vw = Math.max(320, Math.floor(width));
    this.vh = Math.max(300, Math.floor(height));
    this.camera.aspect = this.vw / this.vh;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.vw, this.vh, false);
  }

  public setQuality(mode: RaceQualityMode): void {
    this.qualityMode = mode;
    const dpr = window.devicePixelRatio || 1;
    if (mode === 'high') this.maxPR = Math.min(dpr, 2);
    else if (mode === 'balanced') this.maxPR = Math.min(dpr, 1.25);
    else if (mode === 'low') this.maxPR = 0.75;
    else this.maxPR = this.isSoftwareGl ? 1 : Math.min(dpr, 2);
    this.setPR(this.maxPR);
  }

  public resetTrack(): void {
    const wasUsed = this.isFinished || this.isRunning;
    this.isRunning = false;
    this.isFinished = false;
    this.isPhotoFinish = false;
    this.winner = null;
    this.finishedOrder = [];
    if (wasUsed) {
      // Fresh circuit layout every round keeps repeat draws visually new
      this.layoutIndex = (this.layoutIndex + 1 + secureRandomInt(LAYOUTS.length - 1)) % LAYOUTS.length;
      this.rebuildAll();
    } else {
      this.buildRacers();
    }
  }

  public startRace(durationSeconds: number): boolean {
    if (this.isRunning || this.participants.length === 0) return false;
    if (this.isFinished) this.resetTrack();
    holidayAudio.unlock();
    holidayAudio.playSpinLaunch();

    this.isRunning = true;
    this.isFinished = false;
    this.isPhotoFinish = false;
    this.raceMs = Math.max(4000, Math.min(60000, durationSeconds * 1000));
    this.raceStart = performance.now();
    this.simElapsedMs = 0;
    this.lastBell = this.raceStart;
    this.baseSpeed = this.spanM / Math.max(3.5, (this.raceMs / 1000) * 0.94);

    // Shuffle starting grid positions cryptographically so row 1 is completely fair & random
    const n = this.participants.length;
    const gridSlots = this.sims.map((s) => ({ dist: s.gridDist, lat: s.gridLane }));
    for (let i = n - 1; i > 0; i--) {
      const j = secureRandomInt(i + 1);
      const tmp = gridSlots[i];
      gridSlots[i] = gridSlots[j];
      gridSlots[j] = tmp;
    }

    // Generate fresh randomized obstacles & turbo boost pads for this race
    this.buildTrackItems();

    for (let i = 0; i < n; i++) {
      const s = this.sims[i];
      s.gridDist = gridSlots[i].dist;
      s.gridLane = gridSlots[i].lat;
      s.dist = s.gridDist;
      s.lat = s.gridLane;
      s.targetLane = (secureRandom() * 2 - 1) * (HALF_LIMIT - 0.5);
      s.cruiseMult = 0.97 + secureRandom() * 0.06;
      s.laneTimer = 0.6 + secureRandom() * 1.4;
      s.boostTimer = 0;
      s.hitTimer = 0;
      s.lastHitIdx = -1;
      s.lastPadIdx = -1;
      s.finishRank = 0;
      s.speed = 0;
      s.latSpeed = 0;
      s.yaw = 0;
      s.roll = 0;
      s.pitch = 0;
    }
    this.winner = null;
    this.finishedOrder = [];
    this.writeMatrices(performance.now() / 1000, 0.016);
    return true;
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    this.disposeGroup(this.world);
    this.disposeGroup(this.itemsGroup);
    this.disposeGroup(this.racersGroup);
    this.envTexture?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  // ---------------------------------------------------------------- internals
  private setPR(pr: number): void {
    const next = Math.max(0.6, Math.min(this.maxPR, pr));
    if (Math.abs(next - this.pr) < 0.01) return;
    this.pr = next;
    this.renderer.setPixelRatio(next);
    this.renderer.setSize(this.vw, this.vh, false);
  }

  private adapt(rawMs: number, now: number): void {
    if (this.qualityMode !== 'auto' || rawMs > 250) return;
    this.ema = this.ema * 0.9 + rawMs * 0.1;
    if (now - this.lastAdapt < 500) return;
    this.lastAdapt = now;
    if (this.ema > 24 && this.pr > 0.65) {
      this.lastDown = now;
      this.setPR(this.pr * 0.8);
    } else if (this.ema < 18 && now - this.lastDown > 4000 && this.pr < this.maxPR) {
      this.setPR(this.pr * 1.15);
    }
  }

  private disposeGroup(group: THREE.Object3D): void {
    while (group.children.length) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        mats.forEach((mat) => {
          const sm = mat as THREE.MeshStandardMaterial;
          sm.map?.dispose();
          sm.emissiveMap?.dispose();
          mat.dispose();
        });
        (obj as THREE.Points).geometry?.dispose();
      });
    }
  }

  private get theme(): CurvedThemeKey {
    if (this.config.raceTheme === 'marbles') return 'marbles';
    if (this.config.raceTheme === 'reindeer') return 'reindeer';
    if (this.config.raceTheme === 'ducks') return 'ducks';
    return 'cars';
  }

  private get scenery(): string {
    const opts = SCENERY_OPTIONS[this.theme];
    const wanted = this.config.scenery;
    return opts.some((o) => o.id === wanted) ? (wanted as string) : defaultScenery(this.theme);
  }

  private rebuildAll(): void {
    this.disposeGroup(this.world);
    this.buildTrack();
    this.buildScenery();
    this.buildTrackItems();
    this.buildRacers();
    this.camReady = false;
  }

  /** Builds visible themed obstacles + glowing turbo boost pads along the track */
  private buildTrackItems(): void {
    this.disposeGroup(this.itemsGroup);
    this.obstacles = [];
    this.boostPads = [];

    const obsCount = Math.max(14, Math.min(30, Math.floor(this.spanM / 22)));
    const padCount = Math.max(8, Math.min(16, Math.floor(this.spanM / 42)));

    // Place obstacles spaced along the course (leaving clear space at start & finish)
    for (let i = 0; i < obsCount; i++) {
      const frac = (i + 0.35 + secureRandom() * 0.45) / obsCount;
      const dist = 24 + frac * Math.max(20, this.spanM - 44);
      const lat = (secureRandom() * 2 - 1) * (HALF_LIMIT - 1.1);
      this.obstacles.push({ dist, lat, radius: 0.95 });
    }

    // Place turbo boost pads (avoiding direct overlap with obstacles)
    for (let i = 0; i < padCount; i++) {
      const frac = (i + 0.25 + secureRandom() * 0.5) / padCount;
      const dist = 18 + frac * Math.max(20, this.spanM - 40);
      let lat = (secureRandom() * 2 - 1) * (HALF_LIMIT - 1.4);
      // Nudge away from any nearby obstacle
      for (const o of this.obstacles) {
        if (Math.abs(o.dist - dist) < 8 && Math.abs(o.lat - lat) < 2.8) {
          lat = lat >= 0 ? Math.max(-HALF_LIMIT + 1.4, o.lat - 3.6) : Math.min(HALF_LIMIT - 1.4, o.lat + 3.6);
        }
      }
      this.boostPads.push({ dist, lat });
    }

    // Render themed obstacles via InstancedMesh
    const theme = this.theme;
    const obsMats: THREE.Matrix4[] = [];
    for (const o of this.obstacles) {
      const u = Math.max(0, Math.min(1, this.startU + o.dist / this.length));
      this.sample(u, o.lat, _p, _t, _r);
      _u.crossVectors(_r, _t).normalize();
      _m.makeBasis(_t, _u, _r);
      _d.position.copy(_p);
      _d.quaternion.setFromRotationMatrix(_m);
      _d.scale.setScalar(1);
      _d.updateMatrix();
      obsMats.push(_d.matrix.clone());
    }

    if (obsMats.length > 0) {
      if (theme === 'cars') {
        // High-vis orange traffic cones + white reflective band
        const coneGeo = new THREE.ConeGeometry(0.62, 1.55, 10);
        coneGeo.translate(0, 0.78, 0);
        const bandGeo = new THREE.CylinderGeometry(0.32, 0.44, 0.32, 10);
        bandGeo.translate(0, 0.85, 0);
        const cones = new THREE.InstancedMesh(coneGeo, new THREE.MeshStandardMaterial({ color: '#F97316', roughness: 0.45 }), obsMats.length);
        const bands = new THREE.InstancedMesh(bandGeo, new THREE.MeshBasicMaterial({ color: '#FFFFFF' }), obsMats.length);
        obsMats.forEach((mm, idx) => { cones.setMatrixAt(idx, mm); bands.setMatrixAt(idx, mm); });
        cones.frustumCulled = bands.frustumCulled = false;
        this.itemsGroup.add(cones, bands);
      } else if (theme === 'reindeer') {
        // Frosted alpine ice boulders
        const rockGeo = new THREE.DodecahedronGeometry(0.95, 0);
        rockGeo.scale(1.05, 0.78, 1.05);
        rockGeo.translate(0, 0.55, 0);
        const rocks = new THREE.InstancedMesh(
          rockGeo,
          new THREE.MeshStandardMaterial({ color: '#7DD3FC', roughness: 0.25, metalness: 0.15, flatShading: true }),
          obsMats.length
        );
        obsMats.forEach((mm, idx) => rocks.setMatrixAt(idx, mm));
        rocks.frustumCulled = false;
        this.itemsGroup.add(rocks);
      } else if (theme === 'ducks') {
        // Red & white floating river buoys
        const baseGeo = new THREE.CylinderGeometry(0.68, 0.78, 0.65, 12);
        baseGeo.translate(0, 0.32, 0);
        const topGeo = new THREE.SphereGeometry(0.45, 10, 8);
        topGeo.translate(0, 0.85, 0);
        const bases = new THREE.InstancedMesh(baseGeo, new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.35 }), obsMats.length);
        const tops = new THREE.InstancedMesh(topGeo, new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.3 }), obsMats.length);
        obsMats.forEach((mm, idx) => { bases.setMatrixAt(idx, mm); tops.setMatrixAt(idx, mm); });
        bases.frustumCulled = tops.frustumCulled = false;
        this.itemsGroup.add(bases, tops);
      } else {
        // Marbles: glowing bumper pegs
        const pegGeo = new THREE.CylinderGeometry(0.7, 0.78, 1.35, 14);
        pegGeo.translate(0, 0.68, 0);
        const capGeo = new THREE.TorusGeometry(0.72, 0.14, 8, 16);
        capGeo.rotateX(Math.PI / 2);
        capGeo.translate(0, 1.25, 0);
        const pegs = new THREE.InstancedMesh(pegGeo, new THREE.MeshStandardMaterial({ color: '#F43F5E', roughness: 0.3, metalness: 0.2 }), obsMats.length);
        const caps = new THREE.InstancedMesh(capGeo, new THREE.MeshBasicMaterial({ color: '#FDE047' }), obsMats.length);
        obsMats.forEach((mm, idx) => { pegs.setMatrixAt(idx, mm); caps.setMatrixAt(idx, mm); });
        pegs.frustumCulled = caps.frustumCulled = false;
        this.itemsGroup.add(pegs, caps);
      }
    }

    // Render glowing Turbo Boost Pads (>>> chevron strips flat on the road)
    if (this.boostPads.length > 0) {
      const boostTex = canvasTex(128, 64, (c) => {
        c.fillStyle = '#0B132B';
        c.fillRect(0, 0, 128, 64);
        c.strokeStyle = '#22D3EE';
        c.lineWidth = 4;
        c.strokeRect(2, 2, 124, 60);
        c.fillStyle = '#38BDF8';
        for (let k = 0; k < 3; k++) {
          const ox = 16 + k * 34;
          c.beginPath();
          c.moveTo(ox, 10);
          c.lineTo(ox + 22, 32);
          c.lineTo(ox, 54);
          c.lineTo(ox + 12, 54);
          c.lineTo(ox + 34, 32);
          c.lineTo(ox + 12, 10);
          c.closePath();
          c.fill();
        }
      });
      boostTex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      const padGeo = new THREE.PlaneGeometry(4.4, 2.2);
      padGeo.rotateX(-Math.PI / 2);
      const pads = new THREE.InstancedMesh(
        padGeo,
        new THREE.MeshBasicMaterial({ map: boostTex }),
        this.boostPads.length
      );
      this.boostPads.forEach((pad, idx) => {
        const u = Math.max(0, Math.min(1, this.startU + pad.dist / this.length));
        this.sample(u, pad.lat, _p, _t, _r);
        _u.crossVectors(_r, _t).normalize();
        _m.makeBasis(_t, _u, _r);
        _d.position.copy(_p).addScaledVector(_u, 0.08);
        _d.quaternion.setFromRotationMatrix(_m);
        _d.scale.setScalar(1);
        _d.updateMatrix();
        pads.setMatrixAt(idx, _d.matrix);
      });
      pads.frustumCulled = false;
      this.itemsGroup.add(pads);
    }
  }

  // ---- track sampling -------------------------------------------------------
  private buildTrack(): void {
    const layout = LAYOUTS[this.layoutIndex % LAYOUTS.length];
    const marbles = this.theme === 'marbles';
    const pts = layout.map(
      ([x, z], i) =>
        new THREE.Vector3(x, marbles ? -(i / (layout.length - 1)) * 36 + Math.sin(i * 1.3) * 1.2 : 0, z)
    );
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    this.length = curve.getLength();
    this.N = Math.min(1000, Math.max(200, Math.round(this.length / 0.75)));
    const sp = curve.getSpacedPoints(this.N);
    const N = this.N;
    this.posT = new Float32Array((N + 1) * 3);
    this.tanT = new Float32Array((N + 1) * 3);
    this.rightT = new Float32Array((N + 1) * 3);
    this.bbox.makeEmpty();
    this.sampleXZ = [];
    for (let i = 0; i <= N; i++) {
      const a = sp[Math.max(0, i - 1)];
      const b = sp[Math.min(N, i + 1)];
      _t.subVectors(b, a).normalize();
      _r.set(-_t.z, 0, _t.x);
      if (_r.lengthSq() < 1e-6) _r.set(0, 0, 1);
      _r.normalize();
      this.posT.set([sp[i].x, sp[i].y, sp[i].z], i * 3);
      this.tanT.set([_t.x, _t.y, _t.z], i * 3);
      this.rightT.set([_r.x, _r.y, _r.z], i * 3);
      this.bbox.expandByPoint(sp[i]);
      if (i % 8 === 0) this.sampleXZ.push(sp[i].x, sp[i].z);
    }
    this.startU = RUN_IN / this.length;
    this.finishU = 1 - RUN_OUT / this.length;
    this.spanM = (this.finishU - this.startU) * this.length;
  }

  /** Samples centre-line (+ lateral offset). Writes position and tangent and right vectors. */
  private sample(u: number, lat: number, p: THREE.Vector3, t?: THREE.Vector3, r?: THREE.Vector3): void {
    const f = Math.min(this.N - 1e-6, Math.max(0, u * this.N));
    const i = Math.floor(f);
    const k = f - i;
    const a = i * 3;
    const b = a + 3;
    const P = this.posT;
    const T = this.tanT;
    const R = this.rightT;
    const rx = R[a] + (R[b] - R[a]) * k;
    const ry = R[a + 1] + (R[b + 1] - R[a + 1]) * k;
    const rz = R[a + 2] + (R[b + 2] - R[a + 2]) * k;
    p.set(
      P[a] + (P[b] - P[a]) * k + rx * lat,
      P[a + 1] + (P[b + 1] - P[a + 1]) * k + ry * lat,
      P[a + 2] + (P[b + 2] - P[a + 2]) * k + rz * lat
    );
    t?.set(
      T[a] + (T[b] - T[a]) * k,
      T[a + 1] + (T[b + 1] - T[a + 1]) * k,
      T[a + 2] + (T[b + 2] - T[a + 2]) * k
    ).normalize();
    r?.set(rx, ry, rz).normalize();
  }

  private distToTrack(x: number, z: number): number {
    let best = Infinity;
    const s = this.sampleXZ;
    for (let i = 0; i < s.length; i += 2) {
      const dx = s[i] - x;
      const dz = s[i + 1] - z;
      const d = dx * dx + dz * dz;
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  }

  // ---- track mesh -----------------------------------------------------------
  private quadStrip(
    offA: number,
    offB: number,
    yOff: number,
    colorOf: (seg: number) => THREE.Color | null,
    vertical = 0
  ): THREE.BufferGeometry {
    const pos: number[] = [];
    const col: number[] = [];
    const N = this.N;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const ra = new THREE.Vector3();
    const rb = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      const c = colorOf(i);
      if (!c) continue;
      this.sample(i / N, 0, a, undefined, ra);
      this.sample((i + 1) / N, 0, b, undefined, rb);
      const L0 = new THREE.Vector3().copy(a).addScaledVector(ra, offA);
      const R0 = new THREE.Vector3().copy(a).addScaledVector(ra, offB);
      const L1 = new THREE.Vector3().copy(b).addScaledVector(rb, offA);
      const R1 = new THREE.Vector3().copy(b).addScaledVector(rb, offB);
      if (vertical > 0) {
        // vertical wall at offset offA: bottom edge L, top edge raised
        L0.y += yOff; L1.y += yOff;
        R0.copy(L0); R0.y += vertical;
        R1.copy(L1); R1.y += vertical;
        // wall faces inwards/outwards: both sides rendered via DoubleSide material
      } else {
        L0.y += yOff; R0.y += yOff; L1.y += yOff; R1.y += yOff;
      }
      pos.push(L0.x, L0.y, L0.z, R1.x, R1.y, R1.z, L1.x, L1.y, L1.z);
      pos.push(L0.x, L0.y, L0.z, R0.x, R0.y, R0.z, R1.x, R1.y, R1.z);
      for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }

  private addTrackMeshes(pal: TrackPalette, withWalls: boolean): void {
    const segLen = this.length / this.N;
    const road = new THREE.Color(pal.road);
    const curbA = new THREE.Color(pal.curbA);
    const curbB = new THREE.Color(pal.curbB);
    const line = new THREE.Color(pal.line);
    const half = ROAD_W / 2;
    const stdMat = (rough = 0.85, metal = 0.05) =>
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal });

    const roadMesh = new THREE.Mesh(
      this.quadStrip(-half, half, 0, () => road),
      stdMat(pal.glossyWater ? 0.16 : 0.9, pal.glossyWater ? 0.28 : 0.05)
    );
    this.world.add(roadMesh);
    const dash = this.quadStrip(-0.16, 0.16, 0.03, (i) =>
      Math.floor((i * segLen) / (pal.glossyWater ? 5.2 : 3.2)) % 2 === 0 ? line : null
    );
    this.world.add(new THREE.Mesh(dash, stdMat(pal.glossyWater ? 0.2 : 0.7)));
    for (const side of [-1, 1]) {
      const a = side < 0 ? -half - 1.3 : half;
      const b = side < 0 ? -half : half + 1.3;
      const curb = this.quadStrip(a, b, 0.04, (i) => (Math.floor((i * segLen) / 3) % 2 === 0 ? curbA : curbB));
      this.world.add(new THREE.Mesh(curb, stdMat(0.6)));
      if (withWalls) {
        const wall = this.quadStrip(side * (half + 1.3), 0, 0, () => curbA, 1.5);
        this.world.add(
          new THREE.Mesh(
            wall,
            new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide })
          )
        );
      }
    }
    // Start / finish checker strips + gantries
    const checker = canvasTex(128, 32, (c) => {
      for (let y = 0; y < 4; y++)
        for (let x = 0; x < 16; x++) {
          c.fillStyle = (x + y) % 2 ? '#111' : '#fff';
          c.fillRect(x * 8, y * 8, 8, 8);
        }
    });
    checker.repeat.set(1, 1);
    checker.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    for (const [u, tint] of [[this.startU, '#44ff88'], [this.finishU, '#ffffff']] as [number, string][]) {
      const g = new THREE.Group();
      this.sample(u, 0, _p, _t, _r);
      _u.crossVectors(_r, _t).normalize();
      _m.makeBasis(_t, _u, _r);
      g.quaternion.setFromRotationMatrix(_m);
      g.position.copy(_p);
      const stripGeo = new THREE.PlaneGeometry(ROAD_W, 3.6);
      stripGeo.rotateX(-Math.PI / 2);
      stripGeo.rotateY(Math.PI / 2);
      const strip = new THREE.Mesh(
        stripGeo,
        new THREE.MeshBasicMaterial({ map: checker })
      );
      strip.position.y = 0.07;
      g.add(strip);
      const postMat = new THREE.MeshStandardMaterial({ color: '#2a2a35', roughness: 0.5, metalness: 0.4 });
      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.8, 9, 0.8), postMat);
        post.position.set(0, 4.5, s * (half + 1.8));
        g.add(post);
      }
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 1.6, ROAD_W + 4.4),
        new THREE.MeshStandardMaterial({ color: '#15151c', emissive: new THREE.Color(tint), emissiveIntensity: 0.55, roughness: 0.4 })
      );
      beam.position.set(0, 9, 0);
      g.add(beam);
      this.world.add(g);
    }
  }

  // ---- scenery ----------------------------------------------------------------
  private scatter(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    count: number,
    minDist: number,
    spread: number,
    place: (x: number, z: number, d: THREE.Object3D, c: THREE.Color) => void
  ): THREE.InstancedMesh {
    const size = new THREE.Vector3();
    this.bbox.getSize(size);
    const cx = (this.bbox.min.x + this.bbox.max.x) / 2;
    const cz = (this.bbox.min.z + this.bbox.max.z) / 2;
    const mats: THREE.Matrix4[] = [];
    const cols: THREE.Color[] = [];
    let tries = 0;
    while (mats.length < count && tries < count * 14) {
      tries++;
      const x = cx + (secureRandom() - 0.5) * (size.x + spread * 2);
      const z = cz + (secureRandom() - 0.5) * (size.z + spread * 2);
      if (this.distToTrack(x, z) < minDist) continue;
      _d.position.set(x, 0, z);
      _d.rotation.set(0, 0, 0);
      _d.scale.set(1, 1, 1);
      const c = new THREE.Color('#ffffff');
      place(x, z, _d, c);
      _d.updateMatrix();
      mats.push(_d.matrix.clone());
      cols.push(c);
    }
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, mats.length));
    mesh.count = mats.length;
    mats.forEach((mm, i) => {
      mesh.setMatrixAt(i, mm);
      mesh.setColorAt(i, cols[i]);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    this.world.add(mesh);
    return mesh;
  }

  private along(
    every: number,
    cb: (u: number, p: THREE.Vector3, t: THREE.Vector3, r: THREE.Vector3) => void
  ): void {
    const steps = Math.floor(this.length / every);
    for (let i = 1; i < steps; i++) {
      this.sample(i / steps, 0, _p, _t, _r);
      cb(i / steps, _p, _t, _r);
    }
  }

  private skyAndGround(sky: string, fog: string | null, ground: string | null, groundY: number): void {
    this.scene.background = new THREE.Color(sky);
    this.scene.fog = fog ? new THREE.Fog(fog, 90, 520) : null;
    if (ground) {
      const size = new THREE.Vector3();
      this.bbox.getSize(size);
      const g = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.max(size.x, size.z) + 1400, Math.max(size.x, size.z) + 1400),
        new THREE.MeshStandardMaterial({ color: ground, roughness: 0.95, metalness: 0 })
      );
      g.rotation.x = -Math.PI / 2;
      g.position.set((this.bbox.min.x + this.bbox.max.x) / 2, groundY, (this.bbox.min.z + this.bbox.max.z) / 2);
      this.world.add(g);
    }
  }

  private stars(count: number, radius: number, color = '#ffffff'): void {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const th = secureRandom() * Math.PI * 2;
      const ph = Math.acos(2 * secureRandom() - 1);
      arr[i * 3] = radius * Math.sin(ph) * Math.cos(th);
      arr[i * 3 + 1] = Math.abs(radius * Math.cos(ph)) * 0.8 + 30;
      arr[i * 3 + 2] = radius * Math.sin(ph) * Math.sin(th);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color, size: 2.2, sizeAttenuation: false, fog: false }));
    pts.position.set((this.bbox.min.x + this.bbox.max.x) / 2, 0, (this.bbox.min.z + this.bbox.max.z) / 2);
    this.world.add(pts);
  }

  private buildScenery(): void {
    const sc = this.scenery;
    const pal = TRACK_PALETTES[sc];
    const rnd = secureRandom;
    const hemi = new THREE.HemisphereLight('#ffffff', '#444466', 0.9);
    this.world.add(hemi);
    const sun = new THREE.DirectionalLight('#fff3dc', 1.6);
    sun.position.set(80, 140, 60);
    this.world.add(sun);

    const center = new THREE.Vector3();
    this.bbox.getCenter(center);
    const minY = this.bbox.min.y;

    if (sc === 'city') {
      hemi.color.set('#9fb4ff');
      hemi.intensity = 0.55;
      sun.color.set('#9fb4ff');
      sun.intensity = 0.7;
      this.skyAndGround('#080c24', '#0a0f2e', '#11131c', -0.05);
      const winTex = canvasTex(64, 128, (c) => {
        c.fillStyle = '#1a1f38';
        c.fillRect(0, 0, 64, 128);
        for (let y = 4; y < 124; y += 10)
          for (let x = 4; x < 60; x += 10) {
            const lit = Math.random() > 0.45;
            c.fillStyle = lit ? (Math.random() > 0.7 ? '#7fd6ff' : '#ffd27a') : '#232845';
            c.fillRect(x, y, 6, 6);
          }
      });
      const box = new THREE.BoxGeometry(1, 1, 1);
      box.translate(0, 0.5, 0);
      this.scatter(
        box,
        new THREE.MeshStandardMaterial({
          map: winTex,
          emissiveMap: winTex,
          emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: 0.9,
          roughness: 0.7,
        }),
        280,
        16,
        120,
        (x, z, d, c) => {
          const w = 7 + rnd() * 10;
          const h = 14 + Math.pow(rnd(), 2) * 70;
          d.scale.set(w, h, 7 + rnd() * 10);
          d.rotation.y = rnd() < 0.3 ? rnd() * 0.5 : 0;
          c.setHSL(0.58 + rnd() * 0.15, 0.25, 0.55 + rnd() * 0.3);
        }
      );
      this.lamps(0xffe9b0);
      const moon = new THREE.Mesh(new THREE.SphereGeometry(22, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff6dc', fog: false }));
      moon.position.set(center.x - 260, 190, center.z - 420);
      this.world.add(moon);
      this.stars(600, 800);
    } else if (sc === 'desert') {
      hemi.color.set('#ffe2b0');
      hemi.groundColor.set('#a8693a');
      this.skyAndGround('#f2b56b', '#f4c58f', '#d7a05e', -0.05);
      const mesa = new THREE.CylinderGeometry(0.8, 1.1, 1, 10);
      mesa.translate(0, 0.5, 0);
      this.scatter(mesa, new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), 34, 34, 200, (x, z, d, c) => {
        d.scale.set(16 + rnd() * 24, 12 + rnd() * 34, 16 + rnd() * 24);
        c.setHSL(0.04 + rnd() * 0.03, 0.55, 0.38 + rnd() * 0.12);
      });
      const rock = new THREE.DodecahedronGeometry(1, 0);
      this.scatter(rock, new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), 170, 12, 120, (x, z, d, c) => {
        const s = 0.8 + rnd() * 3.2;
        d.scale.set(s * 1.3, s, s);
        d.position.y = s * 0.4;
        d.rotation.y = rnd() * 6;
        c.setHSL(0.07, 0.25, 0.35 + rnd() * 0.2);
      });
      const trunk = new THREE.CapsuleGeometry(0.55, 3.4, 4, 8);
      trunk.translate(0, 2.3, 0);
      this.scatter(trunk, new THREE.MeshStandardMaterial({ color: '#4f8a3c', roughness: 0.9 }), 100, 11, 110, (x, z, d, c) => {
        const s = 0.8 + rnd() * 1.1;
        d.scale.set(s, s, s);
        c.set('#ffffff').offsetHSL(0, 0, -rnd() * 0.15);
      });
      const sunBall = new THREE.Mesh(new THREE.SphereGeometry(46, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff0b0', fog: false }));
      sunBall.position.set(center.x + 120, 90, center.z - 560);
      this.world.add(sunBall);
    } else if (sc === 'neon') {
      hemi.color.set('#8a6bff');
      hemi.groundColor.set('#ff2bd6');
      hemi.intensity = 0.7;
      this.skyAndGround('#07021a', '#0a0322', null, 0);
      const grid = canvasTex(256, 256, (c) => {
        c.fillStyle = '#0a0420';
        c.fillRect(0, 0, 256, 256);
        c.strokeStyle = '#ff2bd6';
        c.lineWidth = 3;
        c.strokeRect(0, 0, 256, 256);
        c.strokeStyle = '#3a1a7a';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(128, 0); c.lineTo(128, 256); c.moveTo(0, 128); c.lineTo(256, 128);
        c.stroke();
      });
      grid.repeat.set(90, 90);
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), new THREE.MeshBasicMaterial({ map: grid }));
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(center.x, -0.06, center.z);
      this.world.add(ground);
      const neonCols = ['#00f0ff', '#ff2bd6', '#ffe600', '#7b5bff'];
      const box = new THREE.BoxGeometry(1, 1, 1);
      box.translate(0, 0.5, 0);
      this.scatter(box, new THREE.MeshBasicMaterial({ fog: true }), 150, 16, 110, (x, z, d, c) => {
        d.scale.set(2 + rnd() * 4, 10 + rnd() * 60, 2 + rnd() * 4);
        c.set(neonCols[Math.floor(rnd() * neonCols.length)]);
      });
      const arc = new THREE.TorusGeometry(ROAD_W / 2 + 2.6, 0.38, 8, 40, Math.PI);
      let n = 0;
      const arcMesh: THREE.Matrix4[] = [];
      const arcCol: THREE.Color[] = [];
      this.along(38, (u, p, t) => {
        _u.set(0, 1, 0);
        _x.crossVectors(_u, t).normalize();
        _m.makeBasis(_x, _u, t.clone());
        _m.setPosition(p.x, p.y, p.z);
        arcMesh.push(_m.clone());
        arcCol.push(new THREE.Color(neonCols[n++ % neonCols.length]));
      });
      const arcs = new THREE.InstancedMesh(arc, new THREE.MeshBasicMaterial(), Math.max(1, arcMesh.length));
      arcMesh.forEach((mm, i) => { arcs.setMatrixAt(i, mm); arcs.setColorAt(i, arcCol[i]); });
      arcs.frustumCulled = false;
      this.world.add(arcs);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(90, 40), new THREE.MeshBasicMaterial({ color: '#ff4fa3', fog: false }));
      disc.position.set(center.x, 80, center.z - 620);
      this.world.add(disc);
      this.stars(500, 800, '#bfa8ff');
    } else if (sc === 'candy') {
      hemi.color.set('#fff0fb');
      hemi.groundColor.set('#ffd1ec');
      hemi.intensity = 1.05;
      const gy = minY - 14;
      this.skyAndGround('#ffd1ec', '#ffe3f4', '#fff1bd', gy);
      const stick = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
      stick.translate(0, 0.5, 0);
      const heads: { x: number; y: number; z: number; r: number; c: THREE.Color }[] = [];
      this.scatter(stick, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 }), 80, 22, 130, (x, z, d) => {
        const h = 18 + rnd() * 34;
        d.scale.set(1.2, h, 1.2);
        d.position.y = gy;
        const c = new THREE.Color().setHSL(rnd(), 0.8, 0.65);
        heads.push({ x, y: gy + h, z, r: 5 + rnd() * 5, c });
      });
      const head = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshStandardMaterial({ roughness: 0.3 }), Math.max(1, heads.length));
      heads.forEach((h, i) => {
        _d.position.set(h.x, h.y, h.z);
        _d.scale.setScalar(h.r);
        _d.rotation.set(0, 0, 0);
        _d.updateMatrix();
        head.setMatrixAt(i, _d.matrix);
        head.setColorAt(i, h.c);
      });
      head.frustumCulled = false;
      this.world.add(head);
      this.scatter(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshStandardMaterial({ roughness: 0.35 }), 130, 18, 140, (x, z, d, c) => {
        const s = 3 + rnd() * 7;
        d.scale.set(s, s * 0.75, s);
        d.position.y = gy;
        c.setHSL(rnd(), 0.75, 0.62);
      });
      this.scatter(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }), 40, 0, 260, (x, z, d) => {
        d.position.y = 70 + rnd() * 80;
        d.scale.set(14 + rnd() * 18, 6 + rnd() * 6, 10 + rnd() * 10);
      });
    } else if (sc === 'space') {
      // space
      hemi.color.set('#9fb4ff');
      hemi.groundColor.set('#201040');
      hemi.intensity = 0.8;
      this.skyAndGround('#02030a', null, null, 0);
      this.stars(1800, 900);
      const planetCols = ['#ff7b54', '#5ac8fa', '#c9a0ff', '#ffd166', '#7bd88f'];
      for (let i = 0; i < 6; i++) {
        const pl = new THREE.Mesh(
          new THREE.SphereGeometry(30 + rnd() * 60, 28, 18),
          new THREE.MeshStandardMaterial({ color: planetCols[i % planetCols.length], roughness: 0.85 })
        );
        const ang = rnd() * Math.PI * 2;
        const dist = 300 + rnd() * 260;
        pl.position.set(center.x + Math.cos(ang) * dist, minY + (rnd() - 0.3) * 160, center.z + Math.sin(ang) * dist);
        this.world.add(pl);
        if (i === 1) {
          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(((pl.geometry as THREE.SphereGeometry).parameters.radius) * 1.7, 3, 2, 60),
            new THREE.MeshStandardMaterial({ color: '#e6d9ff', roughness: 0.6 })
          );
          ring.position.copy(pl.position);
          ring.rotation.x = Math.PI / 2.3;
          this.world.add(ring);
        }
      }
      this.scatter(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), 130, 18, 130, (x, z, d, c) => {
        const s = 1.5 + rnd() * 6;
        d.scale.set(s, s * 0.8, s);
        d.position.y = minY + (rnd() - 0.4) * 80;
        d.rotation.set(rnd() * 6, rnd() * 6, 0);
        c.setHSL(0.65, 0.12, 0.3 + rnd() * 0.2);
      });
    } else if (sc === 'alpine' || sc === 'aurora') {
      const isAurora = sc === 'aurora';
      hemi.color.set(isAurora ? '#86efac' : '#c7ddff');
      hemi.groundColor.set('#2c3e50');
      hemi.intensity = isAurora ? 0.75 : 0.85;
      sun.color.set(isAurora ? '#a5f3fc' : '#ffe8c2');
      sun.intensity = isAurora ? 0.95 : 1.25;
      this.skyAndGround(isAurora ? '#061024' : '#112240', isAurora ? '#0b1c36' : '#1b3158', '#dbe7f3', -0.08);
      // Snow-dusted evergreen pines
      const trunk = new THREE.CylinderGeometry(0.35, 0.5, 2.6, 6);
      trunk.translate(0, 1.3, 0);
      const bough = new THREE.ConeGeometry(2.6, 7.2, 8);
      bough.translate(0, 5.4, 0);
      const snowCap = new THREE.ConeGeometry(1.7, 3.8, 8);
      snowCap.translate(0, 7.4, 0);
      const treePositions: { x: number; z: number; s: number }[] = [];
      this.scatter(trunk, new THREE.MeshStandardMaterial({ color: '#5c3d2e', roughness: 0.95 }), 220, 13, 140, (x, z, d) => {
        const s = 0.7 + rnd() * 1.1;
        d.scale.setScalar(s);
        treePositions.push({ x, z, s });
      });
      const boughs = new THREE.InstancedMesh(bough, new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.88 }), Math.max(1, treePositions.length));
      const caps = new THREE.InstancedMesh(snowCap, new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.7 }), Math.max(1, treePositions.length));
      treePositions.forEach((tp, i) => {
        _d.position.set(tp.x, 0, tp.z);
        _d.rotation.set(0, 0, 0);
        _d.scale.setScalar(tp.s);
        _d.updateMatrix();
        boughs.setMatrixAt(i, _d.matrix);
        caps.setMatrixAt(i, _d.matrix);
      });
      boughs.frustumCulled = caps.frustumCulled = false;
      this.world.add(boughs, caps);
      // Cozy village cabins with warm glowing windows
      const cabin = new THREE.BoxGeometry(1, 1, 1);
      cabin.translate(0, 0.5, 0);
      this.scatter(cabin, new THREE.MeshStandardMaterial({ color: '#7c4a2d', roughness: 0.85 }), 36, 22, 130, (x, z, d, c) => {
        d.scale.set(6 + rnd() * 5, 4.5 + rnd() * 3, 5 + rnd() * 4);
        d.rotation.y = rnd() * Math.PI;
        c.setHSL(0.06 + rnd() * 0.04, 0.35, 0.38 + rnd() * 0.14);
      });
      this.lamps(isAurora ? 0x67e8f9 : 0xffe4a0);
      this.stars(isAurora ? 1100 : 700, 820, isAurora ? '#a7f3d0' : '#ffffff');
      if (isAurora) {
        const ribbon = new THREE.Mesh(
          new THREE.TorusGeometry(260, 14, 6, 48, Math.PI * 0.9),
          new THREE.MeshBasicMaterial({ color: '#34d399', transparent: true, opacity: 0.32, fog: false })
        );
        ribbon.position.set(center.x, 120, center.z - 320);
        ribbon.rotation.set(0.25, 0.2, 0.1);
        this.world.add(ribbon);
      }
    } else {
      // river or bayou (ducks)
      const isBayou = sc === 'bayou';
      hemi.color.set(isBayou ? '#fed7aa' : '#e0f2fe');
      hemi.groundColor.set(isBayou ? '#7c2d12' : '#3f6212');
      hemi.intensity = 1.0;
      sun.color.set(isBayou ? '#fdba74' : '#fffbeb');
      sun.intensity = 1.5;
      this.skyAndGround(isBayou ? '#ea580c' : '#7dd3fc', isBayou ? '#fb923c' : '#bae6fd', isBayou ? '#4d5d2b' : '#4d7c0f', -0.06);
      // Leafy trees along the winding riverbanks
      const trunk = new THREE.CylinderGeometry(0.4, 0.55, 3.2, 6);
      trunk.translate(0, 1.6, 0);
      const canopy = new THREE.DodecahedronGeometry(2.8, 1);
      canopy.translate(0, 5.2, 0);
      const treePos: { x: number; z: number; s: number; c: THREE.Color }[] = [];
      this.scatter(trunk, new THREE.MeshStandardMaterial({ color: '#6b4423', roughness: 0.92 }), 190, 13, 140, (x, z, d) => {
        const s = 0.75 + rnd() * 1.1;
        d.scale.setScalar(s);
        const col = new THREE.Color().setHSL(isBayou ? 0.08 + rnd() * 0.08 : 0.26 + rnd() * 0.08, 0.55, 0.36 + rnd() * 0.14);
        treePos.push({ x, z, s, c: col });
      });
      const canopies = new THREE.InstancedMesh(canopy, new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true }), Math.max(1, treePos.length));
      treePos.forEach((tp, i) => {
        _d.position.set(tp.x, 0, tp.z);
        _d.rotation.set(0, 0, 0);
        _d.scale.setScalar(tp.s);
        _d.updateMatrix();
        canopies.setMatrixAt(i, _d.matrix);
        canopies.setColorAt(i, tp.c);
      });
      canopies.frustumCulled = false;
      this.world.add(canopies);
      // Riverbank boulders
      this.scatter(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), 120, 11, 100, (x, z, d, c) => {
        const s = 0.7 + rnd() * 2.2;
        d.scale.set(s * 1.2, s * 0.75, s);
        d.position.y = s * 0.3;
        c.setHSL(0.1, 0.08, 0.42 + rnd() * 0.18);
      });
      const sunDisc = new THREE.Mesh(
        new THREE.SphereGeometry(38, 24, 16),
        new THREE.MeshBasicMaterial({ color: isBayou ? '#fde047' : '#fff7d6', fog: false })
      );
      sunDisc.position.set(center.x + 140, isBayou ? 72 : 160, center.z - 520);
      this.world.add(sunDisc);
    }

    this.addTrackMeshes(pal, this.theme === 'marbles' || this.theme === 'ducks');
  }

  private lamps(headColor: number): void {
    const pole = new THREE.CylinderGeometry(0.12, 0.16, 5.2, 6);
    pole.translate(0, 2.6, 0);
    const head = new THREE.SphereGeometry(0.42, 8, 6);
    const mats: THREE.Matrix4[] = [];
    const headMats: THREE.Matrix4[] = [];
    this.along(13, (u, p, t, r) => {
      for (const s of [-1, 1]) {
        _m.makeTranslation(p.x + r.x * s * (ROAD_W / 2 + 2.8), p.y, p.z + r.z * s * (ROAD_W / 2 + 2.8));
        mats.push(_m.clone());
        _m.makeTranslation(p.x + r.x * s * (ROAD_W / 2 + 2.8), p.y + 5.3, p.z + r.z * s * (ROAD_W / 2 + 2.8));
        headMats.push(_m.clone());
      }
    });
    const poles = new THREE.InstancedMesh(pole, new THREE.MeshStandardMaterial({ color: '#30323f', roughness: 0.6 }), Math.max(1, mats.length));
    const heads = new THREE.InstancedMesh(head, new THREE.MeshBasicMaterial({ color: headColor }), Math.max(1, mats.length));
    mats.forEach((mm, i) => { poles.setMatrixAt(i, mm); heads.setMatrixAt(i, headMats[i]); });
    poles.frustumCulled = heads.frustumCulled = false;
    this.world.add(poles, heads);
  }

  // ---- racers -------------------------------------------------------------------
  private racerScale(): number {
    const n = this.participants.length;
    return Math.max(0.42, Math.min(1.05, 1.15 - n * 0.012));
  }

  private buildRacers(): void {
    this.disposeGroup(this.racersGroup);
    this.meshes = {};
    const n = this.participants.length;
    const sc = this.racerScale();
    const marbles = this.theme === 'marbles';
    const colsAcross = Math.max(3, Math.floor((ROAD_W - 2.6) / (1.5 * sc)));
    const rows = Math.ceil(n / colsAcross);
    const rowGap = Math.min(3.2 * sc + 0.6, (RUN_IN - 6) / Math.max(1, rows));

    this.sims = this.participants.map((p, idx) => {
      const hex = getSegmentColor(p, idx, this.config.paletteId);
      const col = idx % colsAcross;
      const row = Math.floor(idx / colsAcross);
      const laneStep = (HALF_LIMIT * 2) / Math.max(1, colsAcross - 1);
      const lane = colsAcross === 1 ? 0 : -HALF_LIMIT + col * laneStep;
      return {
        participant: p,
        colorHex: hex,
        color: new THREE.Color(hex),
        gridDist: -(row * rowGap + 2.5 + (col % 2) * 0.9),
        gridLane: lane,
        targetLane: lane,
        cruiseMult: 1,
        laneTimer: 1,
        boostTimer: 0,
        hitTimer: 0,
        lastHitIdx: -1,
        lastPadIdx: -1,
        finishRank: 0,
        dist: 0,
        lat: lane,
        speed: 0,
        latSpeed: 0,
        yaw: 0,
        roll: 0,
        pitch: 0,
        x: 0, y: 0, z: 0,
        travelled: secureRandom() * 6,
      } as Sim;
    });
    for (const s of this.sims) {
      s.dist = s.gridDist;
      s.lat = s.gridLane;
    }
    if (n === 0) return;

    const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, count: number, key: string, tinted: boolean) => {
      const m = new THREE.InstancedMesh(geo, mat, count);
      m.frustumCulled = false;
      if (tinted) this.sims.forEach((s, i) => m.setColorAt(i, s.color));
      this.meshes[key] = m;
      this.racersGroup.add(m);
      return m;
    };
    if (this.theme === 'cars') {
      const body = new THREE.BoxGeometry(2.3, 0.55, 1.15);
      body.translate(0, 0.5, 0);
      const cabin = new THREE.BoxGeometry(1.15, 0.45, 0.95);
      cabin.translate(-0.1, 1.0, 0);
      const wheel = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 12);
      wheel.rotateX(Math.PI / 2);
      mk(body, new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.55 }), n, 'body', true);
      mk(cabin, new THREE.MeshStandardMaterial({ color: '#10131c', roughness: 0.1, metalness: 0.8 }), n, 'cabin', false);
      mk(wheel, new THREE.MeshStandardMaterial({ color: '#0b0b0e', roughness: 0.9 }), n * 4, 'wheels', false);
    } else if (this.theme === 'marbles') {
      const r = 0.72;
      mk(new THREE.SphereGeometry(r, 24, 16), new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0.25 }), n, 'ball', true);
      mk(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), n * 3, 'spots', false);
    } else if (this.theme === 'reindeer') {
      const g = buildReindeerGeometries();
      mk(g.body, new THREE.MeshStandardMaterial({ color: '#8C583A', roughness: 0.78 }), n, 'body', false);
      mk(g.antlers, new THREE.MeshStandardMaterial({ color: '#E8D5B7', roughness: 0.65 }), n, 'antlers', false);
      mk(g.saddle, new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.15 }), n, 'saddle', true);
      mk(g.frontLegs, new THREE.MeshStandardMaterial({ color: '#6E4229', roughness: 0.82 }), n, 'frontLegs', false);
      mk(g.hindLegs, new THREE.MeshStandardMaterial({ color: '#6E4229', roughness: 0.82 }), n, 'hindLegs', false);
      mk(g.nose, new THREE.MeshStandardMaterial({ color: '#E11D48', emissive: '#9F1239', emissiveIntensity: 0.4, roughness: 0.3 }), n, 'nose', false);
    } else {
      const g = buildDuckGeometries();
      mk(g.body, new THREE.MeshStandardMaterial({ color: '#FFD13B', roughness: 0.28, metalness: 0.05 }), n, 'body', false);
      mk(g.bill, new THREE.MeshStandardMaterial({ color: '#F26B1D', roughness: 0.35 }), n, 'bill', false);
      mk(g.accent, new THREE.MeshStandardMaterial({ roughness: 0.35 }), n, 'accent', true);
      mk(g.eyes, new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.15 }), n, 'eyes', false);
      mk(g.wake, new THREE.MeshBasicMaterial({ color: '#E0F7FF', transparent: true, opacity: 0.55, side: THREE.DoubleSide }), n, 'wake', false);
    }
    this.writeMatrices();
  }

  /** Real physics step: drive acceleration, obstacle collisions, boost pads, and shared duration pacing */
  private stepPhysics(rawDt: number, elapsedMs: number): void {
    // Shared global paceScale keeps the race finishing right around the user's chosen duration
    // without ever artificially slowing down or speeding up one individual racer!
    const expectedProg = Math.min(1, elapsedMs / Math.max(1000, this.raceMs));
    const leaderProg = Math.max(0, this.leaderDist() / Math.max(1, this.spanM));
    const paceScale =
      expectedProg > 0.08
        ? THREE.MathUtils.clamp(1 + (expectedProg - leaderProg) * 2.2, 0.72, 1.45)
        : 1;
    const dt = Math.min(0.05, rawDt) * paceScale;
    const base = this.baseSpeed;
    const obsList = this.obstacles;
    const padList = this.boostPads;
    const n = this.sims.length;

    for (let i = 0; i < n; i++) {
      const s = this.sims[i];

      // Racers who already crossed the finish line coast smoothly to a stop in the run-out zone
      if (s.finishRank > 0) {
        s.speed = Math.max(0, s.speed - base * 1.6 * dt);
        s.latSpeed *= Math.max(0, 1 - 4 * dt);
        const coastDist = Math.min(this.spanM + RUN_OUT - 4, s.dist + s.speed * dt);
        s.travelled += Math.max(0, coastDist - s.dist);
        s.dist = coastDist;
        s.lat = THREE.MathUtils.clamp(s.lat + s.latSpeed * dt, -HALF_LIMIT, HALF_LIMIT);
        continue;
      }

      // Decay active timers
      if (s.boostTimer > 0) s.boostTimer = Math.max(0, s.boostTimer - dt);
      if (s.hitTimer > 0) s.hitTimer = Math.max(0, s.hitTimer - dt);

      // Periodically pick a new natural racing line (or steer toward a nearby boost pad)
      s.laneTimer -= dt;
      if (s.laneTimer <= 0) {
        s.laneTimer = 1.1 + secureRandom() * 1.6;
        s.targetLane = (secureRandom() * 2 - 1) * (HALF_LIMIT - 0.8);
        // Opportunistically aim for an upcoming boost pad if one is within reach
        for (let p = 0; p < padList.length; p++) {
          const pad = padList[p];
          const dd = pad.dist - s.dist;
          if (dd > 6 && dd < 34 && Math.abs(pad.lat - s.lat) < 4.5) {
            s.targetLane = pad.lat;
            break;
          }
        }
      }

      // Look ahead for obstacles: racers try to steer around them, but imperfect reaction means some still clip!
      let steerGoal = s.targetLane;
      for (let o = 0; o < obsList.length; o++) {
        const obs = obsList[o];
        const dd = obs.dist - s.dist;
        if (dd > 1.5 && dd < 13 && Math.abs(obs.lat - s.lat) < obs.radius + 1.15) {
          // Slight dodge bias toward the wider open side
          const dodgeDir = s.lat >= obs.lat ? 1 : -1;
          steerGoal = THREE.MathUtils.clamp(obs.lat + dodgeDir * 2.5, -HALF_LIMIT + 0.6, HALF_LIMIT - 0.6);
          break;
        }
      }

      // Lateral spring-damper steering physics
      const latAccel = (steerGoal - s.lat) * 4.8 - s.latSpeed * 3.6;
      s.latSpeed = THREE.MathUtils.clamp(s.latSpeed + latAccel * dt, -14, 14);
      s.lat += s.latSpeed * dt;

      // Curb / wall elastic bounce
      if (s.lat > HALF_LIMIT) {
        s.lat = HALF_LIMIT;
        s.latSpeed = -Math.abs(s.latSpeed) * 0.55;
      } else if (s.lat < -HALF_LIMIT) {
        s.lat = -HALF_LIMIT;
        s.latSpeed = Math.abs(s.latSpeed) * 0.55;
      }

      // Forward drive physics: smooth acceleration to cruiseSpeed (or boosted speed)
      const boostFactor = s.boostTimer > 0 ? 1.42 : 1.0;
      const targetSpeed = base * s.cruiseMult * boostFactor;
      const accelRate = s.speed < targetSpeed ? base * 1.9 : base * 1.4;
      const diff = targetSpeed - s.speed;
      const maxStep = accelRate * dt;
      s.speed += THREE.MathUtils.clamp(diff, -maxStep, maxStep);

      // Advance forward along track
      const delta = Math.max(0, s.speed * dt);
      s.dist += delta;
      s.travelled += delta;

      // Record exact crossing order as each racer passes the finish line
      if (s.dist >= this.spanM && s.finishRank === 0) {
        this.finishedOrder.push(s);
        s.finishRank = this.finishedOrder.length;
        // Brief celebratory chime when a placement crosses while waiting for more winners
        if (this.finishedOrder.length < Math.min(n, this.placementCount)) {
          holidayAudio.playSleighBellPulse(0.9);
        }
        continue;
      }

      // Check Turbo Boost Pad pickup
      for (let p = 0; p < padList.length; p++) {
        if (p === s.lastPadIdx) continue;
        const pad = padList[p];
        if (Math.abs(s.dist - pad.dist) < 2.4 && Math.abs(s.lat - pad.lat) < 1.55) {
          s.lastPadIdx = p;
          s.boostTimer = 1.15;
          s.speed = Math.max(s.speed, base * 1.44);
          break;
        }
      }

      // Check Obstacle collision -> visible momentum loss + lateral bounce + brief hop!
      for (let o = 0; o < obsList.length; o++) {
        if (o === s.lastHitIdx) continue;
        const obs = obsList[o];
        if (Math.abs(s.dist - obs.dist) < obs.radius + 0.85 && Math.abs(s.lat - obs.lat) < obs.radius + 0.8) {
          s.lastHitIdx = o;
          s.boostTimer = 0;
          s.speed *= 0.44;
          const deflect = s.lat >= obs.lat ? 1 : -1;
          s.latSpeed = deflect * 9.5;
          s.hitTimer = 0.45;
          break;
        }
      }
    }

    // Gentle racer-to-racer side nudging so packs battle cleanly without clipping
    if (n <= 80) {
      for (let i = 0; i < n; i++) {
        const a = this.sims[i];
        for (let j = i + 1; j < n; j++) {
          const b = this.sims[j];
          if (Math.abs(a.dist - b.dist) < 2.1) {
            const dLat = a.lat - b.lat;
            if (Math.abs(dLat) < 1.25) {
              const push = (1.25 - Math.abs(dLat)) * 6.5 * dt;
              const dir = dLat >= 0 ? 1 : -1;
              a.latSpeed += dir * push;
              b.latSpeed -= dir * push;
            }
          }
        }
      }
    }
  }

  private writeMatrices(timeSec = 0, dt = 0.016): void {
    const n = this.sims.length;
    if (n === 0) return;
    const theme = this.theme;
    const sc = this.racerScale() * (theme === 'reindeer' || theme === 'ducks' ? 1.25 : 1);
    const avgSpeed = this.spanM / Math.max(4, this.raceMs / 1000);
    const damp = 1 - Math.exp(-Math.max(0.004, dt) * 7.5);
    const du = 1.6 / Math.max(10, this.length);

    for (let i = 0; i < n; i++) {
      const s = this.sims[i];
      const u = Math.max(0, Math.min(1, this.startU + s.dist / this.length));
      this.sample(u, s.lat, _p, _t, _r);
      _u.crossVectors(_r, _t).normalize();
      _m.makeBasis(_t, _u, _r);

      // Compute local track curvature for aerodynamic corner banking
      this.sample(Math.max(0, u - du), 0, _vec, _tPrev);
      this.sample(Math.min(1, u + du), 0, _vec, _tNext);
      const curv = _tNext.sub(_tPrev).dot(_r);

      if (this.isRunning && theme !== 'marbles') {
        const targetYaw = THREE.MathUtils.clamp(
          Math.atan2(s.latSpeed, Math.max(10, s.speed)) * 0.9,
          -0.3,
          0.3
        );
        const targetRoll = THREE.MathUtils.clamp(-curv * 2.4 - targetYaw * 0.55, -0.22, 0.22);
        const targetPitch = THREE.MathUtils.clamp((s.speed - avgSpeed) * 0.006, -0.06, 0.08);
        s.yaw += (targetYaw - s.yaw) * damp;
        s.roll += (targetRoll - s.roll) * damp;
        s.pitch += (targetPitch - s.pitch) * damp;
      } else {
        s.yaw *= 1 - damp;
        s.roll *= 1 - damp;
        s.pitch *= 1 - damp;
      }

      const phase = this.isRunning ? s.travelled * 1.15 + i * 0.7 : timeSec * 2.4 + i * 0.7;
      const hitHop = s.hitTimer > 0 ? Math.sin((s.hitTimer / 0.45) * Math.PI) * 0.75 : 0;
      let lift = 0.02 + hitHop;
      if (theme === 'marbles') lift = 0.72 * sc + hitHop;
      else if (theme === 'reindeer') lift = (this.isRunning ? Math.abs(Math.sin(phase)) * 0.24 : 0) + hitHop;
      else if (theme === 'ducks') lift = 0.04 + Math.sin(phase) * (this.isRunning ? 0.09 : 0.05) + hitHop;
      _p.addScaledVector(_u, lift);
      s.x = _p.x; s.y = _p.y; s.z = _p.z;
      _d.position.copy(_p);
      _d.quaternion.setFromRotationMatrix(_m);
      if (theme !== 'marbles') {
        // Local frame: +X forward, +Y up, +Z right -> roll around X, yaw around Y, pitch around Z
        _aeroE.set(s.roll, -s.yaw, s.pitch, 'YXZ');
        _aeroQ.setFromEuler(_aeroE);
        _d.quaternion.multiply(_aeroQ);
      }
      _d.scale.setScalar(sc);
      _d.updateMatrix();
      if (theme === 'cars') {
        this.meshes.body.setMatrixAt(i, _d.matrix);
        this.meshes.cabin.setMatrixAt(i, _d.matrix);
        let k = 0;
        for (const wx of [0.75, -0.75]) {
          for (const wz of [0.56, -0.56]) {
            _m2.makeTranslation(wx, 0.34, wz);
            _m2.premultiply(_d.matrix);
            this.meshes.wheels.setMatrixAt(i * 4 + k++, _m2);
          }
        }
      } else if (theme === 'marbles') {
        // rolling ball: rotate around the lateral (local z) axis by distance travelled
        const ang = -s.travelled / (0.72 * sc);
        this.meshes.ball.setMatrixAt(i, _d.matrix);
        for (let k = 0; k < 3; k++) {
          const a = ang + (k * Math.PI * 2) / 3;
          _m2.makeTranslation(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0);
          _m2.premultiply(_d.matrix);
          this.meshes.spots.setMatrixAt(i * 3 + k, _m2);
        }
      } else if (theme === 'reindeer') {
        this.meshes.body.setMatrixAt(i, _d.matrix);
        this.meshes.antlers.setMatrixAt(i, _d.matrix);
        this.meshes.saddle.setMatrixAt(i, _d.matrix);
        this.meshes.nose.setMatrixAt(i, _d.matrix);
        const frontSwing = this.isRunning ? Math.sin(phase) * 0.58 : 0;
        const hindSwing = this.isRunning ? Math.sin(phase + Math.PI * 0.88) * 0.6 : 0;
        _m2.makeRotationZ(frontSwing);
        _m2.setPosition(0.32, 0.52, 0);
        _m2.premultiply(_d.matrix);
        this.meshes.frontLegs.setMatrixAt(i, _m2);
        _m2.makeRotationZ(hindSwing);
        _m2.setPosition(-0.34, 0.52, 0);
        _m2.premultiply(_d.matrix);
        this.meshes.hindLegs.setMatrixAt(i, _m2);
      } else {
        this.meshes.body.setMatrixAt(i, _d.matrix);
        this.meshes.bill.setMatrixAt(i, _d.matrix);
        this.meshes.accent.setMatrixAt(i, _d.matrix);
        this.meshes.eyes.setMatrixAt(i, _d.matrix);
        const wakeScale = 0.9 + 0.18 * Math.sin(phase * 1.4);
        _m2.makeScale(wakeScale, 1, wakeScale);
        _m2.setPosition(0, -lift + 0.05, 0);
        _m2.premultiply(_d.matrix);
        this.meshes.wake.setMatrixAt(i, _m2);
      }
    }
    for (const key of Object.keys(this.meshes)) {
      this.meshes[key].instanceMatrix.needsUpdate = true;
      const ic = this.meshes[key].instanceColor;
      if (ic) ic.needsUpdate = true;
    }
  }

  // ---- camera ---------------------------------------------------------------------
  private leaderDist(): number {
    let m = -Infinity;
    for (const s of this.sims) if (s.dist > m) m = s.dist;
    return Number.isFinite(m) ? m : 0;
  }

  private updateCamera(dt: number, timeSec: number): void {
    const targetWinners = Math.min(this.sims.length, Math.max(1, this.placementCount));
    const waitingForMore = this.isRunning && this.finishedOrder.length > 0 && this.finishedOrder.length < targetWinners;
    // While waiting for 2nd/3rd/... winners to cross, hold camera on the finish line so viewers see them cross!
    const lead = this.isRunning || this.isFinished ? this.leaderDist() : -12;
    const u = Math.max(0, Math.min(1, this.startU + lead / this.length));
    this.sample(u, 0, _p, _t, _r);
    const up = _u.set(0, 1, 0);
    const mode: RaceCameraMode = this.isFinished || waitingForMore ? 'finish' : this.cameraMode;
    const sway = Math.sin(timeSec * 0.3);
    if (mode === 'aerial') {
      const size = new THREE.Vector3();
      this.bbox.getSize(size);
      const ctr = new THREE.Vector3();
      this.bbox.getCenter(ctr);
      const h = Math.max(size.x * 0.62, size.z * 0.95, 120);
      _camPos.set(ctr.x, ctr.y + h, ctr.z + h * 0.22);
      _camLook.copy(ctr);
    } else if (mode === 'follow') {
      _camPos.copy(_p).addScaledVector(_t, -9).addScaledVector(up, 4.2).addScaledVector(_r, sway * 1.4);
      _camLook.copy(_p).addScaledVector(_t, 9);
    } else if (mode === 'finish') {
      this.sample(this.finishU, 0, _vec, _x);
      _camPos.copy(_vec).addScaledVector(_r.set(-_x.z, 0, _x.x), 13).addScaledVector(up, 4.5).addScaledVector(_x, 6);
      _camLook.copy(_vec).addScaledVector(_x, -10);
    } else {
      const back = this.isRunning ? 19 : 15;
      _camPos.copy(_p).addScaledVector(_t, -back).addScaledVector(up, this.isRunning ? 8.5 : 7).addScaledVector(_r, sway * (this.isRunning ? 2.5 : 5));
      _camLook.copy(_p).addScaledVector(_t, 11);
    }
    if (!this.camReady) {
      this.camera.position.copy(_camPos);
      _look.copy(_camLook);
      this.camReady = true;
    }
    const k = 1 - Math.exp(-dt * (mode === 'aerial' ? 2.2 : 3.4));
    this.camera.position.lerp(_camPos, k);
    _look.lerp(_camLook, k);
    this.camera.lookAt(_look);
  }

  private sortedSims(): Sim[] {
    return this.sims.slice().sort((a, b) => {
      if (a.finishRank > 0 && b.finishRank > 0) return a.finishRank - b.finishRank;
      if (a.finishRank > 0) return -1;
      if (b.finishRank > 0) return 1;
      return b.dist - a.dist;
    });
  }

  // ---- HUD --------------------------------------------------------------------------
  private emitHud(progressPct: number): void {
    const sorted = this.sortedSims();
    const tags: ProjectedLeaderTag[] = [];
    const lift = this.theme === 'marbles' ? 2.1 : 2.0;
    sorted.slice(0, 5).forEach((r, i) => {
      _vec.set(r.x, r.y + lift, r.z).project(this.camera);
      const sx = (_vec.x * 0.5 + 0.5) * this.vw;
      const sy = (-_vec.y * 0.5 + 0.5) * this.vh;
      const visible = _vec.z > -1 && _vec.z < 1 && sx > 24 && sx < this.vw - 24 && sy > 18 && sy < this.vh - 66;
      tags.push({
        id: r.participant.id,
        rank: i + 1,
        name: r.participant.name,
        department: r.participant.department,
        color: r.colorHex,
        x: sx,
        y: sy,
        visible,
      });
    });
    for (let i = 0; i < tags.length; i++) {
      if (!tags[i].visible) continue;
      for (let j = 0; j < i; j++) {
        if (!tags[j].visible) continue;
        if (Math.abs(tags[i].x - tags[j].x) < 145 && Math.abs(tags[i].y - tags[j].y) < 28) {
          tags[i].y = Math.max(20, tags[j].y - 30);
        }
      }
    }
    const step = this.sims.length > 180 ? Math.ceil(this.sims.length / 150) : 1;
    const dots: RaceFrameSnapshot['minimapDots'] = [];
    const leaderId = sorted[0]?.participant.id;
    const seen = new Set<string>();
    sorted.slice(0, 12).forEach((r) => {
      seen.add(r.participant.id);
      dots.push({ progress: Math.max(0, Math.min(1, r.dist / this.spanM)), laneNorm: (r.lat / HALF_LIMIT + 1) * 0.5, color: r.colorHex, isLeader: r.participant.id === leaderId });
    });
    for (let i = 0; i < this.sims.length; i += step) {
      const r = this.sims[i];
      if (seen.has(r.participant.id)) continue;
      dots.push({ progress: Math.max(0, Math.min(1, r.dist / this.spanM)), laneNorm: (r.lat / HALF_LIMIT + 1) * 0.5, color: r.colorHex, isLeader: false });
    }
    this.onFrameHud({
      progressPct,
      leaderTags: tags,
      top3: sorted.slice(0, 3).map((r) => ({ name: r.participant.name, department: r.participant.department })),
      minimapDots: dots,
      finishedCount: this.finishedOrder.length,
      targetWinners: Math.min(this.sims.length, Math.max(1, this.placementCount)),
    });
  }

  // ---- loop --------------------------------------------------------------------------
  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    if (!this.isRunning && this.lastRenderAt > 0 && now - this.lastRenderAt < 30) {
      this.frameId = requestAnimationFrame(this.tick);
      return;
    }
    this.lastRenderAt = now;
    if (this.isRunning && this.lastRaw > 0) this.adapt(now - this.lastRaw, now);
    this.lastRaw = this.isRunning ? now : 0;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    const timeSec = now / 1000;

    let progressPct = this.isFinished ? 100 : 0;
    if (this.isRunning) {
      const scaledDt = dt * this.speedMultiplier;
      this.simElapsedMs += scaledDt * 1000;
      this.stepPhysics(scaledDt, this.simElapsedMs);
      this.writeMatrices(timeSec, scaledDt);
      const maxP = Math.max(0, Math.min(1, this.leaderDist() / Math.max(1, this.spanM)));
      progressPct = Math.round(maxP * 100);
      if (now - this.lastBell >= (this.isPhotoFinish ? 260 : 380) && maxP < 0.97) {
        this.lastBell = now;
        holidayAudio.playSleighBellPulse(this.isPhotoFinish ? 0.8 : 0.5);
      }
      if (!this.isPhotoFinish && maxP >= 0.84) {
        this.isPhotoFinish = true;
        holidayAudio.playPhotoFinishCue();
        this.onPhotoFinishCb();
      }
      const targetWinners = Math.min(this.sims.length, Math.max(1, this.placementCount));
      const allWinnersCrossed = this.finishedOrder.length >= targetWinners;
      const maxElapsed = targetWinners > 1 ? this.raceMs * 1.75 : this.raceMs * 1.25;
      if (allWinnersCrossed || this.simElapsedMs >= maxElapsed) {
        this.isRunning = false;
        this.isFinished = true;
        this.emitHud(100);
        const ranking = this.sortedSims().map((s) => s.participant);
        this.winner = ranking[0] ?? null;
        this.onFinishedCb?.(ranking);
        if (this.winner) this.onWinnerCb(this.winner);
      }
    } else if (this.theme === 'ducks') {
      // Gentle water bobbing while waiting at the starting gate
      this.writeMatrices(timeSec);
    }
    this.updateCamera(dt, timeSec);
    this.renderer.render(this.scene, this.camera);

    const interval = this.isRunning ? 55 : 220;
    if (now - this.lastHudEmit >= interval) {
      this.lastHudEmit = now;
      this.emitHud(progressPct);
    }
    this.frameId = requestAnimationFrame(this.tick);
  };
}

// Unused-import guard for tree-shaken helper types
void _col;
