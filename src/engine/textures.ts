import * as THREE from 'three';

/**
 * High-detail procedural PBR texture generator for The Last Escape.
 * Produces paired color (sRGB), bump (linear), roughness (linear), and alpha maps
 * with weathering, grime, cracks, damp leaks, peeling plaster, and antique wear.
 * Zero external image URLs — 100% offline.
 */

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function configureTex(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
  isSRGB: boolean,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(Math.max(maxAnisotropy, 1), 8);
  tex.needsUpdate = true;
  return tex;
}

function addGrimeNoise(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  count: number,
  alpha: number,
  seed: number,
  dark = true,
) {
  const rng = seededRand(seed);
  for (let i = 0; i < count; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 4 + rng() * 34;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const col = dark ? '8,7,6' : '110,104,96';
    g.addColorStop(0, `rgba(${col},${alpha * (0.4 + rng() * 0.6)})`);
    g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

export function createWoodFloorPBR(
  maxAniso: number,
  repeatX = 4,
  repeatY = 4,
): PBRTextureSet {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bCtx = b.getContext('2d')!;

  const r = document.createElement('canvas');
  r.width = size;
  r.height = size;
  const rCtx = r.getContext('2d')!;

  const rng = seededRand(4021);
  ctx.fillStyle = '#18120e';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#303030';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d8d8d8';
  rCtx.fillRect(0, 0, size, size);

  const planks = 8;
  const ph = size / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * ph;
    const baseR = 36 + Math.floor(rng() * 18);
    const baseG = 26 + Math.floor(rng() * 13);
    const baseB = 19 + Math.floor(rng() * 9);
    ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
    ctx.fillRect(0, y + 2, size, ph - 3);

    const bVal = 155 + Math.floor(rng() * 45);
    bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bCtx.fillRect(0, y + 2, size, ph - 3);

    const rVal = 155 + Math.floor(rng() * 70);
    rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    rCtx.fillRect(0, y + 2, size, ph - 3);

    // Fine wood grain fibers
    for (let g = 0; g < 16; g++) {
      const gy = y + 3 + (g / 16) * (ph - 6);
      const wave = (rng() - 0.5) * 6;
      ctx.strokeStyle = `rgba(10,7,4,${0.18 + rng() * 0.25})`;
      ctx.lineWidth = 0.8 + rng() * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(size * 0.33, gy + wave, size * 0.66, gy - wave, size, gy);
      ctx.stroke();

      bCtx.strokeStyle = `rgba(60,60,60,${0.25 + rng() * 0.2})`;
      bCtx.lineWidth = 1;
      bCtx.beginPath();
      bCtx.moveTo(0, gy);
      bCtx.bezierCurveTo(size * 0.33, gy + wave, size * 0.66, gy - wave, size, gy);
      bCtx.stroke();
    }

    // Knots
    if (rng() > 0.35) {
      const kx = 50 + rng() * (size - 100);
      const ky = y + ph * (0.25 + rng() * 0.5);
      const kg = ctx.createRadialGradient(kx, ky, 1, kx, ky, 9);
      kg.addColorStop(0, 'rgba(12,8,5,0.85)');
      kg.addColorStop(1, 'rgba(12,8,5,0)');
      ctx.fillStyle = kg;
      ctx.fillRect(kx - 10, ky - 10, 20, 20);
    }

    // Cross joint seams + rusty nails
    const jx = 60 + Math.floor(rng() * (size - 120));
    ctx.fillStyle = '#090604';
    ctx.fillRect(jx, y, 3, ph);
    bCtx.fillStyle = '#0a0a0a';
    bCtx.fillRect(jx, y, 3, ph);

    ctx.fillStyle = '#151210';
    for (const nx of [jx - 10, jx + 12]) {
      ctx.beginPath();
      ctx.arc(nx, y + 10, 2.1, 0, Math.PI * 2);
      ctx.arc(nx, y + ph - 10, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillRect(0, y, size, 2.5);
    bCtx.fillRect(0, y, size, 2.5);
  }

  // Damp scuffs, dust, worn patches
  addGrimeNoise(ctx, size, size, 65, 0.32, 881);
  addGrimeNoise(rCtx, size, size, 45, 0.35, 991, true);

  return {
    map: configureTex(c, repeatX, repeatY, maxAniso, true),
    bumpMap: configureTex(b, repeatX, repeatY, maxAniso, false),
    roughnessMap: configureTex(r, repeatX, repeatY, maxAniso, false),
  };
}

export function createDamagedWallPBR(
  wallHex: string,
  accentHex: string,
  maxAniso: number,
  repeatX = 2,
  repeatY = 1,
): PBRTextureSet {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bCtx = b.getContext('2d')!;

  const rng = seededRand(
    wallHex.charCodeAt(1) * 131 + accentHex.charCodeAt(2) * 37,
  );

  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);

  // Subtle faded gothic damask stripes
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.065;
  for (let x = 0; x < size; x += 64) {
    ctx.fillRect(x + 12, 0, 14, size);
    ctx.fillRect(x + 42, 0, 5, size);
  }
  ctx.globalAlpha = 0.08;
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 2;
  for (let y = 0; y < 340; y += 64) {
    for (let x = 0; x < size; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x + 32, y + 8);
      ctx.lineTo(x + 54, y + 32);
      ctx.lineTo(x + 32, y + 56);
      ctx.lineTo(x + 10, y + 32);
      ctx.closePath();
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  // Exposed cracked plaster patches (weathered haunted mansion look)
  for (let p = 0; p < 5; p++) {
    const px = rng() * size;
    const py = 40 + rng() * 260;
    const pw = 45 + rng() * 90;
    const ph = 30 + rng() * 65;
    ctx.fillStyle = 'rgba(26,23,21,0.58)';
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let k = 1; k <= 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      const rad = 0.55 + rng() * 0.45;
      ctx.lineTo(px + Math.cos(a) * pw * 0.5 * rad, py + Math.sin(a) * ph * 0.5 * rad);
    }
    ctx.closePath();
    ctx.fill();

    // Inner stone peeking through peeling wallpaper
    ctx.fillStyle = 'rgba(42,38,34,0.42)';
    ctx.fillRect(px - pw * 0.16, py - ph * 0.12, pw * 0.32, ph * 0.24);
    bCtx.fillStyle = '#383838';
    bCtx.beginPath();
    bCtx.arc(px, py, pw * 0.28, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Vertical water leaks & damp stains from ceiling
  for (let i = 0; i < 14; i++) {
    const sx = rng() * size;
    const len = 80 + rng() * 240;
    const sw = 3 + rng() * 14;
    const sg = ctx.createLinearGradient(sx, 0, sx, len);
    sg.addColorStop(0, 'rgba(6,8,6,0.58)');
    sg.addColorStop(1, 'rgba(6,8,6,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sx - sw / 2, 0, sw, len);
  }

  // Fine wall cracks
  ctx.strokeStyle = 'rgba(8,6,5,0.72)';
  bCtx.strokeStyle = '#181818';
  for (let k = 0; k < 6; k++) {
    let cx = rng() * size;
    let cy = rng() * 320;
    ctx.lineWidth = 1.4;
    bCtx.lineWidth = 2.4;
    ctx.beginPath();
    bCtx.beginPath();
    ctx.moveTo(cx, cy);
    bCtx.moveTo(cx, cy);
    for (let s = 0; s < 7; s++) {
      cx += (rng() - 0.5) * 32;
      cy += 10 + rng() * 24;
      ctx.lineTo(cx, cy);
      bCtx.lineTo(cx, cy);
    }
    ctx.stroke();
    bCtx.stroke();
  }

  // Dark weathered wood wainscoting on lower third
  const wy = 342;
  ctx.fillStyle = '#17110d';
  ctx.fillRect(0, wy, size, size - wy);
  bCtx.fillStyle = '#b4b4b4';
  bCtx.fillRect(0, wy, size, size - wy);

  // Chair rail molding
  ctx.fillStyle = '#2d221b';
  ctx.fillRect(0, wy - 4, size, 12);
  ctx.fillStyle = '#0d0907';
  ctx.fillRect(0, wy + 8, size, 4);
  bCtx.fillStyle = '#efefef';
  bCtx.fillRect(0, wy - 4, size, 12);

  for (let x = 14; x < size; x += 96) {
    ctx.fillStyle = '#120d0a';
    ctx.fillRect(x, wy + 22, 68, 122);
    ctx.strokeStyle = '#2c2019';
    ctx.lineWidth = 5;
    ctx.strokeRect(x, wy + 22, 68, 122);
    bCtx.strokeStyle = '#e0e0e0';
    bCtx.lineWidth = 5;
    bCtx.strokeRect(x, wy + 22, 68, 122);
  }

  // Grime & heavy floor/ceiling shadow AO bands
  addGrimeNoise(ctx, size, size, 70, 0.34, 712);
  const ao = ctx.createLinearGradient(0, 0, 0, size);
  ao.addColorStop(0, 'rgba(0,0,0,0.62)');
  ao.addColorStop(0.2, 'rgba(0,0,0,0.08)');
  ao.addColorStop(0.75, 'rgba(0,0,0,0.12)');
  ao.addColorStop(1, 'rgba(0,0,0,0.72)');
  ctx.fillStyle = ao;
  ctx.fillRect(0, 0, size, size);

  return {
    map: configureTex(c, repeatX, repeatY, maxAniso, true),
    bumpMap: configureTex(b, repeatX, repeatY, maxAniso, false),
  };
}

export function createStonePBR(
  maxAniso: number,
  repeatX = 4,
  repeatY = 2,
): PBRTextureSet {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bCtx = b.getContext('2d')!;

  const rng = seededRand(1319);
  ctx.fillStyle = '#0e1014';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#181818';
  bCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : 48;
    for (let x = -48; x < size + 48; x += 96) {
      const shade = 30 + Math.floor(rng() * 24);
      const moss = rng() > 0.72 ? 8 : 0;
      ctx.fillStyle = `rgb(${shade},${shade + 2 + moss},${shade + 7})`;
      ctx.fillRect(x + offset + 3, r * rh + 3, 90, rh - 6);

      const bv = 135 + Math.floor(rng() * 85);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x + offset + 3, r * rh + 3, 90, rh - 6);
    }
  }
  addGrimeNoise(ctx, size, size, 90, 0.36, 513);
  addGrimeNoise(bCtx, size, size, 80, 0.28, 613);

  return {
    map: configureTex(c, repeatX, repeatY, maxAniso, true),
    bumpMap: configureTex(b, repeatX, repeatY, maxAniso, false),
  };
}

export function createDoorWoodPBR(maxAniso: number): PBRTextureSet {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bCtx = b.getContext('2d')!;

  ctx.fillStyle = '#241710';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);

  const rng = seededRand(887);
  for (let x = 0; x < size; x += 64) {
    const shade = 30 + Math.floor(rng() * 14);
    ctx.fillStyle = `rgb(${shade + 10},${shade},${shade - 8})`;
    ctx.fillRect(x + 2, 0, 60, size);
    ctx.fillStyle = '#0e0805';
    ctx.fillRect(x, 0, 3, size);
    bCtx.fillStyle = '#151515';
    bCtx.fillRect(x, 0, 3, size);
  }

  // Carved gothic recessed panels
  const drawPanel = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = '#170e09';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#382519';
    ctx.lineWidth = 8;
    ctx.strokeRect(x, y, w, h);
    bCtx.fillStyle = '#404040';
    bCtx.fillRect(x, y, w, h);
    bCtx.strokeStyle = '#f0f0f0';
    bCtx.lineWidth = 8;
    bCtx.strokeRect(x, y, w, h);
  };
  drawPanel(48, 42, 176, 180);
  drawPanel(288, 42, 176, 180);
  drawPanel(48, 272, 176, 195);
  drawPanel(288, 272, 176, 195);

  // Iron hinge straps + rivets
  ctx.fillStyle = '#1c1d21';
  ctx.fillRect(0, 88, 170, 26);
  ctx.fillRect(0, 390, 170, 26);
  bCtx.fillStyle = '#ffffff';
  bCtx.fillRect(0, 88, 170, 26);
  bCtx.fillRect(0, 390, 170, 26);

  addGrimeNoise(ctx, size, size, 55, 0.3, 307);

  return {
    map: configureTex(c, 1, 1, maxAniso, true),
    bumpMap: configureTex(b, 1, 1, maxAniso, false),
  };
}

export function createGhostFaceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Pale ashen porcelain skin with shadowed edges
  const bg = ctx.createRadialGradient(128, 118, 20, 128, 128, 128);
  bg.addColorStop(0, '#c6ced6');
  bg.addColorStop(0.55, '#89949e');
  bg.addColorStop(1, '#14171c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  // Sunken gaunt eye sockets (dark hollow shadows, non-gory)
  const drawSocket = (cx: number, cy: number) => {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
    g.addColorStop(0, '#040507');
    g.addColorStop(0.55, '#0b0e14');
    g.addColorStop(1, 'rgba(20,24,30,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 28, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    // Faint eerie pinpoint reflection inside eye socket
    const ig = ctx.createRadialGradient(cx, cy + 1, 1, cx, cy + 1, 7);
    ig.addColorStop(0, 'rgba(210,235,255,0.95)');
    ig.addColorStop(1, 'rgba(110,160,210,0)');
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.arc(cx, cy + 1, 7, 0, Math.PI * 2);
    ctx.fill();
  };
  drawSocket(88, 108);
  drawSocket(168, 108);

  // Gaunt nose shadow
  ctx.fillStyle = 'rgba(10,12,16,0.65)';
  ctx.beginPath();
  ctx.moveTo(128, 116);
  ctx.lineTo(118, 152);
  ctx.lineTo(138, 152);
  ctx.closePath();
  ctx.fill();

  // Hollow cheek shadows
  for (const x of [66, 190]) {
    const cg = ctx.createRadialGradient(x, 165, 2, x, 165, 34);
    cg.addColorStop(0, 'rgba(10,12,16,0.55)');
    cg.addColorStop(1, 'rgba(10,12,16,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(x - 36, 130, 72, 72);
  }

  // Faint shadowed parted mouth
  const mg = ctx.createRadialGradient(128, 188, 4, 128, 188, 28);
  mg.addColorStop(0, 'rgba(4,5,8,0.95)');
  mg.addColorStop(0.65, 'rgba(14,16,22,0.72)');
  mg.addColorStop(1, 'rgba(14,16,22,0)');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.ellipse(128, 188, 22, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle cracked porcelain veins
  ctx.strokeStyle = 'rgba(18,20,26,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(86, 136);
  ctx.lineTo(78, 158);
  ctx.lineTo(84, 178);
  ctx.moveTo(166, 76);
  ctx.lineTo(156, 56);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createGhostShroudAlpha(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const rng = seededRand(6661);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 512);

  // Tattered shredded bottom hem
  const grad = ctx.createLinearGradient(0, 260, 0, 512);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 260, 256, 252);

  for (let i = 0; i < 36; i++) {
    const x = rng() * 256;
    const w = 6 + rng() * 14;
    const topY = 230 + rng() * 180;
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.moveTo(x, 512);
    ctx.lineTo(x + w * 0.5, topY);
    ctx.lineTo(x + w, 512);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle vertical decay tears in fabric
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.2 + rng() * 0.45})`;
    ctx.fillRect(rng() * 256, 80 + rng() * 320, 2 + rng() * 4, 40 + rng() * 120);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function createRugTexture(accentHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#261113';
  ctx.fillRect(0, 0, 256, 512);

  ctx.strokeStyle = '#6e5630';
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, 220, 476);

  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.38;
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, 184, 440);
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#361619';
  ctx.beginPath();
  ctx.moveTo(128, 120);
  ctx.lineTo(194, 256);
  ctx.lineTo(128, 392);
  ctx.lineTo(62, 256);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#806438';
  ctx.lineWidth = 3;
  ctx.stroke();

  addGrimeNoise(ctx, 256, 512, 48, 0.42, 421);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createPaintingTexture(
  roomId: number,
  accentHex: string,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 192);
  grad.addColorStop(0, '#0a0f19');
  grad.addColorStop(1, '#1d1617');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 192);

  // Misty moon
  const mg = ctx.createRadialGradient(
    64 + ((roomId * 29) % 128),
    54,
    2,
    64 + ((roomId * 29) % 128),
    54,
    38,
  );
  mg.addColorStop(0, '#cfdbe8');
  mg.addColorStop(0.45, 'rgba(130,155,185,0.45)');
  mg.addColorStop(1, 'rgba(20,26,38,0)');
  ctx.fillStyle = mg;
  ctx.fillRect(0, 0, 256, 120);

  // Haunting gothic silhouette
  ctx.fillStyle = '#07080c';
  ctx.beginPath();
  ctx.moveTo(0, 192);
  ctx.lineTo(0, 126);
  ctx.lineTo(75, 118);
  ctx.lineTo(128, 66);
  ctx.lineTo(156, 122);
  ctx.lineTo(256, 134);
  ctx.lineTo(256, 192);
  ctx.closePath();
  ctx.fill();

  addGrimeNoise(ctx, 256, 192, 22, 0.35, roomId * 91);

  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.85;
  ctx.font = '600 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Room ${roomId}`, 128, 170);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createDoorPlateTexture(
  label: string,
  subLabel: string,
  accentHex: string,
  unlocked: boolean,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = unlocked ? '#1b1610' : '#121318';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = unlocked ? '#b88f4c' : '#4a4e59';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 88);

  ctx.fillStyle = unlocked ? '#e6c380' : '#a8aeb8';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 128, 42);

  ctx.fillStyle = accentHex;
  ctx.font = '15px sans-serif';
  ctx.fillText(subLabel.slice(0, 24), 128, 70);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createChalkboardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#151f1a';
  ctx.fillRect(0, 0, 512, 256);
  addGrimeNoise(ctx, 512, 256, 36, 0.25, 314, false);

  ctx.fillStyle = 'rgba(220,228,220,0.62)';
  ctx.font = '20px monospace';
  ctx.fillText('#include <iostream>', 36, 56);
  ctx.fillText('int main() {', 36, 94);
  ctx.fillText('  std::cout << "Escape";', 36, 132);
  ctx.fillText('  return 0;', 36, 170);
  ctx.fillText('}', 36, 208);

  ctx.fillStyle = 'rgba(180,90,85,0.45)';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText('100 Rooms. Learn to Survive.', 215, 224);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createBrokenWindowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 384);
  grad.addColorStop(0, '#162436');
  grad.addColorStop(0.5, '#2d4666');
  grad.addColorStop(1, '#0d1520');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 384);

  // Rain streaks
  ctx.strokeStyle = 'rgba(195,215,240,0.22)';
  ctx.lineWidth = 1.5;
  const rng = seededRand(2026);
  for (let i = 0; i < 40; i++) {
    const x = rng() * 256;
    const y = rng() * 360;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 32);
    ctx.stroke();
  }

  // Cracked glass lines
  ctx.strokeStyle = 'rgba(210,225,240,0.55)';
  ctx.lineWidth = 2;
  const cx = 152;
  const cy = 148;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + rng() * 0.3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * (60 + rng() * 110), cy + Math.sin(a) * (60 + rng() * 140));
    ctx.stroke();
  }
  ctx.fillStyle = '#070a0f';
  ctx.beginPath();
  ctx.moveTo(cx - 18, cy - 12);
  ctx.lineTo(cx + 22, cy - 22);
  ctx.lineTo(cx + 12, cy + 28);
  ctx.lineTo(cx - 24, cy + 16);
  ctx.closePath();
  ctx.fill();

  // Mullion window frame bars
  ctx.fillStyle = '#120e0b';
  ctx.fillRect(0, 0, 14, 384);
  ctx.fillRect(242, 0, 14, 384);
  ctx.fillRect(0, 0, 256, 14);
  ctx.fillRect(0, 370, 256, 14);
  ctx.fillRect(122, 0, 12, 384);
  ctx.fillRect(0, 126, 256, 10);
  ctx.fillRect(0, 252, 256, 10);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.58, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Helper to adjust hex color brightness (-1..1).
 */
function shadeHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16) || 0xd9b092;
  const r = Math.min(255, Math.max(0, Math.round(((num >> 16) & 255) + 255 * amount)));
  const g = Math.min(255, Math.max(0, Math.round(((num >> 8) & 255) + 255 * amount)));
  const b = Math.min(255, Math.max(0, Math.round((num & 255) + 255 * amount)));
  return `rgb(${r},${g},${b})`;
}

/**
 * High-detail 512x512 painted realistic human face map aligned for a front-facing
 * SphereGeometry/Lathe head (face centered at UV u=0.5, v=0.5 on +Z when rotated -PI/2 Y).
 */
export function createRealisticFaceTexture(opts: {
  gender: 'boy' | 'girl';
  skinTone: string;
  eyeColor: string;
  hairColor: string;
}): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const base = opts.skinTone || '#d9b092';
  const darker = shadeHex(base, -0.14);
  const deep = shadeHex(base, -0.25);
  const light = shadeHex(base, 0.11);
  const isGirl = opts.gender === 'girl';

  // Base skin fill
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical head shading (warmer center face, slightly cooler/deeper jaw & forehead edges)
  const faceGlow = ctx.createRadialGradient(w * 0.5, h * 0.48, 20, w * 0.5, h * 0.5, 220);
  faceGlow.addColorStop(0, light);
  faceGlow.addColorStop(0.55, base);
  faceGlow.addColorStop(1, darker);
  ctx.fillStyle = faceGlow;
  ctx.fillRect(0, 0, w, h);

  // Soft pore/skin micro-variation for non-plastic look (full 360 wrap)
  const rng = seededRand(base.charCodeAt(1) * 137 + (isGirl ? 7 : 3));
  for (let i = 0; i < 650; i++) {
    const px = rng() * w;
    const py = rng() * h;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,245,235,0.035)' : 'rgba(60,30,20,0.038)';
    ctx.beginPath();
    ctx.arc(px, py, 0.8 + rng() * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Transform facial features horizontally for authentic human angular proportions on a 360-degree sphere UV
  ctx.save();
  ctx.translate(w * 0.5, 0);
  ctx.scale(0.56, 1.0);
  ctx.translate(-w * 0.5, 0);

  // Natural rosy cheek warmth
  [-1, 1].forEach((side) => {
    const cx = w * 0.5 + side * 68;
    const cy = h * 0.555;
    const blush = ctx.createRadialGradient(cx, cy, 4, cx, cy, 44);
    blush.addColorStop(0, isGirl ? 'rgba(198,92,88,0.28)' : 'rgba(182,92,82,0.16)');
    blush.addColorStop(1, 'rgba(198,92,88,0)');
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.arc(cx, cy, 44, 0, Math.PI * 2);
    ctx.fill();
  });

  // Subtle temple & jawline ambient occlusion
  [-1, 1].forEach((side) => {
    const tx = w * 0.5 + side * 145;
    const sg = ctx.createRadialGradient(tx, h * 0.55, 10, tx, h * 0.55, 110);
    sg.addColorStop(0, 'rgba(30,18,12,0.24)');
    sg.addColorStop(1, 'rgba(30,18,12,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, w, h);
  });

  // Chin cleft & under-jaw shadow
  const chinShade = ctx.createRadialGradient(w * 0.5, h * 0.72, 10, w * 0.5, h * 0.75, 90);
  chinShade.addColorStop(0, 'rgba(35,18,12,0.26)');
  chinShade.addColorStop(1, 'rgba(35,18,12,0)');
  ctx.fillStyle = chinShade;
  ctx.fillRect(0, h * 0.58, w, h * 0.42);

  // Subtle nose bridge & nostril shading
  const noseBridgeGrad = ctx.createLinearGradient(w * 0.5 - 24, 0, w * 0.5 + 24, 0);
  noseBridgeGrad.addColorStop(0, 'rgba(40,20,12,0.22)');
  noseBridgeGrad.addColorStop(0.35, 'rgba(255,244,232,0.16)');
  noseBridgeGrad.addColorStop(0.5, 'rgba(255,248,238,0.24)');
  noseBridgeGrad.addColorStop(0.65, 'rgba(255,244,232,0.14)');
  noseBridgeGrad.addColorStop(1, 'rgba(40,20,12,0.22)');
  ctx.fillStyle = noseBridgeGrad;
  ctx.beginPath();
  ctx.roundRect(w * 0.5 - 18, h * 0.43, 36, 76, 16);
  ctx.fill();

  // Nose tip highlight & soft underside shadow
  const tipShadow = ctx.createRadialGradient(w * 0.5, h * 0.585, 2, w * 0.5, h * 0.585, 24);
  tipShadow.addColorStop(0, 'rgba(55,25,18,0.34)');
  tipShadow.addColorStop(1, 'rgba(55,25,18,0)');
  ctx.fillStyle = tipShadow;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.585, 24, 0, Math.PI * 2);
  ctx.fill();

  const tipHi = ctx.createRadialGradient(w * 0.5, h * 0.562, 1, w * 0.5, h * 0.562, 11);
  tipHi.addColorStop(0, 'rgba(255,248,240,0.42)');
  tipHi.addColorStop(1, 'rgba(255,248,240,0)');
  ctx.fillStyle = tipHi;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.562, 11, 0, Math.PI * 2);
  ctx.fill();

  // Nostrils
  [-1, 1].forEach((side) => {
    ctx.fillStyle = 'rgba(46,20,14,0.68)';
    ctx.beginPath();
    ctx.ellipse(w * 0.5 + side * 11, h * 0.585, 6.2, 3.6, side * 0.25, 0, Math.PI * 2);
    ctx.fill();
  });

  // Philtrum dip
  ctx.fillStyle = 'rgba(48,22,16,0.16)';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.618, 6, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes (realistic almond shape, sclera shading, layered iris, pupil, eyelids, lashes, catchlight)
  const eyeY = h * 0.468;
  [-1, 1].forEach((side) => {
    const ex = w * 0.5 + side * 52;
    const ew = 28;
    const eh = isGirl ? 13.5 : 12.2;

    // Eye socket ambient shading
    const socket = ctx.createRadialGradient(ex, eyeY - 4, 4, ex, eyeY, 44);
    socket.addColorStop(0, 'rgba(45,22,16,0.3)');
    socket.addColorStop(1, 'rgba(45,22,16,0)');
    ctx.fillStyle = socket;
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, 44, 30, 0, 0, Math.PI * 2);
    ctx.fill();

    // Almond clip for sclera + iris
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ex - ew, eyeY + 1);
    ctx.quadraticCurveTo(ex - ew * 0.2, eyeY - eh * 1.45, ex + ew, eyeY + 1);
    ctx.quadraticCurveTo(ex, eyeY + eh * 1.25, ex - ew, eyeY + 1);
    ctx.closePath();
    ctx.clip();

    // Sclera with corner shadows (warm realistic white, never harsh #ffffff)
    const sg = ctx.createRadialGradient(ex, eyeY, 6, ex, eyeY, ew);
    sg.addColorStop(0, '#eae6e2');
    sg.addColorStop(0.75, '#cec5bf');
    sg.addColorStop(1, '#9c8b86');
    ctx.fillStyle = sg;
    ctx.fillRect(ex - ew - 2, eyeY - eh * 2, ew * 2 + 4, eh * 4);

    // Tear duct pink corner
    ctx.fillStyle = 'rgba(182,102,102,0.52)';
    ctx.beginPath();
    ctx.arc(ex - side * (ew - 3), eyeY + 1, 5, 0, Math.PI * 2);
    ctx.fill();

    // Iris base with outer limbal ring
    const ir = isGirl ? 12.2 : 11.4;
    ctx.fillStyle = '#140e0b';
    ctx.beginPath();
    ctx.arc(ex, eyeY, ir, 0, Math.PI * 2);
    ctx.fill();

    const irisColor = opts.eyeColor || '#4b3120';
    const ig = ctx.createRadialGradient(ex, eyeY + 2, 2, ex, eyeY, ir - 1.2);
    ig.addColorStop(0, shadeHex(irisColor, 0.22));
    ig.addColorStop(0.6, irisColor);
    ig.addColorStop(1, shadeHex(irisColor, -0.22));
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.arc(ex, eyeY, ir - 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Radial iris fibers
    ctx.strokeStyle = 'rgba(255,245,220,0.22)';
    ctx.lineWidth = 0.8;
    for (let k = 0; k < 22; k++) {
      const ang = (k / 22) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(ex + Math.cos(ang) * 4.5, eyeY + Math.sin(ang) * 4.5);
      ctx.lineTo(ex + Math.cos(ang) * (ir - 2), eyeY + Math.sin(ang) * (ir - 2));
      ctx.stroke();
    }

    // Pupil
    ctx.fillStyle = '#09090c';
    ctx.beginPath();
    ctx.arc(ex, eyeY, ir * 0.44, 0, Math.PI * 2);
    ctx.fill();

    // Upper eyelid shadow cast over top of eye
    const lidShade = ctx.createLinearGradient(0, eyeY - eh * 1.4, 0, eyeY);
    lidShade.addColorStop(0, 'rgba(20,12,10,0.48)');
    lidShade.addColorStop(1, 'rgba(20,12,10,0)');
    ctx.fillStyle = lidShade;
    ctx.fillRect(ex - ew - 2, eyeY - eh * 1.5, ew * 2 + 4, eh * 1.5);

    // Corneal catchlights
    ctx.fillStyle = 'rgba(255,252,248,0.92)';
    ctx.beginPath();
    ctx.ellipse(ex - 4, eyeY - 4.2, 3.1, 2.5, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,248,238,0.55)';
    ctx.beginPath();
    ctx.arc(ex + 4.5, eyeY + 4.2, 1.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Upper lash line
    ctx.strokeStyle = '#18110e';
    ctx.lineWidth = isGirl ? 4.2 : 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - ew, eyeY + 1);
    ctx.quadraticCurveTo(ex - ew * 0.15, eyeY - eh * 1.45, ex + ew + (isGirl ? side * 3 : 0), eyeY + (isGirl ? -1 : 1));
    ctx.stroke();

    // Individual delicate upper eyelashes (subtle & natural)
    const lashCount = isGirl ? 9 : 5;
    ctx.lineWidth = isGirl ? 1.4 : 1.0;
    for (let l = 0; l < lashCount; l++) {
      const f = l / (lashCount - 1);
      const lx = ex - ew * 0.8 + f * ew * 1.65;
      const ly = eyeY - eh * 1.05 * Math.sin(f * Math.PI);
      const dir = (f - 0.5) * 1.1;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + dir * 4.5 + side * 1.5, ly - (isGirl ? 7.5 : 4.2));
      ctx.stroke();
    }

    // Lower lash line & eyelid crease
    ctx.strokeStyle = deep;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(ex - ew * 0.78, eyeY + 3.2);
    ctx.quadraticCurveTo(ex, eyeY + eh * 1.32, ex + ew * 0.82, eyeY + 2.8);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(42,22,16,0.42)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ex - ew * 0.9, eyeY - eh * 1.25);
    ctx.quadraticCurveTo(ex, eyeY - eh * 2.05, ex + ew * 0.9, eyeY - eh * 1.1);
    ctx.stroke();

    // Feathered realistic eyebrow
    const browBase = opts.hairColor || '#1f1712';
    ctx.strokeStyle = shadeHex(browBase, -0.05);
    ctx.lineCap = 'round';
    const bInnerX = w * 0.5 + side * 20;
    const bOuterX = w * 0.5 + side * 88;
    const bInnerY = h * 0.415;
    const bArchY = isGirl ? h * 0.39 : h * 0.402;
    const bOuterY = h * 0.418;
    for (let s = 0; s < 38; s++) {
      const t = s / 37;
      const u = 1 - t;
      const bx = u * u * bInnerX + 2 * u * t * (bInnerX + side * 38) + t * t * bOuterX;
      const by = u * u * bInnerY + 2 * u * t * bArchY + t * t * bOuterY;
      ctx.lineWidth = (1 - t * 0.55) * (isGirl ? 2.4 : 3.2);
      ctx.beginPath();
      ctx.moveTo(bx, by + (isGirl ? 2.5 : 3.5));
      ctx.lineTo(bx + side * 4.5, by - (isGirl ? 4.5 : 5.5));
      ctx.stroke();
    }
  });

  // Realistic lips with cupid's bow & parting line
  const mouthY = h * 0.652;
  const lipW = isGirl ? 34 : 32;
  const upperLipCol = isGirl ? '#a85a5e' : '#9c605c';
  const lowerLipCol = isGirl ? '#bb6e71' : '#a86b66';

  ctx.fillStyle = upperLipCol;
  ctx.beginPath();
  ctx.moveTo(w * 0.5 - lipW, mouthY);
  ctx.quadraticCurveTo(w * 0.5 - lipW * 0.4, mouthY - 12, w * 0.5 - 5, mouthY - 8.5);
  ctx.quadraticCurveTo(w * 0.5, mouthY - 5, w * 0.5 + 5, mouthY - 8.5);
  ctx.quadraticCurveTo(w * 0.5 + lipW * 0.4, mouthY - 12, w * 0.5 + lipW, mouthY);
  ctx.quadraticCurveTo(w * 0.5, mouthY + 2.5, w * 0.5 - lipW, mouthY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = lowerLipCol;
  ctx.beginPath();
  ctx.moveTo(w * 0.5 - lipW * 0.94, mouthY + 0.5);
  ctx.quadraticCurveTo(w * 0.5, mouthY + (isGirl ? 18 : 15), w * 0.5 + lipW * 0.94, mouthY + 0.5);
  ctx.quadraticCurveTo(w * 0.5, mouthY + 2.5, w * 0.5 - lipW * 0.94, mouthY + 0.5);
  ctx.closePath();
  ctx.fill();

  // Soft lower-lip specular sheen
  const lipHi = ctx.createRadialGradient(w * 0.5, mouthY + 7, 1, w * 0.5, mouthY + 7, 16);
  lipHi.addColorStop(0, 'rgba(255,235,230,0.34)');
  lipHi.addColorStop(1, 'rgba(255,235,230,0)');
  ctx.fillStyle = lipHi;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, mouthY + 7, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Mouth parting crease & corner dimples
  ctx.strokeStyle = 'rgba(42,14,14,0.75)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(w * 0.5 - lipW, mouthY);
  ctx.quadraticCurveTo(w * 0.5, mouthY + 2.6, w * 0.5 + lipW, mouthY);
  ctx.stroke();

  // Very subtle freckles across nose & upper cheeks
  ctx.fillStyle = 'rgba(72,38,24,0.16)';
  for (let i = 0; i < 20; i++) {
    const fx = w * 0.5 + (rng() - 0.5) * 116;
    const fy = h * 0.535 + (rng() - 0.5) * 28;
    ctx.beginPath();
    ctx.arc(fx, fy, 1.0 + rng() * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Soft hairline shadow along very top of forehead
  const hLine = ctx.createLinearGradient(0, 0, 0, h * 0.34);
  hLine.addColorStop(0, shadeHex(opts.hairColor || '#1f1712', -0.08));
  hLine.addColorStop(0.55, 'rgba(25,18,14,0.22)');
  hLine.addColorStop(1, 'rgba(25,18,14,0)');
  ctx.fillStyle = hLine;
  ctx.fillRect(0, 0, w, h * 0.34);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Silky vertical hair strand texture + linear bump map so hair catches lantern
 * and moonlight realistically instead of appearing flat/plastic.
 */
export function createHairStrandTexture(baseHex: string): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const s = 256;
  const colC = document.createElement('canvas');
  colC.width = s;
  colC.height = s;
  const col = colC.getContext('2d')!;

  const bmpC = document.createElement('canvas');
  bmpC.width = s;
  bmpC.height = s;
  const bmp = bmpC.getContext('2d')!;

  col.fillStyle = baseHex;
  col.fillRect(0, 0, s, s);
  bmp.fillStyle = '#808080';
  bmp.fillRect(0, 0, s, s);

  const rng = seededRand(baseHex.charCodeAt(1) * 97 + 19);
  for (let i = 0; i < 420; i++) {
    const x = rng() * s;
    const width = 0.7 + rng() * 1.9;
    const delta = (rng() - 0.5) * 0.24;
    col.strokeStyle = shadeHex(baseHex, delta);
    col.lineWidth = width;
    col.beginPath();
    col.moveTo(x, 0);
    col.bezierCurveTo(x + (rng() - 0.5) * 6, s * 0.35, x + (rng() - 0.5) * 6, s * 0.65, x + (rng() - 0.5) * 4, s);
    col.stroke();

    const bv = Math.round(90 + rng() * 120);
    bmp.strokeStyle = `rgb(${bv},${bv},${bv})`;
    bmp.lineWidth = width;
    bmp.beginPath();
    bmp.moveTo(x, 0);
    bmp.lineTo(x + (rng() - 0.5) * 3, s);
    bmp.stroke();
  }

  // Subtle horizontal anisotropic silk sheen band
  const sheen = col.createLinearGradient(0, s * 0.22, 0, s * 0.56);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,244,230,0.16)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  col.fillStyle = sheen;
  col.fillRect(0, s * 0.22, s, s * 0.34);

  const map = new THREE.CanvasTexture(colC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bmpC);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}
