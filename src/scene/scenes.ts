import * as THREE from 'three';
import { PALETTE } from '../config/styleConfig';
import {
  createBayerMoonMaterial,
  createRadialCoronaMaterial,
  createVolumetricConeMaterial,
} from '../engine/postShaders';
import {
  createBrickTexture,
  createCobblestoneTexture,
  createGratingTexture,
  createHazardStripeTexture,
  createNoiseTexture,
  createOscilloscopeScreen,
  createTileTexture,
  type OscilloscopeScreen,
} from '../engine/textures';
import { createSeededRng, lerp, smoothstep, springEase } from '../engine/timeline';
import { createKeeperRig, createMonolithRig, type KeeperRig, type MonolithRig } from './actors';

export interface SceneUpdateResult {
  readonly calloutWorldPos: THREE.Vector3 | null;
  readonly alertTint: number;
  readonly colorSteps: number;
}

export interface ManagedScene {
  readonly scene: THREE.Scene;
  readonly update: (localTime: number, camera: THREE.PerspectiveCamera) => SceneUpdateResult;
  readonly dispose: () => void;
}

function buildScene1NorthReef(): ManagedScene {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0e1e);
  scene.fog = new THREE.FogExp2(0x131326, 0.048);

  // Mood Archetype A: Warm Lantern Night + Deep Indigo Ambient + Cool Moon Rim
  const ambient = new THREE.AmbientLight(0x1e2444, 0.36);
  const moonRim = new THREE.DirectionalLight(0x7c8ee0, 1.15);
  moonRim.position.set(-4, 7, -5);
  moonRim.castShadow = true;
  moonRim.shadow.mapSize.set(512, 512);
  scene.add(ambient, moonRim);

  // Subtle warm fill on lighthouse tower from lamp room
  const towerWarmLight = new THREE.PointLight(0xffb44c, 8.0, 10, 1.5);
  towerWarmLight.position.set(-0.8, 5.2, -4.4);
  scene.add(towerWarmLight);

  // Wet cobblestone pier (translucent over mirrored reflection group)
  const cobbleTex = createCobblestoneTexture(5, 9);
  const pierMat = new THREE.MeshLambertMaterial({
    map: cobbleTex,
    transparent: true,
    opacity: 0.64,
  });
  const pier = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 16), pierMat);
  pier.rotation.x = -Math.PI / 2;
  pier.receiveShadow = true;
  scene.add(pier);

  // Mirrored wet reflection layer beneath pier
  const reflectionGroup = new THREE.Group();
  reflectionGroup.scale.y = -1;
  reflectionGroup.position.y = -0.02;
  scene.add(reflectionGroup);

  const reflKeeper = createKeeperRig(false);
  reflKeeper.lanternLight.intensity = 2.4;
  reflectionGroup.add(reflKeeper.group);

  // Dark sea water plane flanking pier
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.MeshBasicMaterial({ color: 0x060812 }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.2;
  scene.add(sea);

  // Foreground iron railing posts with procedural metal noise texture (Depth Band 1)
  const ironMat = new THREE.MeshLambertMaterial({
    map: createNoiseTexture('#242a3a', '#3a4358', 801),
    flatShading: true,
  });
  for (let i = 0; i < 6; i++) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.92, 0.12), ironMat);
    post.position.set(-1.95, 0.46, 5.0 - i * 2.0);
    scene.add(post);
  }
  const railBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 12.0), ironMat);
  railBar.position.set(-1.95, 0.88, 0.2);
  scene.add(railBar);

  // Hazard stripe curb along right pier edge
  const hazardTex = createHazardStripeTexture(8, 1);
  const curb = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.16, 14),
    new THREE.MeshLambertMaterial({ map: hazardTex }),
  );
  curb.position.set(1.85, 0.08, 0);
  scene.add(curb);

  // Midground Hero: Signal Keeper walking forward with glowing brass lantern
  const keeper: KeeperRig = createKeeperRig(false);
  keeper.group.position.set(0.08, 0, 1.2);
  scene.add(keeper.group);

  // Background Architecture: Brick Lighthouse Tower framed cleanly with visible rotating beam
  const brickTex = createBrickTexture(3, 4, 'warm');
  const towerMat = new THREE.MeshLambertMaterial({ map: brickTex, flatShading: true });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 1.28, 4.9, 10), towerMat);
  tower.position.set(-1.25, 2.45, -5.6);
  scene.add(tower);

  const lampRoom = new THREE.Mesh(
    new THREE.CylinderGeometry(0.64, 0.64, 0.72, 8),
    new THREE.MeshBasicMaterial({ color: PALETTE.lanternCore }),
  );
  lampRoom.position.set(-1.25, 5.2, -5.6);
  scene.add(lampRoom);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.88, 0.75, 8), ironMat);
  roof.position.set(-1.25, 5.92, -5.6);
  scene.add(roof);

  // Rotating volumetric lighthouse light cone sweeping visibly across upper-mid sky
  const beamPivot = new THREE.Group();
  beamPivot.position.set(-1.25, 5.2, -5.6);
  scene.add(beamPivot);

  const beamCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.9, 12.0, 12, 1, true),
    createVolumetricConeMaterial(0xffd278, 0.22),
  );
  beamCone.rotation.z = Math.PI / 2;
  beamCone.position.x = 6.0;
  beamPivot.add(beamCone);

  // Seeded pixel rain streaks
  const rng = createSeededRng(909);
  const rainCount = 110;
  const rainPositions = new Float32Array(rainCount * 6);
  const rainSeeds: Array<{ x: number; y: number; z: number; speed: number }> = [];
  for (let i = 0; i < rainCount; i++) {
    rainSeeds.push({
      x: (rng() - 0.5) * 9,
      y: rng() * 8,
      z: -3 + rng() * 9,
      speed: 5.5 + rng() * 3.5,
    });
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainLines = new THREE.LineSegments(
    rainGeo,
    new THREE.LineBasicMaterial({ color: 0x8ea4d4, transparent: true, opacity: 0.42 }),
  );
  scene.add(rainLines);

  const anchorVec = new THREE.Vector3();

  const update = (localTime: number, camera: THREE.PerspectiveCamera): SceneUpdateResult => {
    const zWalk = lerp(0.5, 1.9, smoothstep(0, 4.6, localTime));
    keeper.group.position.z = zWalk;
    keeper.update(localTime, 'walk');

    reflKeeper.group.position.set(keeper.group.position.x, keeper.group.position.y, zWalk);
    reflKeeper.update(localTime, 'walk');

    beamPivot.rotation.y = -0.35 + localTime * 0.42;

    const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < rainCount; i++) {
      const s = rainSeeds[i]!;
      const y = (((s.y - localTime * s.speed) % 8) + 8) % 8;
      posAttr.setXYZ(i * 2, s.x, y, s.z);
      posAttr.setXYZ(i * 2 + 1, s.x - 0.08, y - 0.36, s.z);
    }
    posAttr.needsUpdate = true;

    const swayX = Math.sin(localTime * 1.7) * 0.032;
    const swayY = Math.cos(localTime * 1.3) * 0.022;
    camera.fov = 45;
    camera.position.set(
      0.1 + swayX,
      lerp(1.92, 1.74, localTime / 5) + swayY,
      lerp(6.8, 5.45, localTime / 5),
    );
    camera.lookAt(-0.05, 1.5, zWalk - 0.8);
    camera.updateProjectionMatrix();

    keeper.lanternWorldAnchor.getWorldPosition(anchorVec);
    return {
      calloutWorldPos: localTime >= 0.4 && localTime <= 2.3 ? anchorVec.clone() : null,
      alertTint: 0,
      colorSteps: 13.0,
    };
  };

  return { scene, update, dispose: () => {} };
}

function buildScene2ListeningStation(): ManagedScene {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x161c26);
  scene.fog = new THREE.FogExp2(0x18202c, 0.032);

  // Mood Archetype B (High-Key Clinical Containment Wall vs Dark Actor) -> F (Red Alert at t >= 2.5s)
  const ambient = new THREE.AmbientLight(0x4c5a70, 0.36);
  scene.add(ambient);

  // Cool clinical fill aimed at tiled back wall so tiles & hazard stripes read crisply
  const wallFill = new THREE.DirectionalLight(0xc8dcf0, 0.95);
  wallFill.position.set(0.4, 3.2, 4.2);
  scene.add(wallFill);

  const overheadSpot = new THREE.SpotLight(PALETTE.clinicalKey, 15.0, 14, Math.PI / 3.1, 0.35, 1.2);
  overheadSpot.position.set(0, 4.1, 0.35);
  overheadSpot.target.position.set(0, 0.85, 0.2);
  overheadSpot.castShadow = true;
  overheadSpot.shadow.mapSize.set(512, 512);
  scene.add(overheadSpot, overheadSpot.target);

  const alertLight = new THREE.PointLight(PALETTE.alertRed, 0, 11.0, 1.4);
  alertLight.position.set(1.5, 3.2, 0.6);
  scene.add(alertLight);

  // Containment Room Architecture: Ceramic Tile Back Wall + Slate Brick Side Walls + Grating Floor
  const tileTex = createTileTexture(5, 4);
  const brickTex = createBrickTexture(3, 3, 'slate');
  const grateTex = createGratingTexture(5, 5);
  const hazardTex = createHazardStripeTexture(6, 1);

  const backWall = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 5.2),
    new THREE.MeshLambertMaterial({ map: tileTex }),
  );
  backWall.position.set(0, 2.6, -2.2);
  backWall.receiveShadow = true;
  scene.add(backWall);

  const leftWall = new THREE.Mesh(
    new THREE.PlaneGeometry(7.0, 5.2),
    new THREE.MeshLambertMaterial({ map: brickTex }),
  );
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-2.6, 2.6, 0.8);
  leftWall.receiveShadow = true;
  scene.add(leftWall);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 7.0),
    new THREE.MeshLambertMaterial({ map: grateTex }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Hazard caution stripe band across back wall
  const hazardBand = new THREE.Mesh(
    new THREE.PlaneGeometry(7.0, 0.26),
    new THREE.MeshLambertMaterial({ map: hazardTex }),
  );
  hazardBand.position.set(0, 1.32, -2.18);
  scene.add(hazardBand);

  // Background Observation Window (lowered to y=2.12 with subtle glare so captions stay clean)
  const frameMat = new THREE.MeshLambertMaterial({
    map: createNoiseTexture('#1e2430', '#323c4e', 802),
    flatShading: true,
  });
  const windowFrame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.05, 0.12), frameMat);
  windowFrame.position.set(0.35, 2.12, -2.18);
  scene.add(windowFrame);

  const windowGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(2.08, 0.86),
    new THREE.MeshBasicMaterial({ color: 0x0e1c24 }),
  );
  windowGlass.position.set(0.35, 2.12, -2.11);
  scene.add(windowGlass);

  const glareMat = new THREE.MeshBasicMaterial({ color: 0x226878 });
  for (let i = 0; i < 3; i++) {
    const streak = new THREE.Mesh(new THREE.PlaneGeometry(0.025, 0.78), glareMat);
    streak.position.set(-0.18 + i * 0.5, 2.12, -2.09);
    streak.rotation.z = -0.45;
    scene.add(streak);
  }

  // Overhead practical fluorescent fixture + volumetric light cone
  const lampFixture = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.12, 0.28),
    new THREE.MeshBasicMaterial({ color: 0xeef6ff }),
  );
  lampFixture.position.set(0, 4.15, 0.3);
  scene.add(lampFixture);

  const lampConeMat = createVolumetricConeMaterial(0xd8ecff, 0.15);
  const lampCone = new THREE.Mesh(new THREE.ConeGeometry(2.1, 3.8, 10, 1, true), lampConeMat);
  lampCone.position.set(0, 2.2, 0.3);
  scene.add(lampCone);

  // Rotating Red Alert Beacon + Cone (activates at t >= 2.5s)
  const beaconHousing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.14, 0.16, 8),
    new THREE.MeshBasicMaterial({ color: PALETTE.alertRed }),
  );
  beaconHousing.position.set(1.5, 3.35, -2.0);
  scene.add(beaconHousing);

  const alertConePivot = new THREE.Group();
  alertConePivot.position.set(1.5, 3.3, -1.95);
  scene.add(alertConePivot);

  const alertConeMat = createVolumetricConeMaterial(PALETTE.alertRed, 0.0);
  const alertCone = new THREE.Mesh(new THREE.ConeGeometry(1.5, 5.5, 10, 1, true), alertConeMat);
  alertCone.rotation.z = Math.PI / 2;
  alertCone.position.x = -2.75;
  alertConePivot.add(alertCone);

  // Steel Desk + Receiver Mk-IV Console (100% procedural noise textures)
  const steelMat = new THREE.MeshLambertMaterial({
    map: createNoiseTexture('#444d5c', '#5e6a7e', 803),
    flatShading: true,
  });
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 1.05), steelMat);
  deskTop.position.set(0.1, 0.92, 0.35);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  scene.add(deskTop);

  const legGeo = new THREE.BoxGeometry(0.08, 0.92, 0.08);
  for (const [lx, lz] of [
    [-0.95, -0.1],
    [1.15, -0.1],
    [-0.95, 0.8],
    [1.15, 0.8],
  ] as const) {
    const leg = new THREE.Mesh(legGeo, steelMat);
    leg.position.set(lx, 0.46, lz);
    scene.add(leg);
  }

  const osc: OscilloscopeScreen = createOscilloscopeScreen();
  const receiverBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.62, 0.56),
    new THREE.MeshLambertMaterial({
      map: createNoiseTexture('#2a323e', '#404c5c', 804),
      flatShading: true,
    }),
  );
  receiverBox.position.set(0.48, 1.28, 0.22);
  receiverBox.rotation.y = -0.22;
  receiverBox.castShadow = true;
  scene.add(receiverBox);

  const screenPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.44),
    new THREE.MeshBasicMaterial({ map: osc.texture }),
  );
  screenPlane.position.set(0, 0.02, 0.285);
  receiverBox.add(screenPlane);

  const screenGlow = new THREE.PointLight(PALETTE.sonarTeal, 3.2, 4.2, 1.6);
  screenGlow.position.set(0.4, 1.35, 0.72);
  scene.add(screenGlow);

  // Signal Keeper seated/leaning at desk (kept framed even during spring zoom punch)
  const keeper = createKeeperRig(false);
  keeper.group.position.set(-0.62, 0, 0.42);
  keeper.group.rotation.y = 0.78;
  scene.add(keeper.group);

  const anchorVec = new THREE.Vector3();

  const update = (localTime: number, camera: THREE.PerspectiveCamera): SceneUpdateResult => {
    const isAlert = localTime >= 2.5;
    osc.update(localTime, isAlert);
    keeper.update(localTime, 'desk');

    const strobe = isAlert ? 0.5 + 0.5 * Math.sin((localTime - 2.5) * 14.0) : 0;
    alertLight.intensity = strobe * 13.0;
    wallFill.intensity = isAlert ? 0.45 : 0.95;
    alertConeMat.uniforms['uOpacity']!.value = isAlert ? 0.28 : 0.0;
    alertConePivot.rotation.y = (localTime - 2.5) * 3.4;

    screenGlow.color.setHex(isAlert ? PALETTE.alertRed : PALETTE.sonarTeal);
    screenGlow.intensity = isAlert ? 4.2 + strobe * 1.8 : 3.2;

    // Camera: subtle creep, then snappy spring-eased zoom punch keeping BOTH Keeper and Receiver framed
    const baseZ = lerp(4.75, 4.35, smoothstep(0, 2.5, localTime));
    const punch = isAlert ? springEase((localTime - 2.5) / 0.55) : 0;
    const camZ = baseZ - punch * 0.46;
    const shakeX = isAlert ? Math.sin(localTime * 47) * 0.028 * Math.max(0, 1 - (localTime - 2.5)) : 0;

    camera.fov = 47;
    camera.position.set(0.0 + shakeX, 1.66 - punch * 0.08, camZ);
    camera.lookAt(-0.06, 1.32, 0.22);
    camera.updateProjectionMatrix();

    receiverBox.getWorldPosition(anchorVec);
    anchorVec.y += 0.25;
    return {
      calloutWorldPos: localTime >= 0.5 && localTime <= 3.8 ? anchorVec.clone() : null,
      alertTint: isAlert ? 0.36 + strobe * 0.32 : 0,
      colorSteps: isAlert ? 8.0 : 13.0,
    };
  };

  return { scene, update, dispose: () => {} };
}

function buildScene3AbyssalMoon(): ManagedScene {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05060e);
  scene.fog = new THREE.FogExp2(0x080a16, 0.022);

  // Mood Archetype D: Giant Bayer Moon Silhouette + Crushed Foreground
  const ambient = new THREE.AmbientLight(0x161a30, 0.14);
  scene.add(ambient);

  // Giant Bayer-dithered moon disk behind the horizon
  const moonMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 6.8), createBayerMoonMaterial());
  moonMesh.position.set(0, 4.1, -18.5);
  scene.add(moonMesh);

  // Smooth radial atmospheric corona glow behind moon
  const corona = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 11.6), createRadialCoronaMaterial(0x7c5428));
  corona.position.set(0, 4.1, -18.7);
  scene.add(corona);

  // True 1px seeded twinkling starfield extending high overhead for Scene 3B Outro
  const rng = createSeededRng(1203);
  const starCount = 340;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPositions[i * 3] = (rng() - 0.5) * 28;
    starPositions[i * 3 + 1] = 1.6 + rng() * 32;
    starPositions[i * 3 + 2] = -21 - rng() * 4;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xe6ecff, size: 1.0, sizeAttenuation: false, fog: false }),
  );
  scene.add(stars);

  // Faceted low-poly rocky cliff cluster (Depth Band 1: Foreground — no raw BoxGeometry)
  const cliffMat = new THREE.MeshBasicMaterial({ color: PALETTE.silhouetteBlack });
  const rockDefs: ReadonlyArray<readonly [number, number, number, number, number, number, number]> = [
    [-0.55, -0.55, 1.4, 2.2, 0.9, 1.6, 0.2],
    [-1.7, -0.4, 1.1, 1.4, 1.1, 1.3, 0.7],
    [0.85, -0.72, 1.2, 1.5, 0.75, 1.2, 1.3],
  ];
  for (const [rx, ry, rz, sx, sy, sz, rot] of rockDefs) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0, 0), cliffMat);
    rock.position.set(rx, ry, rz);
    rock.scale.set(sx, sy, sz);
    rock.rotation.set(rot * 0.3, rot, rot * 0.2);
    scene.add(rock);
  }

  // Crushed silhouette Signal Keeper on the cliff edge
  const keeper = createKeeperRig(true);
  keeper.group.position.set(-0.62, 0.2, 1.4);
  keeper.group.rotation.y = 2.75;
  scene.add(keeper.group);

  // Dark ocean horizon plane
  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 26),
    new THREE.MeshBasicMaterial({ color: 0x0b0e1c }),
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, -0.35, -8);
  scene.add(ocean);

  // Rising Abyssal Monolith silhouette with jagged crown spires & violet eyes
  const monolith: MonolithRig = createMonolithRig();
  monolith.group.position.set(0.55, -3.6, -9.8);
  scene.add(monolith.group);

  const anchorVec = new THREE.Vector3();

  const update = (localTime: number, camera: THREE.PerspectiveCamera): SceneUpdateResult => {
    keeper.update(localTime, 'silhouette');
    monolith.update(localTime);

    const pushT = smoothstep(0, 2.5, localTime);
    const tiltT = smoothstep(2.5, 4.2, localTime);

    camera.fov = 48;
    camera.position.set(0.05, lerp(1.15, 1.35, pushT), lerp(5.8, 4.9, pushT));
    // Tilt cleanly into pure starfield so moon/monolith exit below frame for Scene 3B Outro
    const lookY = lerp(2.2, 18.0, tiltT);
    camera.lookAt(0.05, lookY, -12);
    camera.updateProjectionMatrix();

    monolith.eyeAnchor.getWorldPosition(anchorVec);
    return {
      calloutWorldPos: localTime >= 0.8 && localTime <= 2.4 ? anchorVec.clone() : null,
      alertTint: 0,
      colorSteps: 7.0,
    };
  };

  return { scene, update, dispose: () => {} };
}

export function createAllScenes(): readonly [ManagedScene, ManagedScene, ManagedScene] {
  return [buildScene1NorthReef(), buildScene2ListeningStation(), buildScene3AbyssalMoon()];
}
