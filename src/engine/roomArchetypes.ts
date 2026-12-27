import * as THREE from 'three';
import { getChapterForRoom } from '../data/chapters';
import type { RoomArchetype } from '../types/game';
import { createChalkboardTexture } from './textures';

export interface RoomVisualConfig {
  roomId: number;
  chapterId: number;
  archetype: RoomArchetype;
  label: string;
  width: number;
  depth: number;
  height: number;
  wallColor: string;
  accentColor: string;
  floorType: 'wood' | 'stone';
  floorTint: string;
  ceilingColor: string;
  ceilingStyle: 'beams' | 'vault' | 'coffered' | 'pipes';
  lightColor: string;
  ambientSky: string;
  fogColor: string;
  fogDensity: number;
  hasWindow: boolean;
  windowSide: -1 | 1;
  hasRug: boolean;
  rugColor: string;
  hasChandelier: boolean;
  seed: number;
}

export const ARCHETYPE_LABELS: Record<RoomArchetype, string> = {
  library: 'Old Library',
  classroom: 'Dark Classroom',
  laboratory: 'Broken Laboratory',
  dining_hall: 'Old Dining Hall',
  basement: 'Underground Basement',
  bedroom: 'Abandoned Bedroom',
  kitchen: 'Haunted Kitchen',
  storage: 'Ancient Storage',
  secret_passage: 'Secret Passage',
  underground_tunnel: 'Underground Tunnel',
};

const ALL_ARCHETYPES: RoomArchetype[] = [
  'library',
  'classroom',
  'laboratory',
  'dining_hall',
  'basement',
  'bedroom',
  'kitchen',
  'storage',
  'secret_passage',
  'underground_tunnel',
];

// Each chapter emphasizes certain atmospheric styles while mixing ALL 10 so neighboring rooms visibly vary
const CHAPTER_PALETTES: Record<
  number,
  {
    order: RoomArchetype[];
    walls: string[];
    lights: string[];
    fogs: string[];
    rugs: string[];
  }
> = {
  1: {
    order: ['library', 'dining_hall', 'bedroom', 'kitchen', 'classroom', 'storage', 'secret_passage'],
    walls: ['#231d1a', '#26201c', '#1e1c21', '#281f1b', '#202226'],
    lights: ['#b8cce6', '#d8b58a', '#9ab4d4', '#cbb08d', '#a2b7cc'],
    fogs: ['#0d0e13', '#100d0c', '#0b0e14', '#120f0d', '#0c0f12'],
    rugs: ['#591f24', '#4d2b1d', '#243442', '#3a2233', '#2d3a2c'],
  },
  2: {
    order: ['classroom', 'library', 'secret_passage', 'storage', 'laboratory', 'dining_hall'],
    walls: ['#1f221e', '#24211b', '#1c2023', '#251e1e', '#1f1d24'],
    lights: ['#b8c9d8', '#d9c093', '#96b0a5', '#c8b8a0', '#a9b5cc'],
    fogs: ['#0a0d0d', '#0d0c09', '#090d0e', '#0d0b0d', '#0b0d10'],
    rugs: ['#2c3a2d', '#5c3d22', '#26333d', '#4f2428', '#332c3d'],
  },
  3: {
    order: ['laboratory', 'basement', 'underground_tunnel', 'storage', 'secret_passage', 'kitchen'],
    walls: ['#1c2123', '#211d1c', '#1b1d20', '#242019', '#191f22'],
    lights: ['#8ec4bd', '#d4a66a', '#9fb3c9', '#b89f78', '#83b5a7'],
    fogs: ['#080c0d', '#0d0a09', '#090a0d', '#0b0a08', '#070c0d'],
    rugs: ['#243b39', '#4a301e', '#2b2f38', '#422626', '#213330'],
  },
  4: {
    order: ['secret_passage', 'underground_tunnel', 'basement', 'storage', 'library', 'laboratory'],
    walls: ['#1a1a1f', '#211d22', '#191c21', '#1f1c19', '#1d1a24'],
    lights: ['#9fb4d6', '#c89b6e', '#94a7c4', '#b69bb8', '#8ea3bd'],
    fogs: ['#08080e', '#0c090e', '#080a0f', '#0b090b', '#09070e'],
    rugs: ['#2b263d', '#422026', '#242c3b', '#3a2d1e', '#2e2433'],
  },
  5: {
    order: ['basement', 'kitchen', 'dining_hall', 'storage', 'underground_tunnel', 'bedroom'],
    walls: ['#201b1a', '#24201c', '#1e1c1b', '#221c20', '#1c1d20'],
    lights: ['#d9b07e', '#b0bcc9', '#cfa270', '#a9b5a6', '#c79a82'],
    fogs: ['#0c0908', '#0e0c0a', '#090a0c', '#0d090a', '#0a0b0c'],
    rugs: ['#52241d', '#3d2c20', '#2d332e', '#45202e', '#29303b'],
  },
  6: {
    order: ['bedroom', 'library', 'dining_hall', 'secret_passage', 'classroom', 'laboratory'],
    walls: ['#231d21', '#1f1f24', '#24201b', '#1c2120', '#241b1d'],
    lights: ['#c9a9c4', '#b0c4de', '#d8b88a', '#9fc2b6', '#c99ea0'],
    fogs: ['#0c090d', '#0a0a0f', '#0e0c0a', '#090d0c', '#0d0809'],
    rugs: ['#452236', '#222e42', '#4a3320', '#243a33', '#4f2026'],
  },
  7: {
    order: ['underground_tunnel', 'basement', 'laboratory', 'storage', 'secret_passage', 'kitchen'],
    walls: ['#181c1f', '#1c1a1c', '#1a1e1b', '#201c18', '#17191f'],
    lights: ['#8cb0c7', '#cfa06e', '#88b3a0', '#b59d78', '#90a6c7'],
    fogs: ['#070a0d', '#09090b', '#070b09', '#0b0a08', '#06080d'],
    rugs: ['#1f2f3b', '#3d2d20', '#20362b', '#382529', '#232838'],
  },
  8: {
    order: ['dining_hall', 'library', 'secret_passage', 'bedroom', 'classroom', 'underground_tunnel'],
    walls: ['#211a1d', '#1d1e24', '#261d19', '#1e211f', '#221c24'],
    lights: ['#e0bc86', '#adc0db', '#d49d76', '#a8bfae', '#c8a8d1'],
    fogs: ['#0d090b', '#090a10', '#0e0a08', '#090d0b', '#0c080e'],
    rugs: ['#5e2024', '#26304a', '#4f321e', '#263b2d', '#40254a'],
  },
};

function seeded(seed: number): () => number {
  let s = (seed * 9301 + 49297) % 233280;
  if (s <= 0) s += 233280;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

const RESOLVED_ARCHETYPES: RoomArchetype[] = [];

function getResolvedArchetype(roomId: number, chapterId: number): RoomArchetype {
  if (RESOLVED_ARCHETYPES.length === 0) {
    for (let id = 1; id <= 100; id++) {
      const chId = getChapterForRoom(id).id;
      const ch = CHAPTER_PALETTES[chId] ?? CHAPTER_PALETTES[1];
      let picked: RoomArchetype =
        id % 3 === 0
          ? ALL_ARCHETYPES[(id * 7 + chId) % ALL_ARCHETYPES.length]
          : ch.order[(id - 1) % ch.order.length];
      if (id > 1 && picked === RESOLVED_ARCHETYPES[id - 2]) {
        picked =
          ALL_ARCHETYPES[
            (ALL_ARCHETYPES.indexOf(picked) + 1 + (id % 3)) % ALL_ARCHETYPES.length
          ];
      }
      RESOLVED_ARCHETYPES.push(picked);
    }
  }
  if (roomId >= 1 && roomId <= 100) {
    return RESOLVED_ARCHETYPES[roomId - 1];
  }
  const ch = CHAPTER_PALETTES[chapterId] ?? CHAPTER_PALETTES[1];
  return ch.order[Math.abs(roomId) % ch.order.length];
}

export function getRoomVisualConfig(roomId: number, chapterId: number): RoomVisualConfig {
  const ch = CHAPTER_PALETTES[chapterId] ?? CHAPTER_PALETTES[1];
  const finalArch = getResolvedArchetype(roomId, chapterId);
  const rng = seeded(roomId * 137 + chapterId * 31);

  let width = 14 + Math.round(rng() * 3.5 * 2) / 2;
  let depth = 14 + Math.round(rng() * 3.5 * 2) / 2;
  let height = 5.8 + rng() * 1.4;
  let floorType: 'wood' | 'stone' = 'wood';
  let ceilingStyle: 'beams' | 'vault' | 'coffered' | 'pipes' = 'beams';
  let hasWindow = rng() > 0.25;
  let hasRug = rng() > 0.3;
  let hasChandelier = rng() > 0.35;

  switch (finalArch) {
    case 'dining_hall':
      width = 16 + rng() * 2;
      depth = 17 + rng() * 2;
      height = 6.8 + rng() * 0.8;
      ceilingStyle = 'coffered';
      hasChandelier = true;
      hasRug = true;
      break;
    case 'basement':
      width = 14.5 + rng() * 2;
      depth = 15 + rng() * 2;
      height = 5.0 + rng() * 0.6;
      floorType = 'stone';
      ceilingStyle = 'pipes';
      hasWindow = false;
      hasRug = false;
      hasChandelier = false;
      break;
    case 'underground_tunnel':
      width = 10.6 + rng() * 1.2;
      depth = 18 + rng() * 2;
      height = 5.4 + rng() * 0.5;
      floorType = 'stone';
      ceilingStyle = 'vault';
      hasWindow = false;
      hasRug = false;
      hasChandelier = false;
      break;
    case 'secret_passage':
      width = 10.8 + rng() * 1.4;
      depth = 16.5 + rng() * 2;
      height = 5.2 + rng() * 0.6;
      floorType = 'stone';
      ceilingStyle = 'beams';
      hasWindow = false;
      hasRug = rng() > 0.5;
      hasChandelier = false;
      break;
    case 'kitchen':
      floorType = rng() > 0.4 ? 'stone' : 'wood';
      ceilingStyle = 'beams';
      hasRug = false;
      width = 14 + rng() * 1.8;
      depth = 14 + rng() * 1.8;
      break;
    case 'storage':
      ceilingStyle = 'beams';
      hasRug = false;
      hasChandelier = false;
      break;
    case 'laboratory':
      floorType = rng() > 0.45 ? 'stone' : 'wood';
      ceilingStyle = 'pipes';
      hasRug = false;
      break;
    case 'library':
      ceilingStyle = 'coffered';
      hasRug = true;
      break;
    case 'bedroom':
      width = 13.2 + rng() * 1.6;
      depth = 13.8 + rng() * 1.6;
      hasRug = true;
      hasWindow = true;
      break;
    case 'classroom':
      width = 15 + rng() * 1.8;
      depth = 15.5 + rng() * 1.5;
      hasWindow = true;
      hasRug = false;
      break;
  }

  const pick = <T,>(arr: T[], offset = 0): T =>
    arr[(roomId + offset + chapterId) % arr.length];

  const floorTintsWood = ['#9c8673', '#87705e', '#766c66', '#8f7261', '#6e645b'];
  const floorTintsStone = ['#6f757c', '#736c66', '#616d6a', '#6d6973', '#5c6066'];

  return {
    roomId,
    chapterId,
    archetype: finalArch,
    label: ARCHETYPE_LABELS[finalArch],
    width,
    depth,
    height,
    wallColor: pick(ch.walls),
    accentColor: pick(ch.lights, 2),
    floorType,
    floorTint: floorType === 'stone' ? pick(floorTintsStone, roomId) : pick(floorTintsWood, roomId),
    ceilingColor: finalArch === 'underground_tunnel' ? '#14171c' : '#0e1015',
    ceilingStyle,
    lightColor: pick(ch.lights),
    ambientSky: pick(ch.lights, 1),
    fogColor: pick(ch.fogs),
    fogDensity:
      finalArch === 'underground_tunnel' || finalArch === 'basement'
        ? 0.056
        : finalArch === 'secret_passage'
          ? 0.052
          : 0.042 + rng() * 0.01,
    hasWindow,
    windowSide: roomId % 2 === 0 ? 1 : -1,
    hasRug,
    rugColor: pick(ch.rugs),
    hasChandelier,
    seed: roomId * 97 + chapterId * 13,
  };
}

/**
 * Populates rich, composite 3D furniture & architectural atmosphere for ALL 10 room archetypes,
 * deterministically varied per roomId so no two rooms look the same.
 */
export function populateArchetypeRoomProps(
  parent: THREE.Group,
  cfg: RoomVisualConfig,
  accentHex: string,
  extraTextures: THREE.Texture[],
): THREE.Mesh[] {
  const spinners: THREE.Mesh[] = [];
  const rng = seeded(cfg.seed);
  const hw = cfg.width / 2;
  const hd = cfg.depth / 2;

  const darkOak = new THREE.MeshStandardMaterial({
    color: rng() > 0.5 ? '#261810' : '#1b1410',
    roughness: 0.84,
    metalness: 0.06,
  });
  const agedWood = new THREE.MeshStandardMaterial({
    color: '#38271b',
    roughness: 0.88,
    metalness: 0.04,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#1b1f26',
    roughness: 0.44,
    metalness: 0.84,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#2d3138',
    roughness: 0.92,
    metalness: 0.06,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#9b773d',
    roughness: 0.32,
    metalness: 0.88,
  });
  const clothMat = new THREE.MeshStandardMaterial({
    color: cfg.rugColor,
    roughness: 0.95,
    side: THREE.DoubleSide,
  });
  const waxMat = new THREE.MeshStandardMaterial({
    color: '#d4cab6',
    roughness: 0.82,
  });
  const flameMat = new THREE.MeshBasicMaterial({ color: '#ffcb6b' });

  // Hanging ornate chandelier (when enabled)
  if (cfg.hasChandelier) {
    const chand = new THREE.Group();
    chand.position.set(0, cfg.height - 1.35, -0.4);
    const chain = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 1.35, 6),
      ironMat,
    );
    chain.position.y = 0.68;
    const hoop = new THREE.Mesh(
      new THREE.TorusGeometry(cfg.archetype === 'dining_hall' ? 1.45 : 1.05, 0.048, 8, 24),
      cfg.roomId % 2 === 0 ? brassMat : ironMat,
    );
    hoop.rotation.x = Math.PI / 2;
    chand.add(chain, hoop);
    const cCount = cfg.archetype === 'dining_hall' ? 8 : 6;
    const radius = cfg.archetype === 'dining_hall' ? 1.45 : 1.05;
    for (let i = 0; i < cCount; i++) {
      const a = (i / cCount) * Math.PI * 2;
      const c = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.036, 0.22, 6),
        waxMat,
      );
      c.position.set(Math.cos(a) * radius, 0.14, Math.sin(a) * radius);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.13, 6), flameMat);
      tip.position.set(Math.cos(a) * radius, 0.31, Math.sin(a) * radius);
      chand.add(c, tip);
    }
    parent.add(chand);
  }

  // Ceiling structural style
  if (cfg.ceilingStyle === 'vault') {
    for (let z = -hd + 1.8; z < hd - 1.2; z += 3.0) {
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(hw - 0.15, 0.22, 8, 18, Math.PI),
        stoneMat,
      );
      rib.position.set(0, cfg.height - 1.6, z);
      parent.add(rib);
    }
  } else if (cfg.ceilingStyle === 'pipes') {
    [-hw + 1.2, hw - 1.2].forEach((px) => {
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, cfg.depth, 10),
        ironMat,
      );
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(px, cfg.height - 0.55, 0);
      parent.add(pipe);
    });
    for (let z = -hd + 2.5; z < hd - 1.5; z += 3.8) {
      const cross = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, cfg.width, 8),
        brassMat,
      );
      cross.rotation.z = Math.PI / 2;
      cross.position.set(0, cfg.height - 0.72, z);
      parent.add(cross);
    }
  } else if (cfg.ceilingStyle === 'coffered') {
    for (let x = -hw + 2.4; x < hw - 1.5; x += 3.6) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, cfg.depth), darkOak);
      b.position.set(x, cfg.height - 0.17, 0);
      parent.add(b);
    }
    for (let z = -hd + 2.4; z < hd - 1.5; z += 3.6) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(cfg.width, 0.34, 0.28), darkOak);
      b.position.set(0, cfg.height - 0.17, z);
      parent.add(b);
    }
  } else {
    for (let z = -hd + 2.5; z < hd - 1.5; z += 3.8) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(cfg.width, 0.34, 0.42), darkOak);
      beam.position.set(0, cfg.height - 0.17, z);
      parent.add(beam);
    }
  }

  // Helper: add small table/chair/crate/barrel clutter
  const addCrate = (x: number, z: number, s: number, rot = 0) => {
    const g = new THREE.Group();
    g.position.set(x, s / 2, z);
    g.rotation.y = rot;
    const box = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), agedWood);
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(s + 0.04, 0.08, s + 0.04),
      darkOak,
    );
    frame.position.y = s * 0.44;
    const frameB = frame.clone();
    frameB.position.y = -s * 0.44;
    g.add(box, frame, frameB);
    parent.add(g);
  };

  const addBarrel = (x: number, z: number, sc = 1) => {
    const g = new THREE.Group();
    g.position.set(x, 0.56 * sc, z);
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36 * sc, 0.34 * sc, 1.12 * sc, 12),
      agedWood,
    );
    const h1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.37 * sc, 0.025, 6, 16),
      ironMat,
    );
    h1.rotation.x = Math.PI / 2;
    h1.position.y = 0.28 * sc;
    const h2 = h1.clone();
    h2.position.y = -0.28 * sc;
    g.add(body, h1, h2);
    parent.add(g);
  };

  const addWallSconce = (side: -1 | 1, z: number, y = 2.6, col = '#f0a648') => {
    const s = new THREE.Group();
    s.position.set(side * (hw - 0.16), y, z);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.18), ironMat);
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.05, 0.12, 8),
      brassMat,
    );
    cup.position.set(-side * 0.22, -0.02, 0);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 6), flameMat);
    flame.position.set(-side * 0.22, 0.12, 0);
    const l = new THREE.PointLight(col, 1.4, 7.5, 1.7);
    l.position.set(-side * 0.35, 0.2, 0);
    s.add(plate, cup, flame, l);
    parent.add(s);
  };

  // ===================== 10 DISTINCT ARCHETYPES =====================
  switch (cfg.archetype) {
    case 'library': {
      const bookCols = ['#451c20', '#203329', '#2b243f', '#4a351d', '#1c2b3f', '#3c2a1a'];
      [-hw + 0.72, hw - 0.72].forEach((sx, si) => {
        for (let sz = -hd + 2.4; sz <= hd - 2.6; sz += 3.2) {
          if (cfg.hasWindow && Math.sign(sx) === cfg.windowSide && Math.abs(sz + 0.5) < 2.2) {
            continue;
          }
          const shelf = new THREE.Group();
          shelf.position.set(sx, 0, sz);
          const body = new THREE.Mesh(new THREE.BoxGeometry(0.75, 4.4, 2.3), darkOak);
          body.position.y = 2.2;
          shelf.add(body);
          for (let r = 0; r < 5; r++) {
            const row = new THREE.Mesh(
              new THREE.BoxGeometry(0.82, 0.38, 1.98),
              new THREE.MeshStandardMaterial({
                color: bookCols[(r + si * 2 + cfg.roomId) % bookCols.length],
                roughness: 0.9,
              }),
            );
            row.position.y = 0.58 + r * 0.82;
            shelf.add(row);
          }
          parent.add(shelf);
        }
      });
      // Fallen book stacks on floor
      for (let i = 0; i < 4; i++) {
        const bx = (rng() > 0.5 ? 1 : -1) * (hw - 2.2 - rng() * 1.4);
        const bz = -hd + 3.2 + rng() * 6;
        for (let s = 0; s < 3; s++) {
          const bk = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, 0.08, 0.44),
            new THREE.MeshStandardMaterial({
              color: bookCols[(i + s + cfg.roomId) % bookCols.length],
              roughness: 0.92,
            }),
          );
          bk.position.set(bx, 0.04 + s * 0.085, bz);
          bk.rotation.y = rng() * 0.9;
          parent.add(bk);
        }
      }
      // Rolling ladder leaning against shelf
      const ladder = new THREE.Group();
      ladder.position.set(-hw + 1.35, 0, -2.2 + (rng() - 0.5) * 1.6);
      ladder.rotation.z = -0.18;
      [-0.22, 0.22].forEach((lz) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 4.4, 0.06), agedWood);
        rail.position.set(0, 2.2, lz);
        ladder.add(rail);
      });
      for (let r = 0; r < 9; r++) {
        const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.48, 6), agedWood);
        rung.rotation.x = Math.PI / 2;
        rung.position.set(0, 0.4 + r * 0.44, 0);
        ladder.add(rung);
      }
      parent.add(ladder);
      addWallSconce(-1, 3.6);
      addWallSconce(1, -3.6);
      break;
    }

    case 'classroom': {
      [-hw + 2.8, hw - 2.8].forEach((dx) => {
        [-hd + 3.6, -hd + 6.4, -hd + 9.2].forEach((dz, rIdx) => {
          const desk = new THREE.Group();
          desk.position.set(dx + (rng() - 0.5) * 0.3, 0, dz);
          desk.rotation.y = (dx > 0 ? -0.06 : 0.06) + (rng() - 0.5) * 0.14;
          const top = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.9), darkOak);
          top.position.y = 0.82;
          desk.add(top);
          [-0.65, 0.65].forEach((lx) => {
            [-0.36, 0.36].forEach((lz) => {
              const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.8, 0.06), ironMat);
              leg.position.set(lx, 0.4, lz);
              desk.add(leg);
            });
          });
          // Wooden stool/chair tucked behind desk
          const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.5), agedWood);
          seat.position.set(0, 0.46, 0.72 + (rIdx % 2) * 0.12);
          const back = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 0.06), agedWood);
          back.position.set(0, 0.72, 0.94 + (rIdx % 2) * 0.12);
          desk.add(seat, back);
          parent.add(desk);
        });
      });
      const boardTex = createChalkboardTexture();
      extraTextures.push(boardTex);
      const bSide = cfg.windowSide * -1;
      const bFrame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.3, 4.8), darkOak);
      bFrame.position.set(bSide * (hw - 0.12), 2.85, -1.8);
      const bFace = new THREE.Mesh(
        new THREE.PlaneGeometry(4.45, 2.0),
        new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.92 }),
      );
      bFace.position.set(bSide * (hw - 0.22), 2.85, -1.8);
      bFace.rotation.y = bSide > 0 ? -Math.PI / 2 : Math.PI / 2;
      parent.add(bFrame, bFace);
      break;
    }

    case 'laboratory': {
      [-hw + 2.4, hw - 2.4].forEach((bx, sideIdx) => {
        [-3.6, 0.8].forEach((bz, rowIdx) => {
          const bench = new THREE.Group();
          bench.position.set(bx, 0, bz);
          const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 3.0), stoneMat);
          top.position.y = 0.96;
          const body = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.9, 2.82), darkOak);
          body.position.y = 0.45;
          bench.add(top, body);
          for (let f = -1; f <= 1; f += 0.65) {
            const glowCol =
              (sideIdx + rowIdx + Math.round(f)) % 2 === 0 ? '#4fd1b5' : accentHex;
            const flask = new THREE.Mesh(
              new THREE.CylinderGeometry(0.06, 0.16, 0.4 + rng() * 0.22, 10),
              new THREE.MeshStandardMaterial({
                color: glowCol,
                emissive: glowCol,
                emissiveIntensity: 0.42,
                transparent: true,
                opacity: 0.72,
                roughness: 0.16,
              }),
            );
            flask.position.set((rng() - 0.5) * 0.35, 1.24, f);
            bench.add(flask);
          }
          parent.add(bench);
        });
      });
      // Spinning brass laboratory turbine wheel on rear side wall
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.14, 8, 14), brassMat);
      wheel.rotation.y = Math.PI / 2;
      wheel.position.set(hw - 0.3, 3.0, -3.5);
      parent.add(wheel);
      spinners.push(wheel);
      addWallSconce(-1, -1.6, 2.9, '#69d2c4');
      addWallSconce(1, 2.2, 2.9, '#69d2c4');
      break;
    }

    case 'dining_hall': {
      // Twin long side banquet tables flanking the player's central walkway
      [-hw + 2.8, hw - 2.8].forEach((tx) => {
        const table = new THREE.Group();
        table.position.set(tx, 0, -0.8);
        const top = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 7.6), darkOak);
        top.position.y = 0.9;
        const runner = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.135, 7.2), clothMat);
        runner.position.y = 0.905;
        table.add(top, runner);
        [-0.78, 0.78].forEach((lx) => {
          [-3.2, 0, 3.2].forEach((lz) => {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.88, 0.12), darkOak);
            leg.position.set(lx, 0.44, lz);
            table.add(leg);
          });
        });
        // Brass candelabra on each table
        for (const cz of [-2.4, 2.2]) {
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.08, 0.45, 8), brassMat);
          stem.position.set(0, 1.18, cz);
          const fl = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 6), flameMat);
          fl.position.set(0, 1.48, cz);
          table.add(stem, fl);
        }
        // High-back dining chairs pushed slightly crookedly
        for (const cz of [-2.6, -0.8, 1.0, 2.8]) {
          const sideX = tx > 0 ? 1.25 : -1.25;
          const ch = new THREE.Group();
          ch.position.set(sideX, 0, cz);
          ch.rotation.y = (tx > 0 ? -Math.PI / 2 : Math.PI / 2) + (rng() - 0.5) * 0.25;
          const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.07, 0.54), darkOak);
          seat.position.y = 0.52;
          const back = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.92, 0.08), darkOak);
          back.position.set(0, 0.98, 0.24);
          ch.add(seat, back);
          table.add(ch);
        }
        parent.add(table);
      });
      addWallSconce(-1, -4.4, 3.2);
      addWallSconce(1, -4.4, 3.2);
      addWallSconce(-1, 3.4, 3.2);
      addWallSconce(1, 3.4, 3.2);
      break;
    }

    case 'basement': {
      // Heavy stone pillars + iron barred alcoves + shallow water puddle sheen
      [-hw + 2.1, hw - 2.1].forEach((px) => {
        for (let pz = -hd + 3.2; pz < hd - 2.5; pz += 4.6) {
          const pil = new THREE.Mesh(new THREE.BoxGeometry(0.95, cfg.height, 0.95), stoneMat);
          pil.position.set(px, cfg.height / 2, pz);
          parent.add(pil);
        }
        for (let b = -3; b <= 3; b++) {
          const bar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.05, 0.05, cfg.height - 0.6, 8),
            ironMat,
          );
          bar.position.set(Math.sign(px) * (hw - 0.95), (cfg.height - 0.6) / 2, b * 0.62 - 2.2);
          parent.add(bar);
        }
      });
      // Damp puddle mirror disc near rear
      const puddle = new THREE.Mesh(
        new THREE.CircleGeometry(1.9, 18),
        new THREE.MeshStandardMaterial({
          color: '#1b2833',
          roughness: 0.08,
          metalness: 0.85,
          transparent: true,
          opacity: 0.65,
        }),
      );
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set((rng() - 0.5) * 3.5, 0.02, -3.2);
      parent.add(puddle);
      addBarrel(-hw + 3.4, 3.2, 1.05);
      addCrate(hw - 3.3, 2.8, 1.1, 0.3);
      addWallSconce(-1, 0, 2.5, '#d98c4a');
      addWallSconce(1, -3.8, 2.5, '#789bb8');
      break;
    }

    case 'bedroom': {
      // Iron four-poster antique bedstead with rumpled sheets & canopy posts
      const bSide = cfg.windowSide * -1;
      const bed = new THREE.Group();
      bed.position.set(bSide * (hw - 2.15), 0, -1.8);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.32, 3.1), ironMat);
      frame.position.y = 0.52;
      const mattress = new THREE.Mesh(
        new THREE.BoxGeometry(2.05, 0.28, 2.95),
        new THREE.MeshStandardMaterial({ color: '#9c958b', roughness: 0.96 }),
      );
      mattress.position.y = 0.8;
      const blanket = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.16, 1.9), clothMat);
      blanket.position.set(0, 0.92, 0.45);
      const pillow = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.2, 0.56),
        new THREE.MeshStandardMaterial({ color: '#b8b2a7', roughness: 0.96 }),
      );
      pillow.position.set(0, 1.02, -1.0);
      bed.add(frame, mattress, blanket, pillow);
      [-1.05, 1.05].forEach((px) => {
        [-1.5, 1.5].forEach((pz) => {
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.055, 0.06, 2.7, 8),
            ironMat,
          );
          post.position.set(px, 1.35, pz);
          bed.add(post);
        });
      });
      parent.add(bed);

      // Tall wooden wardrobe on opposite wall
      const ward = new THREE.Group();
      ward.position.set(-bSide * (hw - 1.1), 0, -2.5);
      const wb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.5, 2.3), darkOak);
      wb.position.y = 1.75;
      const doorLine = new THREE.Mesh(new THREE.BoxGeometry(1.14, 3.1, 0.05), ironMat);
      doorLine.position.y = 1.7;
      ward.add(wb, doorLine);
      parent.add(ward);

      // Small nightstand + warm bedside oil lamp
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, 0.85), agedWood);
      stand.position.set(bSide * (hw - 1.6), 0.36, 0.55);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.36, 8), brassMat);
      lamp.position.set(bSide * (hw - 1.6), 0.9, 0.55);
      const lampPt = new THREE.PointLight('#f0b15a', 1.5, 6.5, 1.8);
      lampPt.position.set(bSide * (hw - 1.6), 1.3, 0.55);
      parent.add(stand, lamp, lampPt);
      break;
    }

    case 'kitchen': {
      // Stone preparation counters + antique iron stove + overhead hanging pot rack
      [-hw + 1.05, hw - 1.05].forEach((kx, idx) => {
        const counter = new THREE.Group();
        counter.position.set(kx, 0, -1.6);
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.95, 5.6), darkOak);
        base.position.y = 0.475;
        const slab = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.12, 5.8), stoneMat);
        slab.position.y = 0.98;
        counter.add(base, slab);
        // Iron pots / stove on left counter
        if (idx === 0) {
          const stove = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.15, 2.0), ironMat);
          stove.position.set(0, 0.58, -1.2);
          const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 3.8, 10), ironMat);
          flue.position.set(0, 2.8, -1.2);
          const glow = new THREE.Mesh(
            new THREE.BoxGeometry(0.65, 0.28, 0.9),
            new THREE.MeshBasicMaterial({ color: '#d45b28' }),
          );
          glow.position.set(0.4, 0.45, -1.2);
          counter.add(stove, flue, glow);
        }
        parent.add(counter);
      });
      // Overhead iron pot rack with hanging skillets
      const rack = new THREE.Group();
      rack.position.set(0, cfg.height - 1.75, -1.4);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 0.9), ironMat);
      rack.add(bar);
      for (let i = -2; i <= 2; i++) {
        const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.65, 4), ironMat);
        drop.position.set(i * 0.72, -0.35, 0);
        const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.08, 12), ironMat);
        pan.rotation.x = Math.PI / 2;
        pan.position.set(i * 0.72, -0.74, 0);
        rack.add(drop, pan);
      }
      parent.add(rack);
      addBarrel(hw - 2.6, 2.8, 0.95);
      addCrate(-hw + 2.8, 3.2, 0.85, 0.4);
      addWallSconce(-1, 2.4, 2.6, '#e69745');
      addWallSconce(1, -2.8, 2.6, '#e69745');
      break;
    }

    case 'storage': {
      // Stacked wooden crates, banded oak barrels, tall metal shelving racks
      [-hw + 1.8, hw - 1.8].forEach((sx, si) => {
        for (let i = 0; i < 4; i++) {
          const z = -hd + 3.0 + i * 2.4;
          const sz = 0.85 + rng() * 0.45;
          addCrate(sx + (rng() - 0.5) * 0.4, z, sz, rng() * 0.7);
          if (i % 2 === 0) {
            const stack = new THREE.Mesh(
              new THREE.BoxGeometry(sz * 0.72, sz * 0.72, sz * 0.72),
              agedWood,
            );
            stack.position.set(sx, sz + (sz * 0.72) / 2, z);
            stack.rotation.y = rng() * 0.8;
            parent.add(stack);
          }
        }
        addBarrel(sx + (si === 0 ? 1.45 : -1.45), -3.2 + si * 2.1, 1.0 + rng() * 0.15);
        addBarrel(sx + (si === 0 ? 1.25 : -1.25), -2.1 + si * 2.1, 0.92);
      });
      addWallSconce(-1, -1.5, 2.8, '#d49a57');
      addWallSconce(1, 2.5, 2.8, '#d49a57');
      break;
    }

    case 'secret_passage': {
      // Angled stone archways narrowing the vista + recessed sliding-door seam + flickering torches
      for (let z = -hd + 2.6; z < hd - 1.6; z += 3.1) {
        [-hw + 0.65, hw - 0.65].forEach((px) => {
          const pil = new THREE.Mesh(new THREE.BoxGeometry(1.15, cfg.height, 0.62), stoneMat);
          pil.position.set(px, cfg.height / 2, z);
          parent.add(pil);
        });
        const lint = new THREE.Mesh(new THREE.BoxGeometry(cfg.width, 0.45, 0.68), stoneMat);
        lint.position.set(0, cfg.height - 0.85, z);
        parent.add(lint);
      }
      // Subtle iron wall chains
      [-hw + 1.8, hw - 1.8].forEach((cx) => {
        const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 3.6, 6), ironMat);
        ch.position.set(cx, cfg.height - 1.8, -2.5);
        parent.add(ch);
      });
      addWallSconce(-1, -3.5, 2.4, '#e39642');
      addWallSconce(1, -0.5, 2.4, '#e39642');
      addWallSconce(-1, 2.8, 2.4, '#e39642');
      break;
    }

    case 'underground_tunnel': {
      // Iron drainage floor grates + curved lantern mounts + damp stone rubble
      for (const gz of [-4.2, 0.4, 4.4]) {
        const grate = new THREE.Mesh(
          new THREE.BoxGeometry(1.8, 0.04, 1.1),
          ironMat,
        );
        grate.position.set(0, 0.025, gz);
        parent.add(grate);
      }
      // Stacked tunnel rubble & support timbers along sides
      [-hw + 0.9, hw - 0.9].forEach((tx, ti) => {
        for (let z = -hd + 2.4; z < hd - 2; z += 3.0) {
          const timber = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.16, cfg.height - 1.2, 7),
            agedWood,
          );
          timber.position.set(tx, (cfg.height - 1.2) / 2, z);
          parent.add(timber);
        }
        addCrate(tx + (ti === 0 ? 1.0 : -1.0), 1.8, 0.78, 0.5);
      });
      addWallSconce(-1, -3.2, 2.2, '#e6b15c');
      addWallSconce(1, 0.8, 2.2, '#86a9c9');
      addWallSconce(-1, 4.2, 2.2, '#e6b15c');
      break;
    }
  }

  return spinners;
}
