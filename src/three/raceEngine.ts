import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Participant, RaceCameraMode, RaceThemeType } from '../types/raffle';
import { holidayAudio } from '../utils/audio';
import { getSegmentColor, secureRandom, secureRandomInt } from '../utils/storage';
import {
  COURSE_HALF_WIDTH,
  COURSE_LENGTH,
  buildCometGeometries,
  buildDuckGeometries,
  buildReindeerGeometries,
  createCourseSurfaceTexture,
  createGrandClockTower,
  createRaceArch,
  createStreetLamp,
  createVillageHouse,
  createVillageMaterials,
  createWaterTexture,
  groundHeightAt,
} from './raceGeometry';

export interface ProjectedLeaderTag {
  id: string;
  rank: number;
  name: string;
  department: string;
  color: string;
  x: number; // px relative to viewport
  y: number; // px relative to viewport
  visible: boolean;
}

export interface RaceFrameSnapshot {
  progressPct: number;
  leaderTags: ProjectedLeaderTag[];
  top3: { name: string; department: string }[];
  minimapDots: { progress: number; laneNorm: number; color: string; isLeader: boolean }[];
  finishedCount?: number;
  targetWinners?: number;
}

export interface RaceEngineConfig {
  raceTheme: RaceThemeType;
  paletteId: string;
  primaryColor: string;
  goldColor: string;
  bgBase: string;
  bgMid: string;
  accentSoft: string;
  /** Backdrop style for curved-track themes (cars / marbles) */
  scenery?: string;
}

/** Common surface shared by the classic straight-course engine and the winding-track engine. */
export interface RaceEngineLike {
  setParticipants(p: Participant[]): void;
  updateConfig(c: RaceEngineConfig): void;
  setCameraMode(m: RaceCameraMode): void;
  startRace(durationSeconds: number): boolean;
  resetTrack(): void;
  resize(w: number, h: number): void;
  setQuality(m: RaceQualityMode): void;
  setPlacementCount(n: number): void;
  setSpeedMultiplier(mult: number): void;
  dispose(): void;
}

interface RacerSim {
  participant: Participant;
  colorHex: string;
  colorObj: THREE.Color;
  progress: number; // 0 -> 1
  baseLaneZ: number; // organic lane spread across [-6.2, 6.2]
  weaveAmp: number;
  weaveFreq: number;
  weavePhase: number;
  targetEnd: number;
  phase1: number;
  phase2: number;
  freq1: number;
  freq2: number;
  amp1: number;
  amp2: number;
  stridePhase: number;
  finishKick: number;
  scaleFactor: number;
  worldX: number;
  worldY: number;
  worldZ: number;
}

// Pre-allocated math helpers outside render loop (zero GC)
const _dummy = new THREE.Object3D();
const _legDummy = new THREE.Object3D();
const _vec3 = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _camCurrentLook = new THREE.Vector3(16, 1.5, 0);
const _tempColor = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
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

export type RaceQualityMode = 'auto' | 'high' | 'balanced' | 'low';

export class Race3DEngine implements RaceEngineLike {
  private onRaceFinishedCb?: (ranking: Participant[]) => void;
  public setPlacementCount(_n: number): void {}
  public setSpeedMultiplier(_mult: number): void {}
  private qualityMode: RaceQualityMode = 'auto';
  private maxPixelRatio = 2;
  private pixelRatio = 1;
  private frameEma = 16.7;
  private lastAdaptAt = 0;
  private lastDownAt = 0;
  private lastRenderAt = 0;
  private lastRawNow = 0;
  private container: HTMLDivElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envTexture: THREE.Texture | null = null;
  private isSoftwareGl: boolean;

  private keyLight!: THREE.DirectionalLight;
  private worldGroup = new THREE.Group();
  private racersGroup = new THREE.Group();
  private waterTex: THREE.CanvasTexture | null = null;

  // Dynamic racer InstancedMeshes (swapped when raceTheme or participant count changes)
  private instancedMeshes: Record<string, THREE.InstancedMesh> = {};
  private racerSims: RacerSim[] = [];

  private config: RaceEngineConfig;
  private cameraMode: RaceCameraMode = 'broadcast';
  private participants: Participant[] = [];

  // Race state machine
  private isRunning = false;
  private isPhotoFinish = false;
  private raceStartTime = 0;
  private raceDurationMs = 9000;
  private winnerParticipant: Participant | null = null;
  private lastBellTime = 0;

  // Callbacks
  private onFrameHud: (snap: RaceFrameSnapshot) => void;
  private onPhotoFinishCb: () => void;
  private onWinnerSelectedCb: (winner: Participant) => void;

  // Loop & lifecycle
  private frameId = 0;
  private lastTime = 0;
  private lastHudEmit = 0;
  private disposed = false;
  private viewportWidth = 800;
  private viewportHeight = 480;

  constructor(
    container: HTMLDivElement,
    initialConfig: RaceEngineConfig,
    callbacks: {
      onFrameHud: (snap: RaceFrameSnapshot) => void;
      onPhotoFinish: () => void;
      onWinnerSelected: (winner: Participant) => void;
      onRaceFinished?: (ranking: Participant[]) => void;
    }
  ) {
    this.onRaceFinishedCb = callbacks.onRaceFinished;
    this.container = container;
    this.config = initialConfig;
    this.onFrameHud = callbacks.onFrameHud;
    this.onPhotoFinishCb = callbacks.onPhotoFinish;
    this.onWinnerSelectedCb = callbacks.onWinnerSelected;

    this.isSoftwareGl = detectSoftwareWebGL();

    const rect = container.getBoundingClientRect();
    this.viewportWidth = Math.max(320, Math.floor(rect.width || 800));
    this.viewportHeight = Math.max(320, Math.floor(rect.height || 480));

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.maxPixelRatio = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.pixelRatio = this.maxPixelRatio;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.viewportWidth, this.viewportHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      44,
      this.viewportWidth / this.viewportHeight,
      0.5,
      360
    );
    this.camera.position.set(-10, 11.5, 22);
    _camCurrentLook.set(16, 1.8, 0);
    this.camera.lookAt(_camCurrentLook);

    // Mandatory RoomEnvironment PBR studio reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    this.setupLighting();
    this.scene.add(this.worldGroup);
    this.scene.add(this.racersGroup);

    this.rebuildWorld();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.tick();
  }

  private setupLighting(): void {
    // Warm/cool color-temperature contrast rig
    const hemi = new THREE.HemisphereLight('#B8D4F8', '#3B2836', 0.92);
    hemi.position.set(0, 60, 0);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight('#FFF0D4', 2.15);
    this.keyLight.position.set(35, 42, 28);
    this.keyLight.target.position.set(20, 0, 0);
    this.scene.add(this.keyLight.target);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    this.keyLight.shadow.camera.near = 5;
    this.keyLight.shadow.camera.far = 140;
    const d = 42;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    const rimLight = new THREE.DirectionalLight('#9AC6FF', 0.68);
    rimLight.position.set(-20, 22, -32);
    this.scene.add(rimLight);
  }

  private disposeGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            if (!m) return;
            const std = m as THREE.MeshStandardMaterial;
            std.map?.dispose();
            std.emissiveMap?.dispose();
            m.dispose();
          });
        }
      });
    }
  }

  private rebuildWorld(): void {
    this.disposeGroup(this.worldGroup);
    this.waterTex = null;

    const { raceTheme, primaryColor, goldColor, bgBase, bgMid } = this.config;
    const isRiver = raceTheme === 'ducks';
    const isSnowy = raceTheme === 'reindeer';
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Horizon-matched atmospheric twilight sky & fog
    const skyColor = new THREE.Color(
      isRiver ? '#162842' : isSnowy ? bgMid : bgBase
    ).lerp(new THREE.Color(bgBase), 0.35);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2(skyColor.getHex(), 0.0068);

    // 1. Sculpted Endless Outdoor Terrain Mesh (extends far into horizon fog)
    const terrainW = 290;
    const terrainD = 240;
    const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, 96, 68);
    terrainGeo.rotateX(-Math.PI / 2);
    terrainGeo.translate(COURSE_LENGTH * 0.5, 0, 0);

    const posAttr = terrainGeo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    const lowCol = new THREE.Color(
      isSnowy ? '#DCE5F2' : isRiver ? '#2D5A3F' : '#1E1A2A'
    );
    const highCol = new THREE.Color(
      isSnowy ? '#B7C8DC' : isRiver ? '#1F4231' : '#2C2238'
    );
    const bankCol = new THREE.Color(
      isSnowy ? '#CFDCEB' : isRiver ? '#4A5D46' : '#251D2F'
    );

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const vy = groundHeightAt(vx, vz, isRiver);
      posAttr.setY(i, vy);

      const hNorm = THREE.MathUtils.clamp(vy / 12, 0, 1);
      if (Math.abs(vz) <= COURSE_HALF_WIDTH + 2.5) {
        _tempColor.copy(bankCol);
      } else {
        _tempColor.copy(lowCol).lerp(highCol, hNorm);
      }
      colors[i * 3] = _tempColor.r;
      colors[i * 3 + 1] = _tempColor.g;
      colors[i * 3 + 2] = _tempColor.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: isSnowy ? 0.78 : 0.9,
      metalness: 0.02,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    this.worldGroup.add(terrainMesh);

    // 2. Racecourse Surface (Animated 3D River for Ducks, Groomed Course / Boulevard for Reindeer & Comets)
    if (isRiver) {
      this.waterTex = createWaterTexture(maxAniso);
      const waterGeo = new THREE.PlaneGeometry(COURSE_LENGTH + 70, COURSE_HALF_WIDTH * 2 + 1.4, 1, 1);
      waterGeo.rotateX(-Math.PI / 2);
      const waterMat = new THREE.MeshStandardMaterial({
        map: this.waterTex,
        color: '#28A6CE',
        roughness: 0.14,
        metalness: 0.28,
      });
      const waterMesh = new THREE.Mesh(waterGeo, waterMat);
      waterMesh.position.set(COURSE_LENGTH * 0.5, 0.02, 0);
      waterMesh.receiveShadow = true;
      this.worldGroup.add(waterMesh);

      // Stone embankment quay walls along both riverbanks
      const quayMat = new THREE.MeshStandardMaterial({ color: '#78726E', roughness: 0.88, metalness: 0.05 });
      const capMat = new THREE.MeshStandardMaterial({ color: '#A59E96', roughness: 0.72, metalness: 0.08 });
      [-1, 1].forEach((side) => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(COURSE_LENGTH + 65, 1.35, 0.85), quayMat);
        wall.position.set(COURSE_LENGTH * 0.5, 0.15, side * (COURSE_HALF_WIDTH + 0.5));
        wall.receiveShadow = true;
        this.worldGroup.add(wall);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(COURSE_LENGTH + 65, 0.18, 1.05), capMat);
        cap.position.set(COURSE_LENGTH * 0.5, 0.85, side * (COURSE_HALF_WIDTH + 0.5));
        cap.receiveShadow = true;
        this.worldGroup.add(cap);
      });

      // Floating finish buoy strip on the water surface at x = COURSE_LENGTH
      const finishLineMat = new THREE.MeshStandardMaterial({
        color: goldColor,
        emissive: goldColor,
        emissiveIntensity: 0.35,
        roughness: 0.25,
        metalness: 0.8,
      });
      const finishStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.12, COURSE_HALF_WIDTH * 2),
        finishLineMat
      );
      finishStrip.position.set(COURSE_LENGTH, 0.05, 0);
      this.worldGroup.add(finishStrip);
    } else {
      const courseTex = createCourseSurfaceTexture(raceTheme, primaryColor, goldColor, maxAniso);
      const courseGeo = new THREE.PlaneGeometry(COURSE_LENGTH + 14, COURSE_HALF_WIDTH * 2);
      courseGeo.rotateX(-Math.PI / 2);
      const courseMat = new THREE.MeshStandardMaterial({
        map: courseTex,
        roughness: isSnowy ? 0.68 : 0.44,
        metalness: isSnowy ? 0.05 : 0.22,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const courseMesh = new THREE.Mesh(courseGeo, courseMat);
      courseMesh.position.set(COURSE_LENGTH * 0.5 - 2, 0.04, 0);
      courseMesh.receiveShadow = true;
      this.worldGroup.add(courseMesh);
    }

    // 3. Ceremonial 3D START & FINISH Arches
    const startArch = createRaceArch('START', primaryColor, goldColor, maxAniso);
    startArch.position.set(0, 0, 0);
    this.worldGroup.add(startArch);

    const finishArch = createRaceArch('FINISH', primaryColor, goldColor, maxAniso);
    finishArch.position.set(COURSE_LENGTH, 0, 0);
    this.worldGroup.add(finishArch);

    // 4. Scenic 3D Village Houses, Chalets & Grand Clock Tower!
    const villageMats = createVillageMaterials(isSnowy, primaryColor, goldColor);

    // Picturesque village row along the far (-Z) scenic bank facing the racecourse
    const farHousePositions: { x: number; z: number; rotY: number; scale: number }[] = [
      { x: -8, z: -14.2, rotY: 0.08, scale: 1.05 },
      { x: 4, z: -15.4, rotY: -0.06, scale: 0.96 },
      { x: 16, z: -14.0, rotY: 0.05, scale: 1.12 },
      { x: 27, z: -16.8, rotY: -0.1, scale: 1.0 },
      { x: 38, z: -14.3, rotY: 0.07, scale: 1.08 },
      { x: 50, z: -15.6, rotY: -0.04, scale: 0.94 },
      { x: 61, z: -13.9, rotY: 0.09, scale: 1.15 },
      { x: 73, z: -16.2, rotY: -0.08, scale: 1.02 },
      { x: 85, z: -14.2, rotY: 0.04, scale: 1.1 },
      { x: 97, z: -15.5, rotY: -0.07, scale: 0.98 },
      { x: 109, z: -14.6, rotY: 0.06, scale: 1.08 },
      { x: 134, z: -15.0, rotY: -0.12, scale: 1.04 },
      // Second hillside tier of cozy cottages peeking behind the front row
      { x: 10, z: -24.5, rotY: 0.14, scale: 1.18 },
      { x: 33, z: -25.8, rotY: -0.12, scale: 1.12 },
      { x: 56, z: -24.2, rotY: 0.08, scale: 1.2 },
      { x: 80, z: -25.5, rotY: -0.1, scale: 1.15 },
      { x: 104, z: -24.8, rotY: 0.11, scale: 1.18 },
      // A couple of charming near-bank pavilions safely behind camera sightline
      { x: 18, z: 22.5, rotY: Math.PI + 0.12, scale: 0.95 },
      { x: 68, z: 23.0, rotY: Math.PI - 0.1, scale: 1.0 },
      { x: 112, z: 22.0, rotY: Math.PI + 0.08, scale: 0.95 },
    ];

    farHousePositions.forEach((hp, idx) => {
      const house = createVillageHouse(villageMats, idx * 3 + 1, isSnowy);
      const gy = groundHeightAt(hp.x, hp.z, isRiver);
      house.position.set(hp.x, gy - 0.15, hp.z);
      house.rotation.y = hp.rotY;
      house.scale.setScalar(hp.scale);
      this.worldGroup.add(house);
    });

    // Grand Landmark Clock Tower right beside the Finish Plaza!
    const towerX = COURSE_LENGTH + 3;
    const towerZ = -17.8;
    const clockTower = createGrandClockTower(villageMats, maxAniso);
    clockTower.position.set(towerX, groundHeightAt(towerX, towerZ, isRiver) - 0.15, towerZ);
    this.worldGroup.add(clockTower);

    // 5. Vintage Glowing 3D Street Lamps lining the far promenade
    for (let lx = -6; lx <= COURSE_LENGTH + 14; lx += 14) {
      const lz = -(COURSE_HALF_WIDTH + 2.3);
      const lamp = createStreetLamp(villageMats.goldMat, villageMats.windowGlowMat);
      lamp.position.set(lx, groundHeightAt(lx, lz, isRiver), lz);
      this.worldGroup.add(lamp);
    }

    // 6. Instanced Multi-Tier 3D Evergreen Pine Forest carpeting the rolling hills
    this.buildInstancedForest(isRiver, isSnowy);

    // 7. Distant festive starlight sparkles in the twilight sky
    const starCount = 160;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = -40 + ((i * 73.1) % 240);
      starPositions[i * 3 + 1] = 18 + ((i * 19.7) % 36);
      starPositions[i * 3 + 2] = -45 - ((i * 37.3) % 75);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: goldColor,
      size: 0.45,
      transparent: true,
      opacity: 0.72,
    });
    this.worldGroup.add(new THREE.Points(starGeo, starMat));
  }

  private buildInstancedForest(isRiver: boolean, isSnowy: boolean): void {
    const placements: { x: number; z: number; s: number; rot: number; tint: number }[] = [];

    // Deterministic scenic tree groves across far hills, village gaps, and outer flanks
    for (let i = 0; i < 110; i++) {
      const side = i < 88 ? -1 : 1;
      const x = -28 + ((i * 31.7) % (COURSE_LENGTH + 72));
      const baseDepth = side === -1 ? 12.5 + ((i * 17.3) % 36) : 14.5 + ((i * 13.9) % 20);
      const z = side * baseDepth;

      // Avoid intersecting the front village house pads & clock tower directly
      if (z < -12 && z > -18.5 && x > -12 && x < 140 && i % 3 !== 0) {
        continue;
      }
      if (Math.hypot(x - (COURSE_LENGTH + 3), z + 17.8) < 6) {
        continue;
      }

      const s = 0.84 + ((i * 11) % 10) * 0.036; // ±18% organic variation
      placements.push({ x, z, s, rot: (i * 1.7) % (Math.PI * 2), tint: (i % 5) * 0.06 });
    }

    const count = placements.length;
    if (count === 0) return;

    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.26, 1.3, 7);
    trunkGeo.translate(0, 0.65, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#4A3122', roughness: 0.92 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);

    const boughGeo = new THREE.ConeGeometry(1.32, 2.5, 7);
    boughGeo.translate(0, 2.2, 0);
    const boughMat = new THREE.MeshStandardMaterial({
      color: isSnowy ? '#1E463C' : '#215740',
      roughness: 0.85,
    });
    const boughsLower = new THREE.InstancedMesh(boughGeo, boughMat, count);

    const topGeo = new THREE.ConeGeometry(0.95, 2.2, 7);
    topGeo.translate(0, 3.65, 0);
    const topMat = new THREE.MeshStandardMaterial({
      color: isSnowy ? '#DDE8F2' : '#2D6E52',
      roughness: isSnowy ? 0.72 : 0.82,
    });
    const boughsTop = new THREE.InstancedMesh(topGeo, topMat, count);

    const baseGreen = new THREE.Color(isSnowy ? '#1D463B' : '#1F583E');
    const warmGreen = new THREE.Color(isSnowy ? '#2B5B4E' : '#327852');

    placements.forEach((p, idx) => {
      const gy = groundHeightAt(p.x, p.z, isRiver);
      _dummy.position.set(p.x, gy - 0.1, p.z);
      _dummy.rotation.set(0, p.rot, 0);
      _dummy.scale.setScalar(p.s);
      _dummy.updateMatrix();

      trunks.setMatrixAt(idx, _dummy.matrix);
      boughsLower.setMatrixAt(idx, _dummy.matrix);
      boughsTop.setMatrixAt(idx, _dummy.matrix);

      _tempColor.copy(baseGreen).lerp(warmGreen, p.tint * 3);
      boughsLower.setColorAt(idx, _tempColor);
    });

    trunks.instanceMatrix.needsUpdate = true;
    boughsLower.instanceMatrix.needsUpdate = true;
    boughsTop.instanceMatrix.needsUpdate = true;
    if (boughsLower.instanceColor) boughsLower.instanceColor.needsUpdate = true;

    trunks.computeBoundingSphere();
    boughsLower.computeBoundingSphere();
    boughsTop.computeBoundingSphere();

    this.worldGroup.add(trunks, boughsLower, boughsTop);
  }

  private rebuildRacerMeshes(): void {
    this.disposeGroup(this.racersGroup);
    this.instancedMeshes = {};

    const count = Math.max(1, this.racerSims.length);
    const { raceTheme, goldColor } = this.config;

    const addInstanced = (
      key: string,
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      castShadow = false
    ) => {
      const mesh = new THREE.InstancedMesh(geo, mat, count);
      mesh.frustumCulled = false; // Essential: racers move dynamically across 120 units
      mesh.castShadow = castShadow && !this.isSoftwareGl;
      mesh.receiveShadow = !this.isSoftwareGl;
      this.instancedMeshes[key] = mesh;
      this.racersGroup.add(mesh);
      return mesh;
    };

    if (raceTheme === 'ducks') {
      const g = buildDuckGeometries();
      // Classic bright golden-yellow glossy rubber duck body
      const bodyMat = new THREE.MeshStandardMaterial({
        color: '#FFD53D',
        roughness: 0.24,
        metalness: 0.05,
      });
      const billMat = new THREE.MeshStandardMaterial({
        color: '#F97316',
        roughness: 0.42,
        metalness: 0.04,
      });
      const accentMat = new THREE.MeshStandardMaterial({
        color: '#FFFFFF', // multiplied by per-instance participant color!
        roughness: 0.35,
        metalness: 0.12,
      });
      const eyesMat = new THREE.MeshStandardMaterial({
        color: '#141118',
        roughness: 0.1,
        metalness: 0.2,
      });
      const wakeMat = new THREE.MeshBasicMaterial({
        color: '#DDF6FF',
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      });

      const bodyMesh = addInstanced('body', g.body, bodyMat, true);
      addInstanced('bill', g.bill, billMat);
      const accentMesh = addInstanced('accent', g.accent, accentMat);
      addInstanced('eyes', g.eyes, eyesMat);
      addInstanced('wake', g.wake, wakeMat);

      // Subtle warm yellow tint variation across the duck flock + exact participant color on wings/ribbon
      const duckTints = ['#FFD53D', '#FFE066', '#FFC933', '#FFF0A8'];
      this.racerSims.forEach((sim, i) => {
        _tempColor.set(duckTints[i % duckTints.length]);
        bodyMesh.setColorAt(i, _tempColor);
        accentMesh.setColorAt(i, sim.colorObj);
      });
      if (bodyMesh.instanceColor) bodyMesh.instanceColor.needsUpdate = true;
      if (accentMesh.instanceColor) accentMesh.instanceColor.needsUpdate = true;
    } else if (raceTheme === 'comets') {
      const g = buildCometGeometries();
      const hullMat = new THREE.MeshStandardMaterial({
        color: '#F8F2F4',
        roughness: 0.26,
        metalness: 0.35,
      });
      const coreMat = new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        emissive: '#FFFFFF',
        emissiveIntensity: 0.35,
        roughness: 0.18,
        metalness: 0.2,
      });
      const finsMat = new THREE.MeshStandardMaterial({
        color: goldColor,
        roughness: 0.2,
        metalness: 0.88,
      });
      const haloMat = new THREE.MeshStandardMaterial({
        color: goldColor,
        emissive: goldColor,
        emissiveIntensity: 0.45,
        roughness: 0.22,
        metalness: 0.85,
      });

      addInstanced('hull', g.hull, hullMat, true);
      const coreMesh = addInstanced('core', g.core, coreMat);
      addInstanced('fins', g.fins, finsMat);
      addInstanced('halo', g.halo, haloMat);

      this.racerSims.forEach((sim, i) => {
        coreMesh.setColorAt(i, sim.colorObj);
      });
      if (coreMesh.instanceColor) coreMesh.instanceColor.needsUpdate = true;
    } else {
      // 3D Gilded Reindeer
      const g = buildReindeerGeometries();
      const bodyMat = new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        roughness: 0.62,
        metalness: 0.08,
      });
      const antlerMat = new THREE.MeshStandardMaterial({
        color: goldColor,
        roughness: 0.22,
        metalness: 0.88,
      });
      const saddleMat = new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        roughness: 0.45,
        metalness: 0.15,
      });
      const legMat = new THREE.MeshStandardMaterial({
        color: '#9E7356',
        roughness: 0.68,
        metalness: 0.05,
      });
      const noseMat = new THREE.MeshStandardMaterial({
        color: '#E11D48',
        emissive: '#E11D48',
        emissiveIntensity: 0.5,
        roughness: 0.2,
      });

      const bodyMesh = addInstanced('body', g.body, bodyMat, true);
      addInstanced('antlers', g.antlers, antlerMat);
      const saddleMesh = addInstanced('saddle', g.saddle, saddleMat);
      addInstanced('frontLegs', g.frontLegs, legMat);
      addInstanced('hindLegs', g.hindLegs, legMat);
      addInstanced('nose', g.nose, noseMat);

      const coats = ['#C4926B', '#B58059', '#D6AA82', '#A87450', '#E5C49E'];
      this.racerSims.forEach((sim, i) => {
        _tempColor.set(coats[i % coats.length]);
        bodyMesh.setColorAt(i, _tempColor);
        saddleMesh.setColorAt(i, sim.colorObj);
      });
      if (bodyMesh.instanceColor) bodyMesh.instanceColor.needsUpdate = true;
      if (saddleMesh.instanceColor) saddleMesh.instanceColor.needsUpdate = true;
    }

    this.syncRacerMatrices(0);
  }

  public setParticipants(participants: Participant[]): void {
    this.participants = participants;
    if (!this.isRunning) {
      this.buildIdleLineup();
    }
  }

  public updateConfig(nextConfig: RaceEngineConfig): void {
    const needsWorldRebuild =
      nextConfig.raceTheme !== this.config.raceTheme ||
      nextConfig.primaryColor !== this.config.primaryColor ||
      nextConfig.goldColor !== this.config.goldColor ||
      nextConfig.bgBase !== this.config.bgBase ||
      nextConfig.bgMid !== this.config.bgMid;

    const needsRacerRebuild =
      nextConfig.raceTheme !== this.config.raceTheme ||
      nextConfig.paletteId !== this.config.paletteId ||
      nextConfig.goldColor !== this.config.goldColor;

    this.config = nextConfig;

    if (needsWorldRebuild) {
      this.rebuildWorld();
    }
    if (needsRacerRebuild) {
      if (!this.isRunning) {
        this.buildIdleLineup();
      } else {
        this.racerSims.forEach((sim, idx) => {
          const hex = getSegmentColor(sim.participant, idx, this.config.paletteId);
          sim.colorHex = hex;
          sim.colorObj.set(hex);
        });
        this.rebuildRacerMeshes();
      }
    }
  }

  public setCameraMode(mode: RaceCameraMode): void {
    this.cameraMode = mode;
  }

  public resize(width: number, height: number): void {
    if (this.disposed) return;
    this.viewportWidth = Math.max(320, Math.floor(width));
    this.viewportHeight = Math.max(300, Math.floor(height));
    this.camera.aspect = this.viewportWidth / this.viewportHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.viewportWidth, this.viewportHeight, false);
  }

  /** Quality presets. 'auto' adapts resolution live from measured frame time. */
  public setQuality(mode: RaceQualityMode): void {
    this.qualityMode = mode;
    const dpr = window.devicePixelRatio || 1;
    if (mode === 'high') this.maxPixelRatio = Math.min(dpr, 2);
    else if (mode === 'balanced') this.maxPixelRatio = Math.min(dpr, 1.25);
    else if (mode === 'low') this.maxPixelRatio = 0.75;
    else this.maxPixelRatio = this.isSoftwareGl ? 1 : Math.min(dpr, 2);
    if (this.keyLight && !this.isSoftwareGl) this.keyLight.castShadow = mode !== 'low';
    this.setPixelRatioSafe(this.maxPixelRatio);
  }

  private setPixelRatioSafe(pr: number): void {
    const next = Math.max(0.6, Math.min(this.maxPixelRatio, pr));
    if (Math.abs(next - this.pixelRatio) < 0.01) return;
    this.pixelRatio = next;
    this.renderer.setPixelRatio(next);
    this.renderer.setSize(this.viewportWidth, this.viewportHeight, false);
  }

  private adaptResolution(rawMs: number, now: number): void {
    if (this.qualityMode !== 'auto' || rawMs > 250) return;
    this.frameEma = this.frameEma * 0.9 + rawMs * 0.1;
    if (now - this.lastAdaptAt < 500) return;
    this.lastAdaptAt = now;
    if (this.frameEma > 24 && this.pixelRatio > 0.65) {
      this.lastDownAt = now;
      this.setPixelRatioSafe(this.pixelRatio * 0.8);
    } else if (this.frameEma < 18 && now - this.lastDownAt > 4000 && this.pixelRatio < this.maxPixelRatio) {
      this.setPixelRatioSafe(this.pixelRatio * 1.15);
    }
  }

  private buildIdleLineup(): void {
    const count = this.participants.length;
    const rows = Math.max(1, Math.min(18, Math.ceil(Math.sqrt(count * 1.4))));

    this.racerSims = this.participants.map((p, idx) => {
      const hex = getSegmentColor(p, idx, this.config.paletteId);
      // Arrange starting pack organically behind the starting gate (x = -1 to -7 for huge crowds)
      const col = Math.floor(idx / rows);
      const row = idx % rows;
      const laneNorm = rows > 1 ? row / (rows - 1) : 0.5;
      const jitterZ = (secureRandom() - 0.5) * 0.45;
      const baseLaneZ = THREE.MathUtils.clamp(
        (laneNorm - 0.5) * (COURSE_HALF_WIDTH * 1.72) + jitterZ,
        -(COURSE_HALF_WIDTH - 0.9),
        COURSE_HALF_WIDTH - 0.9
      );
      const startStagger = Math.min(0.06, col * 0.0045);

      return {
        participant: p,
        colorHex: hex,
        colorObj: new THREE.Color(hex),
        progress: -startStagger,
        baseLaneZ,
        weaveAmp: 0.35 + secureRandom() * 0.55,
        weaveFreq: 1.4 + secureRandom() * 2.2,
        weavePhase: secureRandom() * Math.PI * 2,
        targetEnd: 0.9,
        phase1: secureRandom() * Math.PI * 2,
        phase2: secureRandom() * Math.PI * 2,
        freq1: 2.0 + secureRandom() * 2.5,
        freq2: 4.5 + secureRandom() * 3.5,
        amp1: 0.045 + secureRandom() * 0.04,
        amp2: 0.02 + secureRandom() * 0.024,
        stridePhase: idx * 0.7,
        finishKick: 0,
        scaleFactor: 0.92 + secureRandom() * 0.16,
        worldX: -startStagger * COURSE_LENGTH,
        worldY: 0,
        worldZ: baseLaneZ,
      };
    });

    this.isRunning = false;
    this.isPhotoFinish = false;
    this.winnerParticipant = null;
    this.rebuildRacerMeshes();
    this.emitHudSnapshot(0);
  }

  public resetTrack(): void {
    this.isRunning = false;
    this.isPhotoFinish = false;
    this.winnerParticipant = null;
    this.buildIdleLineup();
  }

  public startRace(durationSeconds: number): boolean {
    if (this.isRunning || this.participants.length === 0) return false;

    holidayAudio.unlock();
    holidayAudio.playSpinLaunch();

    this.isRunning = true;
    this.isPhotoFinish = false;
    this.raceDurationMs = Math.max(5500, Math.min(15000, durationSeconds * 1000));
    this.raceStartTime = performance.now();
    this.lastBellTime = this.raceStartTime;

    // Exact uniform cryptographic winner selection across ALL active participants
    const winnerIndex = secureRandomInt(this.participants.length);
    this.winnerParticipant = this.participants[winnerIndex];

    const count = this.participants.length;
    const rows = Math.max(1, Math.min(18, Math.ceil(Math.sqrt(count * 1.4))));

    this.racerSims = this.participants.map((p, idx) => {
      const isWinner = idx === winnerIndex;
      const hex = getSegmentColor(p, idx, this.config.paletteId);
      const row = idx % rows;
      const laneNorm = rows > 1 ? row / (rows - 1) : 0.5;
      const baseLaneZ = THREE.MathUtils.clamp(
        (laneNorm - 0.5) * (COURSE_HALF_WIDTH * 1.72) + (secureRandom() - 0.5) * 0.65,
        -(COURSE_HALF_WIDTH - 0.9),
        COURSE_HALF_WIDTH - 0.9
      );

      // Thrilling realistic pack spread: tight photo-finish contenders + dramatic main peloton!
      const contenderRoll = secureRandom();
      const targetEnd = isWinner
        ? 1.0
        : contenderRoll < 0.12
          ? 0.955 + secureRandom() * 0.036 // Neck-and-neck photo-finish rivals!
          : contenderRoll < 0.45
            ? 0.85 + secureRandom() * 0.105 // Strong lead peloton
            : 0.64 + secureRandom() * 0.22; // Colorful trailing pack

      return {
        participant: p,
        colorHex: hex,
        colorObj: new THREE.Color(hex),
        progress: 0,
        baseLaneZ,
        weaveAmp: 0.45 + secureRandom() * 0.7,
        weaveFreq: 1.5 + secureRandom() * 2.4,
        weavePhase: secureRandom() * Math.PI * 2,
        targetEnd,
        phase1: secureRandom() * Math.PI * 2,
        phase2: secureRandom() * Math.PI * 2,
        freq1: 2.0 + secureRandom() * 2.6,
        freq2: 4.4 + secureRandom() * 3.6,
        amp1: 0.048 + secureRandom() * 0.045,
        amp2: 0.02 + secureRandom() * 0.026,
        stridePhase: secureRandom() * Math.PI * 2,
        finishKick: isWinner ? 0.065 + secureRandom() * 0.05 : -0.02 + secureRandom() * 0.035,
        scaleFactor: 0.92 + secureRandom() * 0.16,
        worldX: 0,
        worldY: 0,
        worldZ: baseLaneZ,
      };
    });

    this.rebuildRacerMeshes();
    return true;
  }

  private syncRacerMatrices(timeSec: number): void {
    const count = this.racerSims.length;
    if (count === 0) return;

    const { raceTheme } = this.config;
    const isRunning = this.isRunning;

    for (let i = 0; i < count; i++) {
      const r = this.racerSims[i];
      const wx = r.progress * COURSE_LENGTH;
      const weave = isRunning
        ? Math.sin(timeSec * r.weaveFreq + r.weavePhase) * r.weaveAmp
        : 0;
      const wz = THREE.MathUtils.clamp(
        r.baseLaneZ + weave,
        -(COURSE_HALF_WIDTH - 0.85),
        COURSE_HALF_WIDTH - 0.85
      );

      let wy = 0;
      let pitch = 0;
      let roll = 0;
      let yaw = 0;

      if (raceTheme === 'ducks') {
        wy = Math.sin(r.stridePhase * 1.4 + i) * 0.08 + 0.02;
        roll = Math.cos(r.stridePhase * 1.4 + i) * 0.12;
        pitch = isRunning ? Math.sin(r.stridePhase * 2.2) * 0.07 : 0;
        yaw = isRunning ? Math.cos(timeSec * r.weaveFreq + r.weavePhase) * 0.12 : 0;
      } else if (raceTheme === 'comets') {
        wy = 0.25 + Math.sin(r.stridePhase * 1.3 + i) * 0.14;
        roll = isRunning ? -Math.cos(timeSec * r.weaveFreq + r.weavePhase) * 0.22 : 0;
        pitch = isRunning ? -0.06 : 0;
      } else {
        // Reindeer bounding gallop
        const gallopBounce = isRunning ? Math.abs(Math.sin(r.stridePhase)) * 0.26 : 0;
        wy = gallopBounce;
        pitch = isRunning ? Math.cos(r.stridePhase) * 0.12 : 0;
        yaw = isRunning ? Math.cos(timeSec * r.weaveFreq + r.weavePhase) * 0.08 : 0;
      }

      r.worldX = wx;
      r.worldY = wy;
      r.worldZ = wz;

      _dummy.position.set(wx, wy, wz);
      _dummy.rotation.set(roll, yaw, pitch);
      _dummy.scale.setScalar(r.scaleFactor);
      _dummy.updateMatrix();

      if (raceTheme === 'ducks') {
        this.instancedMeshes.body?.setMatrixAt(i, _dummy.matrix);
        this.instancedMeshes.bill?.setMatrixAt(i, _dummy.matrix);
        this.instancedMeshes.accent?.setMatrixAt(i, _dummy.matrix);
        this.instancedMeshes.eyes?.setMatrixAt(i, _dummy.matrix);

        // Flat expanding water wake ring at waterline
        _legDummy.position.set(wx - 0.15, 0.04, wz);
        _legDummy.rotation.set(0, 0, 0);
        const wakePulse = 0.85 + 0.25 * Math.sin(r.stridePhase * 1.8);
        _legDummy.scale.set(r.scaleFactor * wakePulse, 1, r.scaleFactor * wakePulse);
        _legDummy.updateMatrix();
        this.instancedMeshes.wake?.setMatrixAt(i, _legDummy.matrix);
      } else if (raceTheme === 'comets') {
        this.instancedMeshes.hull?.setMatrixAt(i, _dummy.matrix);
        this.instancedMeshes.core?.setMatrixAt(i, _dummy.matrix);
        this.instancedMeshes.fins?.setMatrixAt(i, _dummy.matrix);

        _legDummy.position.set(wx, wy, wz);
        _legDummy.rotation.set(timeSec * 2.2 + i, yaw, pitch);
        _legDummy.scale.setScalar(r.scaleFactor);
        _legDummy.updateMatrix();
        this.instancedMeshes.halo?.setMatrixAt(i, _legDummy.matrix);
      } else {
        this.instancedMeshes.body?.setMatrixAt(i, _dummy.matrix);
        this.instancedMeshes.antlers?.setMatrixAt(i, _dummy.matrix);
        this.instancedMeshes.saddle?.setMatrixAt(i, _dummy.matrix);
        this.instancedMeshes.nose?.setMatrixAt(i, _dummy.matrix);

        // Articulated swinging front & hind leg pairs!
        const frontSwing = isRunning ? Math.sin(r.stridePhase) * 0.62 : 0;
        const hindSwing = isRunning ? Math.sin(r.stridePhase + Math.PI * 0.88) * 0.65 : 0;

        _legDummy.position.set(wx + 0.28 * r.scaleFactor, wy + 0.52 * r.scaleFactor, wz);
        _legDummy.rotation.set(0, yaw, frontSwing);
        _legDummy.scale.setScalar(r.scaleFactor);
        _legDummy.updateMatrix();
        this.instancedMeshes.frontLegs?.setMatrixAt(i, _legDummy.matrix);

        _legDummy.position.set(wx - 0.3 * r.scaleFactor, wy + 0.52 * r.scaleFactor, wz);
        _legDummy.rotation.set(0, yaw, hindSwing);
        _legDummy.scale.setScalar(r.scaleFactor);
        _legDummy.updateMatrix();
        this.instancedMeshes.hindLegs?.setMatrixAt(i, _legDummy.matrix);
      }
    }

    Object.values(this.instancedMeshes).forEach((mesh) => {
      mesh.instanceMatrix.needsUpdate = true;
    });
  }

  private updateCamera(dt: number, timeSec: number, leaderX: number, packSpreadX: number): void {
    const mode = this.cameraMode;

    if (mode === 'aerial') {
      // High bird's-eye map view showing the entire 3D village & full race pack
      const centerX = this.isRunning
        ? THREE.MathUtils.clamp(leaderX - 18, 22, COURSE_LENGTH - 22)
        : COURSE_LENGTH * 0.42;
      _camTargetPos.set(centerX - 8, 42, 46);
      _camTargetLook.set(centerX, 0, -4);
    } else if (mode === 'finish') {
      // Dramatic Finish-Arch camera looking down the course as the pack charges toward us
      _camTargetPos.set(COURSE_LENGTH + 14.5, 6.2, 10.5);
      _camTargetLook.set(
        THREE.MathUtils.clamp(leaderX, COURSE_LENGTH - 55, COURSE_LENGTH),
        1.5,
        0
      );
    } else if (mode === 'follow') {
      // Tight close-up sports broadcast tracking shot on the frontrunners
      const focusX = this.isRunning ? leaderX : 2;
      _camTargetPos.set(focusX - 8.5, 7.2, 14.8);
      _camTargetLook.set(focusX + 3.5, 1.4, -0.5);
    } else {
      // Default 'broadcast' Auto-Director!
      if (!this.isRunning) {
        // Gentle scenic establishing sweep over the starting gate & 3D village houses
        const swayX = Math.sin(timeSec * 0.25) * 6.5;
        _camTargetPos.set(4 + swayX, 11.2, 22.5 + Math.cos(timeSec * 0.2) * 2.2);
        _camTargetLook.set(14 + swayX * 0.6, 1.8, -3.5);
      } else if (this.isPhotoFinish) {
        // Swoop into an electrifying low-angle diagonal Photo-Finish shot at the Finish Arch!
        _camTargetPos.set(COURSE_LENGTH + 11.5, 5.4, 13.8);
        _camTargetLook.set(COURSE_LENGTH - 4, 1.6, -0.5);
      } else {
        // Dynamic sweeping side-tracking pan that frames both the frontrunners and 3D village backdrop
        const zoomOut = THREE.MathUtils.clamp(packSpreadX * 0.28, 0, 5);
        _camTargetPos.set(leaderX - 11.5 - zoomOut * 0.4, 9.6 + zoomOut * 0.45, 20.5 + zoomOut);
        _camTargetLook.set(leaderX + 2.5, 1.6, -2.5);
      }
    }

    const damping = this.isPhotoFinish ? 3.8 : 3.1;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, damping, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, damping, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, damping, dt);

    _camCurrentLook.x = THREE.MathUtils.damp(_camCurrentLook.x, _camTargetLook.x, damping + 0.8, dt);
    _camCurrentLook.y = THREE.MathUtils.damp(_camCurrentLook.y, _camTargetLook.y, damping + 0.8, dt);
    _camCurrentLook.z = THREE.MathUtils.damp(_camCurrentLook.z, _camTargetLook.z, damping + 0.8, dt);
    this.camera.lookAt(_camCurrentLook);

    // Move shadow-casting key light along with the lead pack so shadows stay crisp all 120 units!
    const shadowFocusX = this.isRunning ? leaderX : 12;
    this.keyLight.position.set(shadowFocusX + 18, 42, 28);
    this.keyLight.target.position.set(shadowFocusX, 0, 0);
  }

  private emitHudSnapshot(progressPct: number): void {
    const sorted = this.racerSims.slice().sort((a, b) => b.progress - a.progress);
    const top5 = sorted.slice(0, 5);

    const leaderTags: ProjectedLeaderTag[] = [];
    const labelHeightOffset = this.config.raceTheme === 'reindeer' ? 2.15 : 1.75;

    for (let i = 0; i < top5.length; i++) {
      const r = top5[i];
      _vec3.set(r.worldX, r.worldY + labelHeightOffset, r.worldZ);
      _vec3.project(this.camera);

      const inFront = _vec3.z > -1 && _vec3.z < 1;
      const sx = (_vec3.x * 0.5 + 0.5) * this.viewportWidth;
      const sy = (-_vec3.y * 0.5 + 0.5) * this.viewportHeight;
      const visible =
        inFront &&
        sx > 24 &&
        sx < this.viewportWidth - 24 &&
        sy > 18 &&
        sy < this.viewportHeight - 66;

      leaderTags.push({
        id: r.participant.id,
        rank: i + 1,
        name: r.participant.name,
        department: r.participant.department,
        color: r.colorHex,
        x: sx,
        y: sy,
        visible,
      });
    }

    // Simple vertical collision separation so floating leader tags never stack on top of each other
    for (let i = 0; i < leaderTags.length; i++) {
      if (!leaderTags[i].visible) continue;
      for (let j = 0; j < i; j++) {
        if (!leaderTags[j].visible) continue;
        const dx = Math.abs(leaderTags[i].x - leaderTags[j].x);
        const dy = Math.abs(leaderTags[i].y - leaderTags[j].y);
        if (dx < 145 && dy < 28) {
          leaderTags[i].y = Math.max(20, leaderTags[j].y - 30);
        }
      }
    }

    // Sample all racers (or up to 160 representative dots including top 15) for crisp minimap plotting
    const minimapDots: RaceFrameSnapshot['minimapDots'] = [];
    const leaderId = sorted[0]?.participant.id;
    const step = this.racerSims.length > 180 ? Math.ceil(this.racerSims.length / 150) : 1;
    const includedIds = new Set<string>();

    // Always include top 12 leaders on the minimap
    sorted.slice(0, 12).forEach((r) => {
      includedIds.add(r.participant.id);
      minimapDots.push({
        progress: THREE.MathUtils.clamp(r.progress, 0, 1),
        laneNorm: (r.worldZ / COURSE_HALF_WIDTH + 1) * 0.5,
        color: r.colorHex,
        isLeader: r.participant.id === leaderId,
      });
    });

    for (let i = 0; i < this.racerSims.length; i += step) {
      const r = this.racerSims[i];
      if (includedIds.has(r.participant.id)) continue;
      minimapDots.push({
        progress: THREE.MathUtils.clamp(r.progress, 0, 1),
        laneNorm: (r.worldZ / COURSE_HALF_WIDTH + 1) * 0.5,
        color: r.colorHex,
        isLeader: false,
      });
    }

    this.onFrameHud({
      progressPct,
      leaderTags,
      top3: sorted.slice(0, 3).map((r) => ({
        name: r.participant.name,
        department: r.participant.department,
      })),
      minimapDots,
    });
  }

  private afterDraw(cb: () => void): void {
    if (this.disposed) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    // Idle: render at ~30fps to save GPU/battery; race: full rate
    if (!this.isRunning && now - this.lastRenderAt < 30 && this.lastRenderAt > 0) {
      this.frameId = requestAnimationFrame(this.tick);
      return;
    }
    this.lastRenderAt = now;
    if (this.isRunning && this.lastRawNow > 0) this.adaptResolution(now - this.lastRawNow, now);
    this.lastRawNow = this.isRunning ? now : 0;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    const timeSec = now / 1000;

    // Flowing water current animation for Duck River Race
    if (this.waterTex) {
      this.waterTex.offset.x -= dt * (this.isRunning ? 0.58 : 0.22);
    }

    let leaderX = 0;
    let fifthX = 0;
    let progressPct = 0;

    if (this.isRunning) {
      const elapsed = now - this.raceStartTime;
      const rawT = Math.min(1, elapsed / this.raceDurationMs);

      // Gentle dramatic slow-motion photo finish in the final 16%
      const t =
        rawT < 0.84
          ? (rawT / 0.84) * 0.86
          : 0.86 + (1 - Math.pow(1 - (rawT - 0.84) / 0.16, 1.55)) * 0.14;

      const surgeEnvelope = Math.sin(Math.PI * t) * Math.pow(1 - t, 0.35);

      let maxProg = 0;
      for (const r of this.racerSims) {
        const baseEase = t < 0.1 ? t * t * 10 * 0.1 : 0.1 + ((t - 0.1) / 0.9) * 0.9;
        const wave =
          (Math.sin(t * Math.PI * r.freq1 + r.phase1) * r.amp1 +
            Math.cos(t * Math.PI * r.freq2 + r.phase2) * r.amp2) *
          surgeEnvelope;
        const lateSurge = Math.pow(t, 2.8) * (1 - t) * r.finishKick * 3.5;

        const nextProg = Math.max(0, Math.min(1, baseEase * r.targetEnd + wave + lateSurge));
        const deltaProg = Math.max(0.001, nextProg - r.progress);
        r.progress = rawT >= 1 ? r.targetEnd : nextProg;
        r.stridePhase += dt * (9.5 + deltaProg * 280);

        if (r.progress > maxProg) maxProg = r.progress;
      }

      progressPct = Math.round(maxProg * 100);

      // Find leader & 5th place X for smart camera framing
      const topXs = this.racerSims
        .map((r) => r.progress * COURSE_LENGTH)
        .sort((a, b) => b - a);
      leaderX = topXs[0] ?? 0;
      fifthX = topXs[Math.min(4, topXs.length - 1)] ?? leaderX;

      // Sleigh-bell / rhythmic race cadence audio
      const bellInterval = this.isPhotoFinish ? 270 : 380;
      if (now - this.lastBellTime >= bellInterval && rawT < 0.97) {
        this.lastBellTime = now;
        holidayAudio.playSleighBellPulse(this.isPhotoFinish ? 0.82 : 0.54);
      }

      // Trigger Photo-Finish phase
      if (!this.isPhotoFinish && maxProg >= 0.84) {
        this.isPhotoFinish = true;
        holidayAudio.playPhotoFinishCue();
        this.onPhotoFinishCb();
      }

      this.syncRacerMatrices(timeSec);

      if (rawT >= 1) {
        this.isRunning = false;
        const winner = this.winnerParticipant;
        this.emitHudSnapshot(100);
        this.onRaceFinishedCb?.(this.racerSims.slice().sort((a, b) => b.progress - a.progress).map((r) => r.participant));
        if (winner) {
          this.onWinnerSelectedCb(winner);
        }
      }
    } else {
      // Gentle idle animation (ducks bobbing in water, comets hovering, reindeer breathing)
      for (const r of this.racerSims) {
        r.stridePhase += dt * 2.2;
      }
      this.syncRacerMatrices(timeSec);
    }

    const packSpreadX = Math.max(0, leaderX - fifthX);
    this.updateCamera(dt, timeSec, leaderX, packSpreadX);
    this.renderer.render(this.scene, this.camera);

    // Emit HUD leader tags & minimap (~18Hz while racing, ~4Hz while idle)
    const hudInterval = this.isRunning ? 55 : 220;
    if (now - this.lastHudEmit >= hudInterval) {
      this.lastHudEmit = now;
      this.emitHudSnapshot(progressPct);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.disposeGroup(this.worldGroup);
    this.disposeGroup(this.racersGroup);
    this.envTexture?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
