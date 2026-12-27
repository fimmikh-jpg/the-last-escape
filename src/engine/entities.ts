import * as THREE from 'three';
import type { ChapterData, CharacterCustomization, HairStyle, RoomTheme } from '../types/game';
import {
  createChalkboardTexture,
  createGhostFaceTexture,
  createGhostShroudAlpha,
  createHairStrandTexture,
  createRealisticFaceTexture,
} from './textures';

export interface ExplorerRig {
  root: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  lanternLight: THREE.PointLight;
  lanternGlowMat: THREE.MeshStandardMaterial;
  lanternGroup: THREE.Group;
  disposableTextures: THREE.Texture[];
}

export interface GhostRig {
  root: THREE.Group;
  headPivot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  shroudStrips: THREE.Mesh[];
  fadeMaterials: THREE.MeshStandardMaterial[];
  mistPoints: THREE.Points;
  auraLight: THREE.PointLight;
  faceMat: THREE.MeshStandardMaterial;
}

export interface ChapterGateRig {
  group: THREE.Group;
  leftPivot: THREE.Group;
  rightPivot: THREE.Group;
  keyInsertMesh: THREE.Group;
  lockGlowMat: THREE.MeshStandardMaterial;
  portalGlowMat: THREE.MeshBasicMaterial;
}

/**
 * Grounded, natural-proportioned composite 3D Boy/Girl Explorer Rig
 * (no toy spheres or cartoonish dot eyes).
 */
export function createRealisticExplorerRig(
  c: CharacterCustomization,
  shadowTex: THREE.CanvasTexture,
): ExplorerRig {
  const root = new THREE.Group();

  const coatMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(c.jacketColor).multiplyScalar(0.82),
    roughness: 0.86,
    metalness: 0.04,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: '#171514',
    roughness: 0.72,
    metalness: 0.14,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: '#16181e',
    roughness: 0.9,
    metalness: 0.02,
  });
  const skinToneHex = c.skinTone || '#d9b092';
  const eyeColorHex = c.eyeColor || '#4b3120';
  const chosenHairStyle: HairStyle =
    c.hairStyle || (c.gender === 'girl' ? 'long_flowing' : 'short_classic');

  const faceTex = createRealisticFaceTexture({
    gender: c.gender,
    skinTone: skinToneHex,
    eyeColor: eyeColorHex,
    hairColor: c.hairColor,
  });
  const hairTex = createHairStrandTexture(c.hairColor || '#1f1712');
  const disposableTextures: THREE.Texture[] = [faceTex, hairTex.map, hairTex.bumpMap];

  const skinMat = new THREE.MeshStandardMaterial({
    color: skinToneHex,
    roughness: 0.62,
    metalness: 0.02,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.56,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    map: hairTex.map,
    bumpMap: hairTex.bumpMap,
    bumpScale: 0.018,
    color: new THREE.Color('#ffffff'),
    roughness: 0.52,
    metalness: 0.08,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: '#140f0c',
    roughness: 0.42,
    metalness: 0.22,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#8f6b36',
    roughness: 0.3,
    metalness: 0.86,
  });
  const backpackMat = new THREE.MeshStandardMaterial({
    color: '#2d241b',
    roughness: 0.92,
    metalness: 0.04,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: c.lanternColor,
    emissive: c.lanternColor,
    emissiveIntensity: 2.3,
    roughness: 0.2,
  });

  // Soft contact shadow grounded on floor
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.1),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  root.add(shadowDisc);

  // Articulated legs with knee taper & cuffed boots
  const makeLeg = (x: number) => {
    const hip = new THREE.Group();
    hip.position.set(x, 0.78, 0);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.088, 0.36, 12),
      pantsMat,
    );
    thigh.position.y = -0.18;
    thigh.castShadow = true;
    hip.add(thigh);

    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.072, 0.34, 12),
      pantsMat,
    );
    shin.position.y = -0.5;
    shin.castShadow = true;
    hip.add(shin);

    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.084, 0.08, 12),
      bootMat,
    );
    cuff.position.y = -0.62;
    hip.add(cuff);

    const boot = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.12, 0.28),
      bootMat,
    );
    boot.position.set(0, -0.71, 0.045);
    boot.castShadow = true;
    hip.add(boot);

    return hip;
  };
  const leftLeg = makeLeg(-0.13);
  const rightLeg = makeLeg(0.13);
  root.add(leftLeg, rightLeg);

  // Torso pivot for subtle breathing & walking lean
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.8, 0);
  root.add(torsoPivot);

  // Coat skirt/hem flared slightly for trenchcoat silhouette
  const coatHem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, c.gender === 'girl' ? 0.3 : 0.255, 0.28, 14),
    coatMat,
  );
  coatHem.position.y = 0.08;
  coatHem.castShadow = true;
  torsoPivot.add(coatHem);

  // Main upper torso
  const chest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.235, 0.2, 0.52, 14),
    coatMat,
  );
  chest.position.y = 0.42;
  chest.scale.set(1.06, 1, 0.78);
  chest.castShadow = true;
  torsoPivot.add(chest);

  // Coat lapels & belt
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.15, 0.042, 8, 18),
    darkTrimMat,
  );
  collar.rotation.x = Math.PI / 2 - 0.15;
  collar.position.set(0, 0.67, 0.01);
  torsoPivot.add(collar);

  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.215, 0.22, 0.06, 14),
    darkTrimMat,
  );
  belt.scale.set(1.05, 1, 0.8);
  belt.position.y = 0.19;
  torsoPivot.add(belt);

  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.065, 0.03),
    brassMat,
  );
  buckle.position.set(0, 0.19, 0.175);
  torsoPivot.add(buckle);

  // Leather weathered explorer backpack (gives strong rear third-person read!)
  const pack = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.38, 0.16),
    backpackMat,
  );
  pack.position.set(0, 0.42, -0.22);
  pack.castShadow = true;
  torsoPivot.add(pack);
  const packFlap = new THREE.Mesh(
    new THREE.BoxGeometry(0.33, 0.14, 0.17),
    darkTrimMat,
  );
  packFlap.position.set(0, 0.54, -0.225);
  torsoPivot.add(packFlap);

  // Shoulder scarf draped naturally
  const scarf = new THREE.Mesh(
    new THREE.TorusGeometry(0.17, 0.048, 8, 20),
    new THREE.MeshStandardMaterial({ color: '#591e21', roughness: 0.94 }),
  );
  scarf.rotation.x = Math.PI / 2;
  scarf.position.set(0, 0.64, 0);
  torsoPivot.add(scarf);

  // Neck + Sculpted Head Pivot
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.08, 0.14, 10),
    skinMat,
  );
  neck.position.y = 0.72;
  torsoPivot.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.78, 0);
  torsoPivot.add(headPivot);

  const cranium = new THREE.Mesh(
    new THREE.SphereGeometry(0.176, 32, 24),
    faceMat,
  );
  // Rotate so UV u=0.5 (painted face center) faces cleanly along +Z
  cranium.rotation.y = -Math.PI / 2;
  cranium.scale.set(0.96, 1.07, 0.92);
  cranium.position.y = 0.155;
  cranium.castShadow = true;
  headPivot.add(cranium);

  // Subtle sculpted 3D nose bridge + soft rounded tip aligned with painted nostrils
  const noseBridge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.02, 0.048, 8),
    skinMat,
  );
  noseBridge.position.set(0, 0.142, 0.165);
  noseBridge.rotation.x = 0.24;
  const noseTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.018, 10, 8),
    skinMat,
  );
  noseTip.scale.set(1.08, 0.84, 0.92);
  noseTip.position.set(0, 0.123, 0.176);
  headPivot.add(noseBridge, noseTip);

  // Sculpted left & right ears
  [-1, 1].forEach((side) => {
    const earOuter = new THREE.Mesh(
      new THREE.SphereGeometry(0.034, 12, 10),
      skinMat,
    );
    earOuter.scale.set(0.42, 1.15, 0.78);
    earOuter.position.set(side * 0.158, 0.15, -0.008);
    earOuter.rotation.z = side * -0.1;
    headPivot.add(earOuter);
  });

  // Helper for sculpted curved hair locks using CatmullRomCurve3 + TubeGeometry
  const addLock = (pts: Array<[number, number, number]>, radius: number) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const lock = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, radius, 7, false), hairMat);
    lock.castShadow = true;
    headPivot.add(lock);
  };

  // Multi-layered base scalp cap (silky textured hair strands)
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.188, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.59),
    hairMat,
  );
  hairCap.scale.set(0.95, 1.07, 1.02);
  hairCap.position.set(0, 0.175, -0.012);
  hairCap.rotation.x = -0.32;
  hairCap.castShadow = true;
  headPivot.add(hairCap);

  // Back nape volume so rear view reads lush and natural
  const nape = new THREE.Mesh(
    new THREE.SphereGeometry(0.152, 20, 14),
    hairMat,
  );
  nape.scale.set(0.96, 1.05, 0.72);
  nape.position.set(0, 0.125, -0.098);
  headPivot.add(nape);

  if (chosenHairStyle === 'short_classic') {
    // Neat textured layered front bangs sweeping gently across forehead
    [-0.1, -0.05, 0, 0.05, 0.1].forEach((bx, idx) => {
      addLock(
        [
          [bx * 0.85, 0.305, 0.04],
          [bx + 0.01, 0.275, 0.145],
          [bx + 0.025, 0.232 - Math.abs(idx - 2) * 0.008, 0.158],
        ],
        0.028,
      );
    });
    // Tapered sideburns
    [-1, 1].forEach((side) => {
      addLock(
        [
          [side * 0.148, 0.23, 0.04],
          [side * 0.156, 0.175, 0.032],
          [side * 0.148, 0.12, 0.026],
        ],
        0.021,
      );
    });
  } else if (chosenHairStyle === 'layered_messy') {
    // Tousled layered waves with natural volume
    [-0.12, -0.075, -0.02, 0.035, 0.085, 0.125].forEach((bx, idx) => {
      const droop = idx % 2 === 0 ? 0.215 : 0.238;
      addLock(
        [
          [bx * 0.7, 0.33, 0.0],
          [bx * 1.08, 0.295, 0.125],
          [bx * 1.05 + (idx % 2 === 0 ? 0.02 : -0.015), droop, 0.155],
        ],
        0.031,
      );
    });
    // Crown texture tufts
    [-0.06, 0, 0.065].forEach((tx, idx) => {
      addLock(
        [
          [tx, 0.315, -0.04],
          [tx + 0.02, 0.352 + (idx === 1 ? 0.014 : 0), 0.03],
          [tx - 0.01, 0.33, 0.11],
        ],
        0.03,
      );
    });
    [-1, 1].forEach((side) => {
      addLock(
        [
          [side * 0.15, 0.23, 0.05],
          [side * 0.165, 0.16, 0.035],
          [side * 0.15, 0.095, 0.02],
        ],
        0.024,
      );
    });
  } else if (chosenHairStyle === 'side_part') {
    // Clean side-parted sweep
    [-0.06, -0.01, 0.04, 0.09, 0.13].forEach((bx, idx) => {
      addLock(
        [
          [-0.075, 0.318, 0.055],
          [bx, 0.292 - idx * 0.008, 0.145],
          [bx + 0.04, 0.24 - idx * 0.012, 0.135],
        ],
        0.028,
      );
    });
    addLock(
      [
        [-0.08, 0.31, 0.05],
        [-0.14, 0.26, 0.085],
        [-0.155, 0.195, 0.06],
      ],
      0.026,
    );
  } else if (chosenHairStyle === 'long_flowing') {
    // Curtain bangs framing the face
    [-1, 1].forEach((side) => {
      addLock(
        [
          [0, 0.318, 0.08],
          [side * 0.08, 0.275, 0.155],
          [side * 0.148, 0.195, 0.115],
        ],
        0.031,
      );
      // Long silky shoulder-length side locks
      addLock(
        [
          [side * 0.145, 0.245, 0.03],
          [side * 0.172, 0.12, 0.055],
          [side * 0.168, -0.04, 0.04],
          [side * 0.148, -0.15, 0.015],
        ],
        0.036,
      );
      addLock(
        [
          [side * 0.125, 0.21, -0.06],
          [side * 0.145, 0.04, -0.095],
          [side * 0.13, -0.16, -0.115],
        ],
        0.044,
      );
    });
    // Full flowing back hair curtain
    [-0.08, -0.03, 0.03, 0.08].forEach((bx) => {
      addLock(
        [
          [bx, 0.21, -0.115],
          [bx * 1.15, 0.04, -0.145],
          [bx * 1.18, -0.17, -0.16],
        ],
        0.048,
      );
    });
  } else if (chosenHairStyle === 'side_braid') {
    // Soft side-swept bangs + realistic woven side braid resting over shoulder
    [-1, 1].forEach((side) => {
      addLock(
        [
          [0, 0.316, 0.075],
          [side * 0.078, 0.27, 0.152],
          [side * 0.142, 0.19, 0.105],
        ],
        0.029,
      );
    });
    // Woven multi-segment braid descending over right shoulder
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Mesh(
        new THREE.SphereGeometry(0.042 - i * 0.003, 10, 8),
        hairMat,
      );
      seg.scale.set(1.05, 0.85, 0.82);
      seg.position.set(
        0.135 + Math.sin(i * 0.6) * 0.015,
        0.08 - i * 0.056,
        -0.06 + i * 0.028,
      );
      headPivot.add(seg);
    }
    // Ribbon tie
    const tie = new THREE.Mesh(
      new THREE.TorusGeometry(0.024, 0.009, 6, 14),
      new THREE.MeshStandardMaterial({ color: '#7a2125', roughness: 0.65 }),
    );
    tie.position.set(0.14, -0.22, 0.095);
    tie.rotation.x = Math.PI / 2;
    headPivot.add(tie);
  } else {
    // Low ponytail with soft face-framing wisps
    [-1, 1].forEach((side) => {
      addLock(
        [
          [side * 0.02, 0.315, 0.08],
          [side * 0.09, 0.268, 0.145],
          [side * 0.142, 0.165, 0.082],
        ],
        0.026,
      );
    });
    // Elastic band at nape
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.042, 0.012, 8, 16),
      new THREE.MeshStandardMaterial({ color: '#591e21', roughness: 0.6 }),
    );
    band.position.set(0, 0.085, -0.175);
    headPivot.add(band);
    // Flowing ponytail tail
    [-0.025, 0, 0.025].forEach((px) => {
      addLock(
        [
          [px * 0.4, 0.085, -0.18],
          [px, -0.02, -0.245],
          [px * 1.4, -0.165, -0.22],
        ],
        0.036,
      );
    });
  }

  // Arms
  const makeArm = (x: number) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(x, 0.58, 0);

    const upper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.062, 0.29, 10),
      coatMat,
    );
    upper.position.y = -0.14;
    upper.castShadow = true;
    shoulder.add(upper);

    const fore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.05, 0.26, 10),
      coatMat,
    );
    fore.position.y = -0.38;
    fore.castShadow = true;
    shoulder.add(fore);

    const hand = new THREE.Mesh(
      new THREE.SphereGeometry(0.052, 10, 8),
      skinMat,
    );
    hand.position.y = -0.53;
    shoulder.add(hand);
    return shoulder;
  };

  const leftArm = makeArm(-0.275);
  const rightArm = makeArm(0.275);
  rightArm.rotation.x = -0.68;

  // Detailed Brass Storm Lantern held forward in right hand
  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(0, -0.58, 0.14);
  const bail = new THREE.Mesh(
    new THREE.TorusGeometry(0.075, 0.01, 6, 12, Math.PI),
    brassMat,
  );
  bail.position.y = 0.14;
  const topCap = new THREE.Mesh(
    new THREE.ConeGeometry(0.115, 0.09, 6),
    brassMat,
  );
  topCap.position.y = 0.11;
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.058, 0.16, 10),
    lanternGlowMat,
  );
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.078, 0.072, 0.17, 10),
    new THREE.MeshPhysicalMaterial({
      color: '#e6d8bd',
      roughness: 0.15,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    }),
  );
  const botCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.092, 0.105, 0.045, 6),
    brassMat,
  );
  botCap.position.y = -0.1;

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const strut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.18, 4),
      brassMat,
    );
    strut.position.set(Math.cos(a) * 0.082, 0, Math.sin(a) * 0.082);
    lanternGroup.add(strut);
  }

  const lanternLight = new THREE.PointLight(c.lanternColor, 4.6, 15, 1.5);
  lanternLight.position.set(0, 0.02, 0.15);
  lanternGroup.add(bail, topCap, core, glass, botCap, lanternLight);
  rightArm.add(lanternGroup);

  torsoPivot.add(leftArm, rightArm);

  return {
    root,
    torsoPivot,
    headPivot,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    lanternLight,
    lanternGlowMat,
    lanternGroup,
    disposableTextures,
  };
}

/**
 * High-Detail Terrifying (Non-Gory) 3D Ghost Entity (~2.45m tall gaunt figure)
 * Features tattered layered shrouds, skeletal reaching arms, hollowed hood,
 * detailed cracked porcelain face texture, and swirling spectral mist.
 */
export function createRealisticGhostRig(shadowTex: THREE.CanvasTexture): GhostRig {
  const root = new THREE.Group();
  const faceTex = createGhostFaceTexture();
  const alphaTex = createGhostShroudAlpha();

  const shroudMat = new THREE.MeshStandardMaterial({
    color: '#1b2028',
    emissive: '#16202e',
    emissiveIntensity: 0.45,
    alphaMap: alphaTex,
    transparent: true,
    opacity: 0,
    roughness: 0.92,
    metalness: 0.05,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const innerRobeMat = new THREE.MeshStandardMaterial({
    color: '#0e1117',
    emissive: '#0c1522',
    emissiveIntensity: 0.35,
    alphaMap: alphaTex,
    transparent: true,
    opacity: 0,
    roughness: 0.96,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const boneMat = new THREE.MeshStandardMaterial({
    color: '#9aa4ae',
    emissive: '#223244',
    emissiveIntensity: 0.38,
    transparent: true,
    opacity: 0,
    roughness: 0.65,
    depthWrite: false,
  });

  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    emissive: '#2e4157',
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0,
    roughness: 0.5,
  });

  // Ground shadow
  const gShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.8, 1.8),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
  );
  gShadow.rotation.x = -Math.PI / 2;
  gShadow.position.y = 0.02;
  root.add(gShadow);

  // Inner dark gaunt column body
  const innerBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.62, 2.05, 16, 4, true),
    innerRobeMat,
  );
  innerBody.position.y = 1.05;
  root.add(innerBody);

  // Outer flowing tattered shroud mantle
  const outerShroud = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.92, 1.95, 18, 4, true),
    shroudMat,
  );
  outerShroud.position.y = 1.15;
  outerShroud.scale.set(1.08, 1, 0.72);
  root.add(outerShroud);

  // 6 floating shredded cloth tendrils hanging around waist/hem
  const shroudStrips: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 1.45, 2, 4),
      shroudMat,
    );
    strip.position.set(Math.cos(a) * 0.48, 0.86, Math.sin(a) * 0.34);
    strip.rotation.y = -a + Math.PI / 2;
    root.add(strip);
    shroudStrips.push(strip);
  }

  // Gaunt hunched shoulders
  const shoulders = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.24, 0.32),
    shroudMat,
  );
  shoulders.position.set(0, 1.96, -0.02);
  root.add(shoulders);

  // Head & deep overhanging hood pivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 2.15, 0.06);
  root.add(headPivot);

  const hoodBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.31, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.82),
    innerRobeMat,
  );
  hoodBack.position.set(0, 0.14, -0.04);
  hoodBack.rotation.x = -0.35;
  hoodBack.scale.set(0.96, 1.24, 1.16);
  headPivot.add(hoodBack);

  const facePlane = new THREE.Mesh(
    new THREE.SphereGeometry(0.215, 18, 16),
    faceMat,
  );
  facePlane.scale.set(0.84, 1.16, 0.72);
  facePlane.position.set(0, 0.12, 0.08);
  headPivot.add(facePlane);

  // Elongated gaunt reaching arms with clawed fingers
  const makeGhostArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.44, 1.92, 0);

    const sleeve = new THREE.Mesh(
      new THREE.ConeGeometry(0.19, 0.82, 10, 1, true),
      shroudMat,
    );
    sleeve.rotation.x = Math.PI;
    sleeve.position.y = -0.32;
    arm.add(sleeve);

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.022, 0.56, 8),
      boneMat,
    );
    forearm.position.set(0, -0.62, 0.06);
    forearm.rotation.x = -0.25;
    arm.add(forearm);

    // 4 elongated skeletal clawed fingers
    for (let f = -1.5; f <= 1.5; f += 1) {
      const finger = new THREE.Mesh(
        new THREE.ConeGeometry(0.011, 0.22, 5),
        boneMat,
      );
      finger.position.set(f * 0.022, -0.94, 0.14);
      finger.rotation.x = Math.PI - 0.35;
      finger.rotation.z = f * 0.12;
      arm.add(finger);
    }
    arm.rotation.x = -0.62;
    return arm;
  };
  const leftArm = makeGhostArm(-1);
  const rightArm = makeGhostArm(1);
  root.add(leftArm, rightArm);

  // Spectral mist aura points drifting around the ghost
  const count = 48;
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = 0.45 + Math.random() * 0.9;
    arr[i * 3] = Math.cos(ang) * rad;
    arr[i * 3 + 1] = 0.2 + Math.random() * 2.4;
    arr[i * 3 + 2] = Math.sin(ang) * rad;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const mistPoints = new THREE.Points(
    pGeo,
    new THREE.PointsMaterial({
      color: '#7da1c4',
      size: 0.14,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  root.add(mistPoints);

  // Eerie cold moonlight point light hugging the ghost
  const auraLight = new THREE.PointLight('#6c95bf', 0, 8, 1.8);
  auraLight.position.set(0, 2.0, 0.4);
  root.add(auraLight);

  return {
    root,
    headPivot,
    leftArm,
    rightArm,
    shroudStrips,
    fadeMaterials: [shroudMat, innerRobeMat, boneMat, faceMat],
    mistPoints,
    auraLight,
    faceMat,
  };
}

/**
 * Ornate 3D Chapter Key used on pedestals & in gate-unlock animation.
 */
export function createOrnateKeyMesh(hexColor: string): THREE.Group {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({
    color: hexColor,
    emissive: hexColor,
    emissiveIntensity: 0.32,
    roughness: 0.22,
    metalness: 0.92,
  });

  // Ornate bow ring
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.036, 10, 24), metal);
  bow.position.y = 0.32;
  const bowCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.08, 0),
    metal,
  );
  bowCore.position.y = 0.32;

  // Collar + shaft
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.068, 0.07, 10),
    metal,
  );
  collar.position.y = 0.12;
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.56, 10),
    metal,
  );
  shaft.position.y = -0.18;

  // Double notched key bit teeth
  const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.055, 0.042), metal);
  tooth1.position.set(0.075, -0.34, 0);
  const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.042), metal);
  tooth2.position.set(0.06, -0.42, 0);

  g.add(bow, bowCore, collar, shaft, tooth1, tooth2);
  return g;
}

/**
 * Massive uniquely styled locked Chapter Gate at the end of every corridor.
 */
export function createChapterGateRig(chapter: ChapterData): ChapterGateRig {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#181c22',
    roughness: 0.45,
    metalness: 0.82,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: chapter.gateColorHex,
    roughness: 0.34,
    metalness: 0.78,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#22242a',
    roughness: 0.9,
    metalness: 0.08,
  });

  // Heavy arched stone surround
  [-2.1, 2.1].forEach((px) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.85, 4.9, 0.95), stoneMat);
    pil.position.set(px, 2.45, 0);
    group.add(pil);
  });
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.9, 1.05), stoneMat);
  lintel.position.set(0, 4.8, 0);
  group.add(lintel);

  // Keystone emblem with glowing lock status
  const lockGlowMat = new THREE.MeshStandardMaterial({
    color: '#8a2326',
    emissive: '#8a2326',
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });
  const seal = new THREE.Mesh(
    new THREE.TorusGeometry(0.45, 0.075, 10, 24),
    lockGlowMat,
  );
  seal.position.set(0, 4.78, 0.54);
  group.add(seal);

  // Portal glow plane behind double gate doors
  const portalGlowMat = new THREE.MeshBasicMaterial({
    color: chapter.id === 8 ? '#ffe2a3' : chapter.accentHex,
  });
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 4.4), portalGlowMat);
  portal.position.set(0, 2.2, -0.35);
  group.add(portal);

  // Double hinged gate doors
  const buildLeaf = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 1.72, 0, 0.12);

    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 4.35, 0.2),
      ironMat,
    );
    panel.position.set(-side * 0.85, 2.175, 0);
    panel.castShadow = true;
    pivot.add(panel);

    // Horizontal reinforced iron straps
    for (const ry of [0.8, 2.2, 3.6]) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(1.72, 0.16, 0.26),
        trimMat,
      );
      bar.position.set(-side * 0.85, ry, 0);
      pivot.add(bar);
    }

    // Gate handle ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.025, 8, 16),
      trimMat,
    );
    ring.position.set(-side * 1.48, 1.9, 0.15);
    pivot.add(ring);

    return pivot;
  };
  const leftPivot = buildLeaf(-1);
  const rightPivot = buildLeaf(1);
  group.add(leftPivot, rightPivot);

  // Key insertion prop (flies into lock during unlock animation)
  const keyInsertMesh = createOrnateKeyMesh(chapter.gateColorHex);
  keyInsertMesh.scale.setScalar(0.85);
  keyInsertMesh.position.set(0, 2.0, 1.45);
  keyInsertMesh.rotation.x = Math.PI / 2;
  keyInsertMesh.visible = false;
  group.add(keyInsertMesh);

  return {
    group,
    leftPivot,
    rightPivot,
    keyInsertMesh,
    lockGlowMat,
    portalGlowMat,
  };
}

/**
 * Adds rich, chapter-authentic composite furniture inside every 3D room.
 */
export function populateRealisticRoomProps(
  parent: THREE.Group,
  theme: RoomTheme,
  accentHex: string,
  extraTextures: THREE.Texture[],
): THREE.Mesh[] {
  const spinners: THREE.Mesh[] = [];
  const darkOak = new THREE.MeshStandardMaterial({
    color: '#211610',
    roughness: 0.82,
    metalness: 0.06,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#1b1f26',
    roughness: 0.45,
    metalness: 0.82,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#8f6c38',
    roughness: 0.34,
    metalness: 0.85,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.28,
    roughness: 0.38,
    metalness: 0.45,
  });

  // Hanging ornate iron chandelier overhead
  const chand = new THREE.Group();
  chand.position.set(0, 5.2, -0.5);
  const chain = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 1.4, 6),
    ironMat,
  );
  chain.position.y = 0.7;
  const hoop = new THREE.Mesh(
    new THREE.TorusGeometry(1.1, 0.045, 8, 24),
    ironMat,
  );
  hoop.rotation.x = Math.PI / 2;
  chand.add(chain, hoop);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const candle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.034, 0.22, 6),
      new THREE.MeshStandardMaterial({ color: '#c8bea8', roughness: 0.85 }),
    );
    candle.position.set(Math.cos(a) * 1.1, 0.14, Math.sin(a) * 1.1);
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.03, 0.12, 6),
      new THREE.MeshBasicMaterial({ color: '#f5b856' }),
    );
    tip.position.set(Math.cos(a) * 1.1, 0.3, Math.sin(a) * 1.1);
    chand.add(candle, tip);
  }
  parent.add(chand);

  if (theme === 'classroom') {
    // Old wooden student desks & high-back chairs + C++ chalkboard on left wall
    [-4.8, 4.8].forEach((dx) => {
      [-3.5, -0.8].forEach((dz) => {
        const desk = new THREE.Group();
        desk.position.set(dx, 0, dz);
        const top = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, 0.08, 0.85),
          darkOak,
        );
        top.position.y = 0.82;
        desk.add(top);
        [-0.6, 0.6].forEach((lx) => {
          [-0.32, 0.32].forEach((lz) => {
            const leg = new THREE.Mesh(
              new THREE.BoxGeometry(0.07, 0.8, 0.07),
              darkOak,
            );
            leg.position.set(lx, 0.4, lz);
            desk.add(leg);
          });
        });
        parent.add(desk);
      });
    });

    const boardTex = createChalkboardTexture();
    extraTextures.push(boardTex);
    const boardFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 2.2, 4.2),
      darkOak,
    );
    boardFrame.position.set(-7.38, 2.9, -4.2);
    const boardFace = new THREE.Mesh(
      new THREE.PlaneGeometry(3.9, 1.9),
      new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.92 }),
    );
    boardFace.position.set(-7.28, 2.9, -4.2);
    boardFace.rotation.y = Math.PI / 2;
    parent.add(boardFrame, boardFace);
  } else if (theme === 'laboratory') {
    // Oak apothecary workbenches, glass alembics, brass microscope silhouette
    [-4.8, 4.8].forEach((bx, sideIdx) => {
      const bench = new THREE.Group();
      bench.position.set(bx, 0, -4.2);
      const top = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.12, 1.1),
        darkOak,
      );
      top.position.y = 0.98;
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.92, 0.96),
        new THREE.MeshStandardMaterial({ color: '#1b1613', roughness: 0.88 }),
      );
      body.position.y = 0.46;
      bench.add(top, body);
      [-0.75, -0.25, 0.35, 0.8].forEach((fx, i) => {
        const glass = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.18, 0.48 + (i % 2) * 0.14, 10),
          i % 2 === sideIdx
            ? new THREE.MeshStandardMaterial({
                color: '#5fa096',
                emissive: '#275951',
                emissiveIntensity: 0.4,
                transparent: true,
                opacity: 0.72,
                roughness: 0.15,
              })
            : new THREE.MeshStandardMaterial({
                color: '#c9a66b',
                transparent: true,
                opacity: 0.55,
                roughness: 0.2,
              }),
        );
        glass.position.set(fx, 1.32, 0);
        bench.add(glass);
      });
      parent.add(bench);
    });
  } else if (theme === 'gallery') {
    // Mechanical room: rotating giant riveted iron gears & steam pipes
    [-6.9, 6.9].forEach((gx, idx) => {
      const gear = new THREE.Mesh(
        new THREE.TorusGeometry(1.45, 0.22, 8, 12),
        idx === 0 ? brassMat : ironMat,
      );
      gear.rotation.y = Math.PI / 2;
      gear.position.set(gx, 3.1, -4.4);
      parent.add(gear);
      spinners.push(gear);

      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 6.4, 10),
        ironMat,
      );
      pipe.position.set(gx * 0.94, 3.2, -1.6);
      parent.add(pipe);
    });
  } else if (theme === 'basement') {
    // Security corridor rooms: iron cell bars & cold flickering ceiling fixture
    [-5.8, 5.8].forEach((sx) => {
      for (let b = -2; b <= 2; b++) {
        const bar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.05, 4.4, 8),
          ironMat,
        );
        bar.position.set(sx, 2.2, -4.2 + b * 0.55);
        parent.add(bar);
      }
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.18, 2.8),
        ironMat,
      );
      rail.position.set(sx, 4.35, -4.2);
      parent.add(rail);
    });
  } else if (theme === 'library' || theme === 'archive') {
    // Floor-to-ceiling antique bookshelves packed with leather volumes
    const bookColors = ['#3d191c', '#1e2c24', '#282238', '#42301b', '#1b2738'];
    [-6.2, 6.2].forEach((sx) => {
      [-4.6, -1.2].forEach((sz) => {
        const shelf = new THREE.Group();
        shelf.position.set(sx, 0, sz);
        const caseBody = new THREE.Mesh(
          new THREE.BoxGeometry(0.85, 4.6, 2.4),
          darkOak,
        );
        caseBody.position.y = 2.3;
        shelf.add(caseBody);
        for (let r = 0; r < 5; r++) {
          const row = new THREE.Mesh(
            new THREE.BoxGeometry(0.92, 0.42, 2.0),
            new THREE.MeshStandardMaterial({
              color: bookColors[(r + (sx > 0 ? 2 : 0)) % bookColors.length],
              roughness: 0.9,
            }),
          );
          row.position.y = 0.65 + r * 0.85;
          shelf.add(row);
        }
        parent.add(shelf);
      });
    });
  } else if (theme === 'computer') {
    // Abandoned CRT terminal racks & blinking relay cabinets
    [-5.3, 5.3].forEach((cx) => {
      const rack = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 3.6, 2.2),
        ironMat,
      );
      rack.position.set(cx, 1.8, -4.2);
      parent.add(rack);

      for (let i = 0; i < 4; i++) {
        const led = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.08, 0.08),
          i % 2 === 0 ? accentMat : new THREE.MeshBasicMaterial({ color: '#4d9b6b' }),
        );
        led.position.set(cx > 0 ? cx - 0.56 : cx + 0.56, 1.2 + i * 0.6, -3.7);
        parent.add(led);
      }

      const desk = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 0.9, 1.6),
        darkOak,
      );
      desk.position.set(cx, 0.45, -1.2);
      const crt = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 0.55, 0.7),
        ironMat,
      );
      crt.position.set(cx, 1.18, -1.2);
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.55, 0.4),
        accentMat,
      );
      screen.position.set(cx > 0 ? cx - 0.36 : cx + 0.36, 1.18, -1.2);
      screen.rotation.y = cx > 0 ? -Math.PI / 2 : Math.PI / 2;
      parent.add(desk, crt, screen);
    });
  } else {
    // Deep shadow/foyer: torn crimson velvet banners + hanging iron chains
    [-5.8, 5.8].forEach((bx) => {
      const banner = new THREE.Mesh(
        new THREE.PlaneGeometry(1.2, 3.4),
        new THREE.MeshStandardMaterial({
          color: '#3a1417',
          roughness: 0.96,
          side: THREE.DoubleSide,
        }),
      );
      banner.position.set(bx, 3.2, -5.2);
      banner.rotation.y = bx > 0 ? -0.3 : 0.3;
      parent.add(banner);
    });
    [-4.2, 4.2].forEach((cx) => {
      const chainDrop = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.035, 3.8, 6),
        ironMat,
      );
      chainDrop.position.set(cx, 4.5, -2.5);
      parent.add(chainDrop);
    });
  }

  return spinners;
}
