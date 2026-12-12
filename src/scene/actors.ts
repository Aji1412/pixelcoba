import * as THREE from 'three';
import { PALETTE } from '../config/styleConfig';
import { createNoiseTexture } from '../engine/textures';
import { stepTime } from '../engine/timeline';

export interface KeeperRig {
  readonly group: THREE.Group;
  readonly lanternWorldAnchor: THREE.Object3D;
  readonly lanternLight: THREE.PointLight;
  readonly update: (localTime: number, mode: 'walk' | 'desk' | 'silhouette') => void;
}

/**
 * 100% procedural PS1-style segmented Signal Keeper (Unit-09):
 * All lit surfaces use NearestFilter procedural pixel noise textures.
 */
export function createKeeperRig(silhouetteOnly = false): KeeperRig {
  const group = new THREE.Group();

  const cloakTex = createNoiseTexture('#382c24', '#584436', 701);
  const trimTex = createNoiseTexture('#a82824', '#d44238', 702);
  const maskTex = createNoiseTexture('#1d1b22', '#2f2c36', 703);
  const brassTex = createNoiseTexture('#a68036', '#d8b45c', 704);

  const cloakMat = silhouetteOnly
    ? new THREE.MeshBasicMaterial({ color: PALETTE.silhouetteBlack })
    : new THREE.MeshLambertMaterial({ map: cloakTex, flatShading: true });

  const trimMat = silhouetteOnly
    ? new THREE.MeshBasicMaterial({ color: PALETTE.silhouetteBlack })
    : new THREE.MeshLambertMaterial({ map: trimTex, flatShading: true });

  const maskMat = silhouetteOnly
    ? new THREE.MeshBasicMaterial({ color: PALETTE.silhouetteBlack })
    : new THREE.MeshLambertMaterial({ map: maskTex, flatShading: true });

  const brassMat = silhouetteOnly
    ? new THREE.MeshBasicMaterial({ color: PALETTE.silhouetteBlack })
    : new THREE.MeshLambertMaterial({ map: brassTex, flatShading: true });

  // Lower flared robe (8-sided truncated cone)
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.52, 1.32, 8, 1), cloakMat);
  robe.position.y = 0.66;
  robe.castShadow = !silhouetteOnly;
  robe.receiveShadow = !silhouetteOnly;
  group.add(robe);

  // Upper shoulder mantle
  const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.36, 0.34, 8, 1), cloakMat);
  mantle.position.y = 1.38;
  mantle.castShadow = !silhouetteOnly;
  group.add(mantle);

  // Red signal scarf / collar accent
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.09, 8), trimMat);
  collar.position.y = 1.48;
  group.add(collar);

  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.04), trimMat);
  scarfTail.position.set(0.05, 1.32, 0.24);
  scarfTail.rotation.z = -0.14;
  group.add(scarfTail);

  // Head + faceted hood
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.66, 0.02);
  group.add(headGroup);

  const hood = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), cloakMat);
  hood.scale.set(0.95, 1.08, 1.1);
  hood.castShadow = !silhouetteOnly;
  headGroup.add(hood);

  const visor = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.24, 6), maskMat);
  visor.rotation.x = Math.PI * 0.52;
  visor.position.set(0, -0.02, 0.18);
  headGroup.add(visor);

  const eyeMat = new THREE.MeshBasicMaterial({
    color: silhouetteOnly ? PALETTE.abyssViolet : 0xffe498,
  });
  const eyeGeo = new THREE.BoxGeometry(0.055, 0.04, 0.04);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.065, 0.01, 0.21);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.065, 0.01, 0.21);
  headGroup.add(leftEye, rightEye);

  // Right arm (lantern-bearing segmented cylinder with flat sleeve end-cap)
  const rightArm = new THREE.Group();
  rightArm.position.set(0.28, 1.38, 0.02);
  group.add(rightArm);

  const sleeveGeo = new THREE.CylinderGeometry(0.075, 0.11, 0.54, 6);
  const rightSleeve = new THREE.Mesh(sleeveGeo, cloakMat);
  rightSleeve.position.set(0, -0.22, 0.12);
  rightSleeve.rotation.x = -0.58;
  rightSleeve.castShadow = !silhouetteOnly;
  rightArm.add(rightSleeve);

  // Brass lantern suspended from right hand
  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(0.04, -0.42, 0.34);
  rightArm.add(lanternGroup);

  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.08, 6), brassMat);
  lanternCap.position.y = 0.13;
  const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.05, 6), brassMat);
  lanternBase.position.y = -0.11;
  const lanternCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.19, 6),
    new THREE.MeshBasicMaterial({
      color: silhouetteOnly ? PALETTE.silhouetteBlack : PALETTE.lanternCore,
    }),
  );
  lanternGroup.add(lanternCap, lanternBase, lanternCore);

  const lanternLight = new THREE.PointLight(
    PALETTE.lanternWarm,
    silhouetteOnly ? 0 : 8.5,
    11.0,
    1.5,
  );
  lanternLight.position.set(0, 0, 0.08);
  lanternGroup.add(lanternLight);

  // Left arm (segmented cylinder)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.28, 1.38, 0.02);
  group.add(leftArm);

  const leftSleeve = new THREE.Mesh(sleeveGeo, cloakMat);
  leftSleeve.position.set(0, -0.24, 0.04);
  leftSleeve.rotation.x = -0.15;
  leftSleeve.castShadow = !silhouetteOnly;
  leftArm.add(leftSleeve);

  const update = (localTime: number, mode: 'walk' | 'desk' | 'silhouette'): void => {
    const t = stepTime(localTime, 12);
    if (mode === 'walk') {
      group.position.y = Math.abs(Math.sin(t * 4.5)) * 0.04;
      group.rotation.z = Math.sin(t * 2.25) * 0.025;
      rightArm.rotation.x = Math.sin(t * 2.25) * 0.08;
      leftArm.rotation.x = -Math.sin(t * 4.5) * 0.22;
      lanternGroup.rotation.z = Math.sin(t * 3.8) * 0.12;
      lanternLight.intensity =
        8.2 + Math.sin(localTime * 19.3) * 0.65 + Math.cos(localTime * 31.7) * 0.4;
    } else if (mode === 'desk') {
      lanternGroup.visible = false;
      lanternLight.intensity = 0;
      const lean = Math.min(1, localTime / 2.2);
      headGroup.rotation.x = 0.12 + lean * 0.16;
      rightArm.rotation.x = -0.55 - Math.sin(t * 6.0) * 0.06;
      leftArm.rotation.x = -0.62 + Math.cos(t * 5.0) * 0.05;
    } else {
      lanternGroup.visible = false;
      lanternLight.intensity = 0;
      headGroup.rotation.x = -0.18 - Math.sin(t * 1.5) * 0.04;
      scarfTail.rotation.z = -0.28 + Math.sin(t * 7.5) * 0.18;
    }
  };

  return { group, lanternWorldAnchor: lanternCore, lanternLight, update };
}

export interface MonolithRig {
  readonly group: THREE.Group;
  readonly eyeAnchor: THREE.Object3D;
  readonly update: (localTime: number) => void;
}

/** Towering faceted abyssal silhouette with unmistakable jagged crown/shoulder spires. */
export function createMonolithRig(): MonolithRig {
  const group = new THREE.Group();
  const darkMat = new THREE.MeshBasicMaterial({ color: 0x06050a });
  const violetMat = new THREE.MeshBasicMaterial({ color: PALETTE.abyssViolet });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xf4dcff });

  // Main jagged spire body
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.35, 5.2, 6), darkMat);
  spire.position.y = 2.6;
  group.add(spire);

  // High shoulder fins + jagged crown horns visible directly against the giant moon
  const shoulderGeo = new THREE.ConeGeometry(0.52, 2.2, 5);
  const leftShoulder = new THREE.Mesh(shoulderGeo, darkMat);
  leftShoulder.position.set(-1.05, 3.65, 0.1);
  leftShoulder.rotation.z = 0.62;
  const rightShoulder = new THREE.Mesh(shoulderGeo, darkMat);
  rightShoulder.position.set(1.05, 3.65, 0.1);
  rightShoulder.rotation.z = -0.62;
  group.add(leftShoulder, rightShoulder);

  const hornGeo = new THREE.ConeGeometry(0.24, 1.35, 4);
  const leftHorn = new THREE.Mesh(hornGeo, darkMat);
  leftHorn.position.set(-0.46, 5.15, 0);
  leftHorn.rotation.z = 0.28;
  const rightHorn = new THREE.Mesh(hornGeo, darkMat);
  rightHorn.position.set(0.46, 5.15, 0);
  rightHorn.rotation.z = -0.28;
  const centerCrown = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.0, 4), darkMat);
  centerCrown.position.set(0, 5.45, 0);
  group.add(leftHorn, rightHorn, centerCrown);

  // Glowing abyssal beacon eyes
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.14), violetMat);
  eyeL.position.set(-0.26, 4.15, 0.55);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.14), violetMat);
  eyeR.position.set(0.26, 4.15, 0.55);
  const eyeCenter = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), coreMat);
  eyeCenter.position.set(0, 4.5, 0.58);
  group.add(eyeL, eyeR, eyeCenter);

  const update = (localTime: number): void => {
    const rise = Math.min(1, localTime / 2.6);
    const eased = 1 - Math.pow(1 - rise, 3);
    group.position.y = -3.6 + eased * 3.15;
    eyeCenter.rotation.y = stepTime(localTime, 12) * 1.6;
  };

  return { group, eyeAnchor: eyeCenter, update };
}
