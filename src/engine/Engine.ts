import * as THREE from 'three';
import { DEFAULT_STORY, type StoryConfig } from '../config/storyConfig';
import { STYLE_CONFIG } from '../config/styleConfig';
import { createAllScenes, type ManagedScene } from '../scene/scenes';
import { HudOverlay } from './hudOverlay';
import { createBloomCompositeMaterial, createPixelPostMaterial } from './postShaders';
import { getFrameState } from './timeline';

function makePixelTarget(withDepth = false): THREE.WebGLRenderTarget {
  const target = new THREE.WebGLRenderTarget(
    STYLE_CONFIG.internal.width,
    STYLE_CONFIG.internal.height,
    {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      generateMipmaps: false,
      samples: 0,
    },
  );
  if (withDepth) {
    const depth = new THREE.DepthTexture(
      STYLE_CONFIG.internal.width,
      STYLE_CONFIG.internal.height,
    );
    depth.format = THREE.DepthFormat;
    depth.type = THREE.UnsignedIntType;
    depth.minFilter = THREE.NearestFilter;
    depth.magFilter = THREE.NearestFilter;
    target.depthTexture = depth;
  }
  return target;
}

export class Engine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly scenes: readonly [ManagedScene, ManagedScene, ManagedScene];
  private readonly hud: HudOverlay;
  private readonly story: StoryConfig;

  private readonly sceneTargetA: THREE.WebGLRenderTarget;
  private readonly normalTargetA: THREE.WebGLRenderTarget;
  private readonly sceneTargetB: THREE.WebGLRenderTarget;
  private readonly pixelPostTarget: THREE.WebGLRenderTarget;

  private readonly normalMaterial: THREE.MeshNormalMaterial;
  private readonly postScene: THREE.Scene;
  private readonly postCamera: THREE.OrthographicCamera;
  private readonly pixelPostMat: THREE.ShaderMaterial;
  private readonly bloomScene: THREE.Scene;
  private readonly bloomMat: THREE.ShaderMaterial;

  private readonly projVec = new THREE.Vector3();

  constructor(container: HTMLElement, story: StoryConfig = DEFAULT_STORY) {
    this.story = story;
    const wrap = document.createElement('div');
    wrap.className = 'stage-wrap';
    container.appendChild(wrap);

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(STYLE_CONFIG.display.width, STYLE_CONFIG.display.height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    // BasicShadowMap gives crisp pixelated shadow boundaries that dither naturally via Bayer 4x4
    this.renderer.shadowMap.type = THREE.BasicShadowMap;
    this.renderer.domElement.className = 'pixel-canvas';
    wrap.appendChild(this.renderer.domElement);

    this.hud = new HudOverlay();
    wrap.appendChild(this.hud.canvas);

    this.camera = new THREE.PerspectiveCamera(
      45,
      STYLE_CONFIG.internal.width / STYLE_CONFIG.internal.height,
      0.2,
      60,
    );

    this.scenes = createAllScenes();

    this.sceneTargetA = makePixelTarget(true);
    this.normalTargetA = makePixelTarget(false);
    this.sceneTargetB = makePixelTarget(false);
    this.pixelPostTarget = makePixelTarget(false);
    this.normalMaterial = new THREE.MeshNormalMaterial();

    const quadGeo = new THREE.PlaneGeometry(2, 2);
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.pixelPostMat = createPixelPostMaterial();
    this.postScene = new THREE.Scene();
    this.postScene.add(new THREE.Mesh(quadGeo, this.pixelPostMat));

    this.bloomMat = createBloomCompositeMaterial();
    this.bloomScene = new THREE.Scene();
    this.bloomScene.add(new THREE.Mesh(quadGeo, this.bloomMat));
  }

  renderFrame(rawFrame: number): void {
    const frameState = getFrameState(rawFrame);
    const activeScene = this.scenes[frameState.sceneIndex];
    const updateRes = activeScene.update(frameState.localTime, this.camera);

    // Project 3D callout anchor into 720x1280 display space
    let calloutScreenPos: { readonly x: number; readonly y: number } | null = null;
    if (updateRes.calloutWorldPos) {
      this.projVec.copy(updateRes.calloutWorldPos).project(this.camera);
      calloutScreenPos = {
        x: (this.projVec.x * 0.5 + 0.5) * STYLE_CONFIG.display.width,
        y: (-this.projVec.y * 0.5 + 0.5) * STYLE_CONFIG.display.height,
      };
    }

    // Pass 1: Render Scene A color + depth into 180x320 target
    this.renderer.setRenderTarget(this.sceneTargetA);
    this.renderer.render(activeScene.scene, this.camera);

    // Pass 2: Render Scene A view-space normals for 1px crease outlines
    activeScene.scene.overrideMaterial = this.normalMaterial;
    this.renderer.setRenderTarget(this.normalTargetA);
    this.renderer.render(activeScene.scene, this.camera);
    activeScene.scene.overrideMaterial = null;

    // Optional Pass 3: Render Scene B when inside a 0.4s pixel-scatter dissolve
    if (frameState.nextSceneIndex !== null && frameState.dissolveProgress > 0) {
      const nextScene = this.scenes[frameState.nextSceneIndex];
      nextScene.update(frameState.nextLocalTime, this.camera);
      this.renderer.setRenderTarget(this.sceneTargetB);
      this.renderer.render(nextScene.scene, this.camera);
    }

    // Pass 4: 1px Depth+Normal Silhouette Outline + Bayer 4x4 Quantize + Pixel-Scatter Dissolve
    this.pixelPostMat.uniforms['tSceneA']!.value = this.sceneTargetA.texture;
    this.pixelPostMat.uniforms['tDepthA']!.value = this.sceneTargetA.depthTexture;
    this.pixelPostMat.uniforms['tNormalA']!.value = this.normalTargetA.texture;
    this.pixelPostMat.uniforms['tSceneB']!.value = this.sceneTargetB.texture;
    this.pixelPostMat.uniforms['uDissolve']!.value = frameState.dissolveProgress;
    this.pixelPostMat.uniforms['uAlertTint']!.value = updateRes.alertTint;
    this.pixelPostMat.uniforms['uColorSteps']!.value = updateRes.colorSteps;

    this.renderer.setRenderTarget(this.pixelPostTarget);
    this.renderer.render(this.postScene, this.postCamera);

    // Pass 5: Nearest-Neighbor 4x Upscale + Selective Smooth High-Res Emissive Bloom
    this.bloomMat.uniforms['tPixel']!.value = this.pixelPostTarget.texture;
    this.bloomMat.uniforms['tGlowSrc']!.value = this.sceneTargetA.texture;
    this.bloomMat.uniforms['uDissolve']!.value = frameState.dissolveProgress;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.bloomScene, this.postCamera);

    // Pass 6: Layer-3 Crisp Canvas2D HUD & Typography Overlay
    this.hud.render({ frameState, calloutScreenPos, story: this.story });
  }

  dispose(): void {
    this.sceneTargetA.dispose();
    this.normalTargetA.dispose();
    this.sceneTargetB.dispose();
    this.pixelPostTarget.dispose();
    this.normalMaterial.dispose();
    this.pixelPostMat.dispose();
    this.bloomMat.dispose();
    for (const s of this.scenes) s.dispose();
    this.renderer.dispose();
  }
}
