import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RaceThemeType } from '../types/raffle';

export const COURSE_LENGTH = 120;
export const COURSE_HALF_WIDTH = 7.4;

/**
 * Deterministic outdoor terrain elevation function so every house, tree, lamp,
 * and arch sits flush on the ground with zero floating.
 */
export function groundHeightAt(x: number, z: number, isRiver: boolean): number {
  const absZ = Math.abs(z);

  // Inside the racecourse channel
  if (absZ <= COURSE_HALF_WIDTH) {
    return isRiver ? -0.55 : 0;
  }

  // Bank transition (from track edge out to promenade)
  const bankT = THREE.MathUtils.clamp((absZ - COURSE_HALF_WIDTH) / 2.2, 0, 1);
  const smoothBank = bankT * bankT * (3 - 2 * bankT);
  const baseElevation = isRiver ? THREE.MathUtils.lerp(-0.55, 0.72, smoothBank) : smoothBank * 0.35;

  // Flat village promenade strip on both sides so houses sit on tidy terraces
  if (absZ <= 19) {
    return baseElevation + Math.sin(x * 0.045) * 0.12 * smoothBank;
  }

  // Rolling scenic alpine/countryside hills beyond the village
  const hillFactor = THREE.MathUtils.clamp((absZ - 19) / 28, 0, 1);
  const farSideBoost = z < 0 ? 1.55 : 0.65; // Keep near (+Z) side lower for clear camera sightlines
  const wave1 = Math.sin(x * 0.055 + z * 0.04) * 3.4;
  const wave2 = Math.cos(x * 0.11 - z * 0.07) * 1.6;
  const rise = Math.pow(hillFactor, 1.35) * 14.5 * farSideBoost;

  return baseElevation + rise + (wave1 + wave2) * hillFactor;
}

/**
 * Normalizes a BufferGeometry (non-indexed, position + normal only) so mergeGeometries
 * never fails due to mismatched UV or index attributes.
 */
function prepPart(
  geo: THREE.BufferGeometry,
  tx = 0,
  ty = 0,
  tz = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1
): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (g.attributes.uv) {
    g.deleteAttribute('uv');
  }
  const mat = new THREE.Matrix4().compose(
    new THREE.Vector3(tx, ty, tz),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz)
  );
  g.applyMatrix4(mat);
  g.computeVertexNormals();
  return g;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  if (!merged) {
    return new THREE.BoxGeometry(0.5, 0.5, 0.5);
  }
  merged.computeBoundingSphere();
  return merged;
}

// ============================================================================
// PROCEDURAL CANVAS TEXTURES (SRGBColorSpace + Anisotropy)
// ============================================================================

export function createCourseSurfaceTexture(
  raceTheme: RaceThemeType,
  primaryHex: string,
  goldHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  if (raceTheme === 'reindeer') {
    // Crisp compacted gala winter snow course
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#DCE6F2');
    grad.addColorStop(0.5, '#EDF3FA');
    grad.addColorStop(1, '#D7E2EE');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 2048, 512);

    // Subtle groomed snow runner tracks
    ctx.strokeStyle = 'rgba(130, 155, 185, 0.22)';
    ctx.lineWidth = 3;
    for (let y = 52; y < 480; y += 54) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(2048, y);
      ctx.stroke();
    }
  } else {
    // Formal dark starlight grand boulevard for Gala Comets
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#1B1422');
    grad.addColorStop(0.5, '#261C30');
    grad.addColorStop(1, '#1B1422');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 2048, 512);

    // Subtle gilded boulevard lane inlays
    ctx.strokeStyle = 'rgba(229, 193, 123, 0.22)';
    ctx.lineWidth = 2;
    for (let y = 64; y < 460; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(2048, y);
      ctx.stroke();
    }
  }

  // Distance milestone stripes (25%, 50%, 75%)
  [0.25, 0.5, 0.75].forEach((mark) => {
    const x = Math.round(mark * 2048);
    ctx.strokeStyle = raceTheme === 'reindeer' ? 'rgba(181, 26, 62, 0.35)' : 'rgba(229, 193, 123, 0.32)';
    ctx.lineWidth = 5;
    ctx.setLineDash([16, 14]);
    ctx.beginPath();
    ctx.moveTo(x, 20);
    ctx.lineTo(x, 492);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.save();
    ctx.translate(x + 28, 256);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = raceTheme === 'reindeer' ? 'rgba(84, 34, 52, 0.5)' : 'rgba(229, 193, 123, 0.5)';
    ctx.font = '700 34px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(mark * 100)}%`, 0, 0);
    ctx.restore();
  });

  // Checkered finish strip near right edge (x = 1998..2044)
  const cell = 24;
  for (let row = 0; row < Math.ceil(512 / cell); row++) {
    for (let col = 0; col < 2; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? goldHex : primaryHex;
      ctx.fillRect(1998 + col * cell, row * cell, cell, cell);
    }
  }

  // Subtle gold trim rails on top and bottom edges
  ctx.fillStyle = goldHex;
  ctx.fillRect(0, 0, 2048, 12);
  ctx.fillRect(0, 500, 2048, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createWaterTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#13597A');
  grad.addColorStop(0.5, '#1D7DA3');
  grad.addColorStop(1, '#125372');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Flowing stylized river current streaks & foam shimmer
  for (let i = 0; i < 65; i++) {
    const x = (i * 73) % 512;
    const y = (i * 41) % 512;
    const len = 42 + (i % 4) * 26;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(218, 246, 255, 0.34)' : 'rgba(134, 219, 247, 0.22)';
    ctx.lineWidth = 2 + (i % 3);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len * 0.5, y + Math.sin(i) * 8, x + len, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBannerTexture(
  label: string,
  primaryHex: string,
  goldHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 1024, 192);

  // Checkered left/right accent cuffs
  const sq = 24;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 3; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? goldHex : '#FAF6F7';
      ctx.fillRect(c * sq, r * sq, sq, sq);
      ctx.fillRect(1024 - (c + 1) * sq, r * sq, sq, sq);
    }
  }

  // Gold horizontal trim borders
  ctx.fillStyle = goldHex;
  ctx.fillRect(0, 0, 1024, 12);
  ctx.fillRect(0, 180, 1024, 12);

  // Bold formal typography
  ctx.fillStyle = '#FAF6F7';
  ctx.font = '700 84px "Playfair Display", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 512, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createClockFaceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFF7DF';
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#C99B44';
  ctx.lineWidth = 10;
  ctx.stroke();

  // Hour ticks
  ctx.strokeStyle = '#2B1B18';
  ctx.lineWidth = 6;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
    ctx.lineTo(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104);
    ctx.stroke();
  }

  // Clock hands (10:10 gala poise)
  ctx.lineCap = 'round';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(86, 98);
  ctx.stroke();

  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(182, 92);
  ctx.stroke();

  ctx.fillStyle = '#B51A3E';
  ctx.beginPath();
  ctx.arc(128, 128, 10, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ============================================================================
// COMPOSITE 3D VILLAGE HOUSES, CLOCK TOWER, ARCHES & STREET LAMPS
// ============================================================================

export interface VillageMaterials {
  wallMats: THREE.MeshStandardMaterial[];
  roofMats: THREE.MeshStandardMaterial[];
  stoneMat: THREE.MeshStandardMaterial;
  timberMat: THREE.MeshStandardMaterial;
  windowGlowMat: THREE.MeshStandardMaterial;
  snowCapMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  brickMat: THREE.MeshStandardMaterial;
}

export function createVillageMaterials(isSnowy: boolean, primaryHex: string, goldHex: string): VillageMaterials {
  const wallColors = ['#F2E6D8', '#E9D5C4', '#D8C7B8', '#E6DFD5', '#DFC9C2', '#D2DCE2'];
  const roofColors = isSnowy
    ? ['#5C1B2D', '#263B4D', '#254238', '#4A2B26']
    : [primaryHex, '#31445E', '#7A3B2E', '#2A4E43'];

  return {
    wallMats: wallColors.map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.84, metalness: 0.03 })
    ),
    roofMats: roofColors.map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.56, metalness: 0.08 })
    ),
    stoneMat: new THREE.MeshStandardMaterial({ color: '#6E6966', roughness: 0.92, metalness: 0.04 }),
    timberMat: new THREE.MeshStandardMaterial({ color: '#4B3224', roughness: 0.82, metalness: 0.05 }),
    windowGlowMat: new THREE.MeshStandardMaterial({
      color: '#FFE6A8',
      emissive: '#FFB84D',
      emissiveIntensity: 1.55,
      roughness: 0.2,
      metalness: 0.1,
    }),
    snowCapMat: new THREE.MeshStandardMaterial({ color: '#F2F6FC', roughness: 0.72, metalness: 0.04 }),
    goldMat: new THREE.MeshStandardMaterial({ color: goldHex, roughness: 0.24, metalness: 0.88 }),
    brickMat: new THREE.MeshStandardMaterial({ color: '#7D3B32', roughness: 0.88, metalness: 0.02 }),
  };
}

/**
 * Builds a grounded 8-part procedural 3D village house / chalet / townhouse.
 * Pivot is bottom-center (y = 0) with deep plinth skirt to embed cleanly into slopes.
 */
export function createVillageHouse(
  mats: VillageMaterials,
  seed: number,
  isSnowy: boolean
): THREE.Group {
  const group = new THREE.Group();

  const w = 3.4 + (seed % 3) * 0.75;
  const h = 2.6 + (seed % 2) * 1.15;
  const d = 3.1 + ((seed + 1) % 3) * 0.55;
  const roofH = 1.7 + (seed % 2) * 0.55;

  const wallMat = mats.wallMats[seed % mats.wallMats.length];
  const roofMat = mats.roofMats[seed % mats.roofMats.length];

  // 1. Stone foundation plinth (extends slightly below y=0 to stay flush on hills)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 1.1, d + 0.34), mats.stoneMat);
  plinth.position.y = 0.05;
  plinth.receiveShadow = true;
  group.add(plinth);

  // 2. Main house body
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = 0.6 + h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // 3. Overhanging pitched gable roof via ExtrudeGeometry
  const roofShape = new THREE.Shape();
  const halfW = w * 0.5 + 0.36;
  roofShape.moveTo(-halfW, 0);
  roofShape.lineTo(halfW, 0);
  roofShape.lineTo(0, roofH);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: d + 0.58,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -(d + 0.58) / 2);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 0.6 + h - 0.05;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  // Optional snow drift cap on roof slopes in winter reindeer mode
  if (isSnowy) {
    const snowCapShape = new THREE.Shape();
    snowCapShape.moveTo(-halfW + 0.1, 0.08);
    snowCapShape.lineTo(0, roofH + 0.14);
    snowCapShape.lineTo(halfW - 0.1, 0.08);
    snowCapShape.lineTo(halfW - 0.25, 0.02);
    snowCapShape.lineTo(0, roofH - 0.04);
    snowCapShape.lineTo(-halfW + 0.25, 0.02);
    snowCapShape.closePath();

    const snowGeo = new THREE.ExtrudeGeometry(snowCapShape, {
      depth: d + 0.64,
      bevelEnabled: false,
    });
    snowGeo.translate(0, 0, -(d + 0.64) / 2);
    const snowCap = new THREE.Mesh(snowGeo, mats.snowCapMat);
    snowCap.position.y = 0.6 + h - 0.02;
    group.add(snowCap);
  }

  // 4. Brick chimney + stone cap
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.5, 0.55), mats.brickMat);
  chimney.position.set(w * 0.25, 0.6 + h + roofH * 0.55, -d * 0.18);
  chimney.castShadow = true;
  group.add(chimney);

  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.68), mats.stoneMat);
  chimneyCap.position.set(w * 0.25, 0.6 + h + roofH * 0.55 + 0.78, -d * 0.18);
  group.add(chimneyCap);

  // 5. Front timber doorway + porch overhang (faces +Z toward race track)
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.32, 0.12), mats.timberMat);
  door.position.set(0, 0.6 + 0.66, d / 2 + 0.03);
  group.add(door);

  const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.12, 0.72), roofMat);
  porchRoof.position.set(0, 0.6 + 1.44, d / 2 + 0.3);
  porchRoof.rotation.x = 0.18;
  group.add(porchRoof);

  // 6. Warm glowing framed windows (front + side facades)
  const winW = 0.62;
  const winH = 0.74;
  const addWindow = (wx: number, wy: number, wz: number, rotY = 0) => {
    const winGroup = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.14, winH + 0.14, 0.08), mats.timberMat);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(winW, winH, 0.1), mats.windowGlowMat);
    winGroup.add(frame, pane);
    winGroup.position.set(wx, wy, wz);
    winGroup.rotation.y = rotY;
    group.add(winGroup);
  };

  // Lower front flanking windows
  addWindow(-w * 0.3, 0.6 + 1.05, d / 2 + 0.02);
  addWindow(w * 0.3, 0.6 + 1.05, d / 2 + 0.02);

  // Upper story windows if taller townhouse
  if (h > 3.1) {
    addWindow(-w * 0.28, 0.6 + h - 0.85, d / 2 + 0.02);
    addWindow(0, 0.6 + h - 0.85, d / 2 + 0.02);
    addWindow(w * 0.28, 0.6 + h - 0.85, d / 2 + 0.02);
  }

  // Side windows
  addWindow(w / 2 + 0.02, 0.6 + 1.15, 0, Math.PI / 2);
  addWindow(-w / 2 - 0.02, 0.6 + 1.15, 0, -Math.PI / 2);

  // Gable attic window
  addWindow(0, 0.6 + h + roofH * 0.38, d / 2 + 0.04);

  return group;
}

/**
 * Grand Landmark Clock Tower beside the Finish Plaza
 */
export function createGrandClockTower(
  mats: VillageMaterials,
  maxAnisotropy: number
): THREE.Group {
  const group = new THREE.Group();

  const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.2, 4.4), mats.stoneMat);
  base.position.y = 0.6;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const shaft = new THREE.Mesh(new THREE.BoxGeometry(3.4, 8.8, 3.4), mats.wallMats[0]);
  shaft.position.y = 1.7 + 4.4;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  group.add(shaft);

  // Cornice collar
  const collar = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.45, 3.9), mats.stoneMat);
  collar.position.y = 10.6;
  group.add(collar);

  // Belfry lantern box
  const belfry = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.2, 2.8), mats.windowGlowMat);
  belfry.position.y = 11.9;
  group.add(belfry);

  // Spire pyramid
  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.35, 4.6, 4), mats.roofMats[0]);
  spire.rotation.y = Math.PI / 4;
  spire.position.y = 13.0 + 2.3;
  spire.castShadow = true;
  group.add(spire);

  // Gold finial orb
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 14), mats.goldMat);
  finial.position.y = 17.75;
  group.add(finial);

  // Glowing clock faces (front & side)
  const clockTex = createClockFaceTexture(maxAnisotropy);
  const clockMat = new THREE.MeshStandardMaterial({
    map: clockTex,
    emissive: '#FFE8B0',
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  const dialGeo = new THREE.CircleGeometry(1.12, 28);
  const frontDial = new THREE.Mesh(dialGeo, clockMat);
  frontDial.position.set(0, 8.5, 1.74);
  group.add(frontDial);

  const leftDial = new THREE.Mesh(dialGeo, clockMat);
  leftDial.position.set(-1.74, 8.5, 0);
  leftDial.rotation.y = -Math.PI / 2;
  group.add(leftDial);

  return group;
}

/**
 * Ceremonial Start / Finish Arch spanning the entire 3D course
 */
export function createRaceArch(
  label: string,
  primaryHex: string,
  goldHex: string,
  maxAnisotropy: number
): THREE.Group {
  const group = new THREE.Group();
  const halfSpan = COURSE_HALF_WIDTH + 0.85;

  const goldMat = new THREE.MeshStandardMaterial({
    color: goldHex,
    roughness: 0.24,
    metalness: 0.86,
  });
  const pillarMat = new THREE.MeshStandardMaterial({
    color: primaryHex,
    roughness: 0.42,
    metalness: 0.18,
  });

  // Twin sculpted columns
  [-halfSpan, halfSpan].forEach((zPos) => {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.9, 1.25), goldMat);
    plinth.position.set(0, 0.45, zPos);
    plinth.castShadow = true;
    group.add(plinth);

    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 6.4, 16), pillarMat);
    col.position.set(0, 3.65, zPos);
    col.castShadow = true;
    group.add(col);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.45, 1.05), goldMat);
    cap.position.set(0, 7.0, zPos);
    group.add(cap);

    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), goldMat);
    orb.position.set(0, 7.75, zPos);
    group.add(orb);
  });

  // Overhead banner beam
  const bannerTex = createBannerTexture(label, primaryHex, goldHex, maxAnisotropy);
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.35,
    metalness: 0.12,
    emissive: '#FFFFFF',
    emissiveMap: bannerTex,
    emissiveIntensity: 0.28,
  });
  const spanLen = halfSpan * 2 + 0.8;
  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 1.65, spanLen),
    [bannerMat, bannerMat, goldMat, goldMat, goldMat, goldMat]
  );
  beam.position.set(0, 6.55, 0);
  beam.castShadow = true;
  group.add(beam);

  return group;
}

/**
 * Vintage 3D Street Lamp along the course promenade
 */
export function createStreetLamp(goldMat: THREE.MeshStandardMaterial, lampGlowMat: THREE.MeshStandardMaterial): THREE.Group {
  const group = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: '#1F222A', roughness: 0.48, metalness: 0.72 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.7, 10), postMat);
  base.position.y = 0.35;
  group.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 3.4, 10), postMat);
  pole.position.y = 2.4;
  pole.castShadow = true;
  group.add(pole);

  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), lampGlowMat);
  globe.position.y = 4.28;
  group.add(globe);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.28, 8), goldMat);
  cap.position.y = 4.6;
  group.add(cap);

  return group;
}

// ============================================================================
// COMPOSITE MULTI-PART 3D RACER GEOMETRIES (GPU InstancedMesh Ready)
// All models face +X with bottom pivot at y = 0
// ============================================================================

export interface ReindeerGeometries {
  body: THREE.BufferGeometry;
  antlers: THREE.BufferGeometry;
  saddle: THREE.BufferGeometry;
  frontLegs: THREE.BufferGeometry;
  hindLegs: THREE.BufferGeometry;
  nose: THREE.BufferGeometry;
}

export function buildReindeerGeometries(): ReindeerGeometries {
  const body = mergeParts([
    // Sculpted horizontal torso
    prepPart(new THREE.CapsuleGeometry(0.28, 0.62, 6, 12), 0, 0.62, 0, 0, 0, Math.PI / 2),
    // Upright graceful neck
    prepPart(new THREE.CapsuleGeometry(0.14, 0.38, 5, 10), 0.38, 0.96, 0, 0, 0, -0.35),
    // Head + tapered snout
    prepPart(new THREE.SphereGeometry(0.19, 12, 10), 0.52, 1.2, 0, 0, 0, 0, 1.25, 0.92, 0.88),
    prepPart(new THREE.CylinderGeometry(0.08, 0.13, 0.28, 10), 0.72, 1.16, 0, 0, 0, Math.PI / 2 + 0.15),
    // Ears
    prepPart(new THREE.ConeGeometry(0.06, 0.18, 6), 0.44, 1.35, 0.13, 0.35, 0, 0.3),
    prepPart(new THREE.ConeGeometry(0.06, 0.18, 6), 0.44, 1.35, -0.13, -0.35, 0, 0.3),
    // Short tufted tail
    prepPart(new THREE.ConeGeometry(0.08, 0.22, 6), -0.52, 0.72, 0, 0, 0, 0.95),
  ]);

  const antlers = mergeParts([
    // Left antler main stem + 2 tines
    prepPart(new THREE.CylinderGeometry(0.022, 0.032, 0.48, 6), 0.48, 1.54, 0.14, 0.34, 0, 0.25),
    prepPart(new THREE.CylinderGeometry(0.015, 0.022, 0.22, 6), 0.55, 1.62, 0.2, 0.55, 0, -0.35),
    prepPart(new THREE.CylinderGeometry(0.015, 0.02, 0.18, 6), 0.41, 1.68, 0.21, 0.42, 0, 0.55),
    // Right antler main stem + 2 tines
    prepPart(new THREE.CylinderGeometry(0.022, 0.032, 0.48, 6), 0.48, 1.54, -0.14, -0.34, 0, 0.25),
    prepPart(new THREE.CylinderGeometry(0.015, 0.022, 0.22, 6), 0.55, 1.62, -0.2, -0.55, 0, -0.35),
    prepPart(new THREE.CylinderGeometry(0.015, 0.02, 0.18, 6), 0.41, 1.68, -0.21, -0.42, 0, 0.55),
  ]);

  const saddle = mergeParts([
    // Gala saddle blanket draped across back (colored per participant)
    prepPart(new THREE.BoxGeometry(0.56, 0.24, 0.62), -0.02, 0.72, 0),
    // Festive neck collar ribbon
    prepPart(new THREE.TorusGeometry(0.17, 0.04, 8, 14), 0.36, 0.92, 0, Math.PI / 2, 0.35, 0),
  ]);

  // Pivoted around y = 0.52 (shoulder/hip) so we can rotate cleanly during gallop!
  const frontLegs = mergeParts([
    prepPart(new THREE.CylinderGeometry(0.045, 0.055, 0.56, 8), 0, -0.26, 0.15),
    prepPart(new THREE.CylinderGeometry(0.045, 0.055, 0.56, 8), 0, -0.26, -0.15),
  ]);

  const hindLegs = mergeParts([
    prepPart(new THREE.CylinderGeometry(0.05, 0.058, 0.56, 8), 0, -0.26, 0.15),
    prepPart(new THREE.CylinderGeometry(0.05, 0.058, 0.56, 8), 0, -0.26, -0.15),
  ]);

  const nose = mergeParts([
    prepPart(new THREE.SphereGeometry(0.075, 10, 8), 0.86, 1.15, 0),
    prepPart(new THREE.SphereGeometry(0.055, 8, 8), 0.48, 0.8, 0), // golden sleigh bell
  ]);

  return { body, antlers, saddle, frontLegs, hindLegs, nose };
}

export interface DuckGeometries {
  body: THREE.BufferGeometry;
  bill: THREE.BufferGeometry;
  accent: THREE.BufferGeometry;
  eyes: THREE.BufferGeometry;
  wake: THREE.BufferGeometry;
}

export function buildDuckGeometries(): DuckGeometries {
  const body = mergeParts([
    // Plump floating rubber duck body
    prepPart(new THREE.SphereGeometry(0.46, 16, 12), -0.04, 0.34, 0, 0, 0, 0, 1.32, 0.84, 0.96),
    // Cute upturned tail
    prepPart(new THREE.ConeGeometry(0.22, 0.44, 10), -0.58, 0.52, 0, 0, 0, 0.72),
    // Smooth neck connector
    prepPart(new THREE.CylinderGeometry(0.18, 0.24, 0.28, 12), 0.32, 0.66, 0, 0, 0, -0.18),
    // Round cheerful head
    prepPart(new THREE.SphereGeometry(0.32, 16, 12), 0.38, 0.94, 0),
    // Cute top feather tuft
    prepPart(new THREE.ConeGeometry(0.07, 0.18, 8), 0.34, 1.28, 0, 0, 0, 0.35),
  ]);

  const bill = mergeParts([
    // Sculpted rounded upper & lower duck bill
    prepPart(new THREE.SphereGeometry(0.18, 12, 10), 0.72, 0.9, 0, 0, 0, -0.08, 1.35, 0.46, 0.92),
    prepPart(new THREE.SphereGeometry(0.13, 10, 8), 0.68, 0.84, 0, 0, 0, 0.08, 1.2, 0.34, 0.8),
  ]);

  const accent = mergeParts([
    // Sculpted left & right side wings + racing bandana (colored per participant via setColorAt!)
    prepPart(new THREE.SphereGeometry(0.26, 12, 10), -0.05, 0.42, 0.41, 0.15, 0.12, -0.15, 1.35, 0.58, 0.36),
    prepPart(new THREE.SphereGeometry(0.26, 12, 10), -0.05, 0.42, -0.41, -0.15, -0.12, -0.15, 1.35, 0.58, 0.36),
    // Cute racing headband / collar ribbon
    prepPart(new THREE.TorusGeometry(0.24, 0.048, 8, 16), 0.33, 0.66, 0, Math.PI / 2, 0, 0),
  ]);

  const eyes = mergeParts([
    prepPart(new THREE.SphereGeometry(0.055, 8, 8), 0.56, 1.03, 0.21),
    prepPart(new THREE.SphereGeometry(0.055, 8, 8), 0.56, 1.03, -0.21),
  ]);

  const wake = mergeParts([
    prepPart(new THREE.RingGeometry(0.46, 0.64, 18), -0.12, 0.04, 0, -Math.PI / 2, 0, 0, 1.4, 1, 1),
  ]);

  return { body, bill, accent, eyes, wake };
}

export interface CometGeometries {
  hull: THREE.BufferGeometry;
  core: THREE.BufferGeometry;
  fins: THREE.BufferGeometry;
  halo: THREE.BufferGeometry;
}

export function buildCometGeometries(): CometGeometries {
  // Lathe gala lantern / sleek starlight yacht vessel
  const hull = mergeParts([
    prepPart(new THREE.ConeGeometry(0.32, 1.25, 8), 0.1, 0.62, 0, 0, 0, -Math.PI / 2),
    prepPart(new THREE.ConeGeometry(0.32, 0.58, 8), -0.8, 0.62, 0, 0, 0, Math.PI / 2),
  ]);

  const core = mergeParts([
    prepPart(new THREE.OctahedronGeometry(0.34, 0), -0.08, 0.66, 0, 0, 0, 0, 1.35, 0.95, 0.95),
  ]);

  const fins = mergeParts([
    // Swept gold side wings + dorsal crest
    prepPart(new THREE.BoxGeometry(0.55, 0.05, 1.05), -0.22, 0.6, 0, 0, 0, 0.08),
    prepPart(new THREE.ConeGeometry(0.14, 0.44, 4), -0.22, 0.96, 0, 0, 0, 0.35),
  ]);

  const halo = mergeParts([
    prepPart(new THREE.TorusGeometry(0.42, 0.038, 8, 20), -0.35, 0.62, 0, 0, Math.PI / 2, 0),
  ]);

  return { hull, core, fins, halo };
}
