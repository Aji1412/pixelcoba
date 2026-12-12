# LOCKED STYLE BIBLE — PS1/Retro Pixel-3D Vertical Lore Documentary

> **Source Forensic REA:** Reverse-engineered from `video1.mp4` (`SCP-049`, 720×1080, 30fps, 83.6s) and `video2.mp4` (`SCP-682`, 720×1280, 30fps, 72.0s).
> **Scope:** 100% procedural Three.js / WebGL code replication. Zero external 3D models, zero bitmap assets, zero smooth photoreal gradients.

---

## 1. Dual-Layer Resolution & Render Pipeline (NON-NEGOTIABLE)

The signature look comes from a **strict separation** between a low-res quantized 3D pixel buffer and a crisp high-res/pixel-locked UI + subtle post-bloom layer.

| Layer | Resolution (9:16 Vertical) | Scaling / Filter | Purpose |
| :--- | :--- | :--- | :--- |
| **L1 — 3D World Buffer** | `180 × 320` (4× upscale → `720 × 1280`, or 6× → `1080 × 1920`) | `NearestFilter`, `antialias: false`, `dpr = 1`, `image-rendering: pixelated` | All 3D geometry, procedural textures, Bayer 4×4 dithering, 1px silhouette outlines |
| **L2 — Emissive Bloom / Glow** | Half/Full display res additive pass | Soft Gaussian radial halo ONLY on emissive mask (`luminance > 0.85`: lanterns, sparks, sun corona, alarm strobes) | Creates "low-res pixels with high-res light" cinema feel without blurring pixel edges |
| **L3 — HUD & Typography Overlay** | Native display res (or 2× pixel grid) | Crisp 1px edges, `1px solid #000` outline/drop-shadow | Captions, leader-line callouts, top-left location tag, top-right counter box, CCTV/Sonar HUD |

### Render Pass Order (Deterministic, Frame-Driven `t = frame / fps`)
1. `CameraRigPass` — Deterministic camera transform + spring/snap easing + handheld micro-shake (seeded).
2. `PlanarReflectionPass` *(wet streets / polished floors only)* — Inverted camera render target blended at 35–55% with horizontal pixel ripple.
3. `ScenePass` — 3D geometry into `WebGLRenderTarget(180, 320, { minFilter: NearestFilter, magFilter: NearestFilter, samples: 0 })` + DepthTexture + NormalTexture.
4. `OutlinePass` — 1px dark silhouette edge (`#09090d`) on hero actors & foreground props via Depth + Normal Sobel (or inverted-hull `BackSide` mesh).
5. `BayerQuantizePass` — 4×4 Bayer ordered dithering + per-channel color quantization (`levels = 12..16` per channel, or palette-mapped for special modes).
6. `ModeShaderPass` *(scene-gated)* — Optional CCTV monochrome+grain, Sonar teal wireframe+scanlines, Binocular dual-circle vignette, or Red Alert crimson posterization.
7. `TransitionPass` — Pixel-scatter dissolve (`hash(floor(uv * grid)) < progress`) between scenes (0.35s–0.5s).
8. `SelectiveBloomPass` — Soft additive glow strictly from emissive threshold buffer.
9. `Overlay2DPass` — Crisp Canvas2D / DOM HUD: typewriter captions, 1px leader-line callouts, corner metadata, glass cracks, tally counters.

---

## 2. Shader Specification (Exact GLSL Contracts)

### 2.1 Bayer 4×4 Ordered Dithering + Color Quantization (Core Post Shader)
Measured directly in `v1_tile_lighting`, `v1_hearth_shadow`, and `v2_sun_dither`: smooth light falloff and shadow penumbras MUST break into crisp 4×4 Bayer stipple dots—never smooth linear gradients.

```glsl
// Bayer 4x4 threshold matrix normalized to [-0.5, 0.5]
float bayer4x4(vec2 p) {
  int x = int(mod(p.x, 4.0));
  int y = int(mod(p.y, 4.0));
  int idx = y * 4 + x;
  float m[16];
  m[0]=0.0;  m[1]=8.0;  m[2]=2.0;  m[3]=10.0;
  m[4]=12.0; m[5]=4.0;  m[6]=14.0; m[7]=6.0;
  m[8]=3.0;  m[9]=11.0; m[10]=1.0; m[11]=9.0;
  m[12]=15.0;m[13]=7.0; m[14]=13.0;m[15]=5.0;
  return (m[idx] / 16.0) - 0.5;
}

vec3 applyBayerQuantize(vec3 col, vec2 pixelCoord, float colorSteps, float ditherStrength) {
  float d = bayer4x4(floor(pixelCoord)) * (ditherStrength / colorSteps);
  vec3 c = clamp(col + d, 0.0, 1.0);
  return floor(c * colorSteps + 0.5) / colorSteps;
}
// Recommended locked defaults:
// colorSteps = 14.0 (cinematic 3D scenes) | 6.0 (stylized sun/acid/red-alert)
// ditherStrength = 0.85
```

### 2.2 Depth + Normal 1px Silhouette Outline Shader
Measured in `v1_tile_lighting` (lavender pot & hood) and `v2_acid_creature` (SCP-682 body):
- Sample 4-neighbor depth (`±1px` in `180×320` texel space) and view-space normals.
- Edge triggers when `depthDiff > 0.0025` (silhouette) OR `normalDiff > 0.45` (hard geometric crease).
- Outline color: `#09090d` (dark ink, never pure grey) at `alpha = 0.92` on foreground/midground (`depth < 0.85`), fading out in distant background haze so sky/city skylines stay clean.

### 2.3 Stepped Specular & PS1 Vertex/Affine Feel (Material Override)
- Use `MeshLambertMaterial` or custom `ShaderMaterial` / `onBeforeCompile` with **3-to-4 discrete diffuse bands** plus a hard-edged **rim/specular band** (not smooth PBR GGX!).
- Optional subtle PS1 vertex jitter in vertex shader (toggleable, `snapGrid = 180.0`):
  ```glsl
  vec4 clipPos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  clipPos.xy = floor(clipPos.xy / clipPos.w * uSnapGrid + 0.5) / uSnapGrid * clipPos.w;
  ```
- Shadow bias crispness: `PCFShadowMap` disabled in favor of `BasicShadowMap` (hard pixelated shadow edges, `mapSize = 512×512`) so shadow borders dither naturally through the Bayer pass.

### 2.4 Special Mode Shaders (Scene-Specific Signatures)
1. **Pestilence / Vision Mode (`v1 00:01, 00:11`)**: Dual-circle binocular vignette mask (`#050508`), cool desaturated world (`sat = 0.25`) + animated violet-magenta (`#8c4fff` / `#c44dff`) world-space Voronoi flecks crawling across infected subjects.
2. **CCTV Surveillance (`v1 00:54`)**: High-contrast monochrome green-grey (`#0a0d0a` → `#c8d4c8`), 1px horizontal scanlines (`sin(y * PI)`), seeded static grain, fixed top-down corner wide-angle (`fov: 65°`), blinking timestamp `CAM 02 HCZ-049`.
3. **Sonar / Tactical Wireframe (`v2 00:25`)**: Deep black `#050a0c`, monochrome teal `#28c4c8` / `#7ef5f0`, concentric radar rings, expanding pulse wave from origin, 1px silhouette/wireframe subjects, bottom oscilloscope waveform.
4. **Animated Liquid / Acid Vat (`v2 00:04, 00:17`)**: 3-step quantized Voronoi cellular noise (`#6e6814`, `#9c9420`, `#d8cf48`) + 1px `#f7f2a8` splash rings + underwater diagonal volumetric shafts (additive `0.12` alpha) + floor caustic projection.
5. **Pixel-Scatter Dissolve Transition (`v1 00:14, 01:13`, `v2 00:22, 00:52`)**: Deterministic per-pixel hash threshold wiping Scene A → Scene B in chunky `180×320` blocks over `0.4s` (12 frames @ 30fps).

---

## 3. Lighting & Atmospheric Architecture (6 Locked Mood Archetypes)

Every scene MUST lock into **one** of these high-contrast lighting archetypes (no flat evenly-lit gray rooms!):

| Archetype | Key Light | Fill / Ambient | Rim / Practical | Fog / Atmosphere | Measured Luminance `[p10, p50, p90]` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A. Warm Fire / Lantern Night** (`v1 00:06, 00:18`) | Flickering `PointLight` `#ff8c24` (intensity 3.5, decay 2) | Deep indigo `#121428` (0.25) | Lantern core `#fff5c8` + soft golden bloom | `FogExp2(#1a1210, 0.06)` | `[18, 32, 67]` (crushed shadows, hot practicals) |
| **B. Clinical Containment** (`v1 00:47`, `v2 00:32`) | Overhead `SpotLight` `#dce8f5` (hard penumbra, volumetric cone) | Cold slate `#28303d` (0.35) | Specular tabletop bounce `#ffffff` + warning yellow `#e8b824` | `FogExp2(#181d26, 0.03)` | `[18, 97, 204]` (high-key clinical wall vs dark actor) |
| **C. Acid / Hazard Vat** (`v2 00:04, 00:17`) | Upward acid bounce `#b8ad28` (intensity 2.2) | Dark steel `#1c1e24` (0.30) | Rotating red alarm `SpotLight` `#ff1e28` sweeping walls | `FogExp2(#38340c, 0.045)` | `[26, 59, 164]` (toxic yellow-olive vs crimson strobe) |
| **D. Silhouette Moon / Space** (`v1 00:26`, `v2 00:48`) | Giant emissive disk (Moon `#f0f4ff` or Bayer Sun `#f29325`) | Void `#060710` (0.12) | Pure backlit 0-fill actor silhouette `#050508` | Starfield 1px dots + smooth corona glow | `[8, 14, 90]` (extreme silhouette contrast) |
| **E. Wet Rainy Night** (`v1 00:36`) | Moonlight `#7a6ec4` + vehicle headlights `#fff0b8` | Indigo-violet `#262040` (0.40) | Planar mirrored wet road reflection + brick bounce | `FogExp2(#1b1830, 0.04)` | `[93, 143, 182]` (violet sheen + bright wet reflection) |
| **F. Red Alert / O5 Terminal** (`v1 00:57`, `v2 00:55`) | Flashing crimson `#d91c24` OR giant blue screen `#1c64f2` | Near-black `#08060a` (0.15) | Floor specular reflection + status LEDs (green/red) | `FogExp2(#140508, 0.05)` | `[5, 16, 57]` (crushed noir + saturated screen key) |

### Lighting Rules (Anti-Slop Checklist)
- **Never** use default `AmbientLight(0xffffff, 1.0)` — ambient intensity must stay `≤ 0.38` and tinted (cool blue-slate or deep indigo).
- **Always** anchor light to a **visible practical source** in frame (lantern, ceiling fluorescent tube, bonfire, acid vat, moon, computer monitor, alarm beacon).
- **Always** add **volumetric light cones** (translucent `ConeGeometry` / `PlaneGeometry` with custom vertical fade + `AdditiveBlending`, `depthWrite: false`, opacity `0.08–0.16`) under overhead lamps, headlights, and rotating alarms.
- **Shadow Ratio:** At least 35% of the frame must sit in deep shadow (`lum < 35`) so highlights pop.

---

## 4. Procedural Texture & Material Contract (Zero External Images)

All textures are generated in-code via offscreen `HTMLCanvasElement` (`32×32` or `64×64` px) wrapped in `THREE.CanvasTexture` with:
```ts
tex.magFilter = THREE.NearestFilter;
tex.minFilter = THREE.NearestFilter;
tex.generateMipmaps = false;
tex.wrapS = THREE.RepeatWrapping;
tex.wrapT = THREE.RepeatWrapping;
tex.colorSpace = THREE.SRGBColorSpace;
```

### Mandatory Procedural Texture Library
1. **Ceramic Containment Tile (`32×32`)**: 2×2 or 4×4 grid, 1px dark grout (`#2c333d`), per-tile brightness jitter (`±8%`), subtle 1px grime speckles near bottom edge.
2. **Concrete Cinder Block / Brick (`64×32`)**: Running-bond offset bricks, 1px mortar (`#18161c`), 3-step weathered block tones (`#4a444a`, `#5d575d`, `#6d666c`), 4% random 1px dark/light pixel noise.
3. **Hazard Stripe (`32×32`)**: Crisp 45° diagonal alternating `#141418` and `#e8b824` bands, 0px anti-aliasing.
4. **Cobblestone / Plaster (`64×64`)**: Voronoi/irregular rounded stone cells with 1px dark mortar crevices + damp roughness variation (for wet streets).
5. **Organic Fur / Flesh / Bone (`32×32`)**: Directional 1px pixel strokes + high-frequency noise speckles so creatures read as tactile PS1/pixel-art rather than smooth plastic primitives.
6. **Metal Grating (`16×16`)**: Checker/grid alpha-cutout or dark recessed holes (`#181c24`) with `#525a68` specular rim lines.

---

## 5. Procedural Geometry & Character Construction Rules

No raw unstyled `BoxGeometry` or smooth `SphereGeometry` placeholders! Every object uses **PS1 Low-Poly Segmented Construction**:

1. **Humanoids & Actors**:
   - Constructed from **articulated segmented primitives** with visible joint breaks (tapered cylinders/cones for robes/torsos, faceted `6–8` radial-segment limbs, flat end-caps on sleeves, distinct head/mask/accessory silhouettes).
   - **Silhouette First**: Every hero character MUST have a 1-second unmistakable silhouette (e.g., plague beak + flared cloak + lantern; long low-slung skull + exposed ribcage + trailing tail).
   - **Flat Shading (`flatShading: true`)** on angular props, rocks, crystals, vehicles, and faceted armor; low-segment (`6–10`) cylinders for organic limbs.
2. **Environments (3 Depth Bands)**:
   - **Foreground framing** (railing, hazard stripes, binocular frame, observation desk, dark silhouettes) to establish immediate scale and depth.
   - **Midground stage** (hero actor + primary prop + practical light source).
   - **Background architecture** (tiled/brick walls, observation glass with 1px cyan diagonal glare lines, distant parallax city skyline silhouettes with lit pixel windows).
3. **Animation Cadence**:
   - Step character animations at **12–15 fps stepped keyframes** (or snappy spring curves) inside a 30/60fps camera render to preserve authentic retro-3D puppetry weight.

---

## 6. UI Overlay, Typography & Callout Spec (Layer 3)

| Element | Visual Spec | Placement |
| :--- | :--- | :--- |
| **Top-Left Metadata** | Monospace pixel font (`10–12px`), uppercase, `#d8dce4`, optional red status bar `|` (`#e82832`) + bullet `·` (`1720 · MARSEILLE`, `TEST · SCP-409`) | Top-left safe zone (`x: 8%`, `y: 12%`) |
| **Top-Right Counter** | Small tan/black bordered card (`CURED` tally marks or `SURVIVED: 2`) | Top-right safe zone (`x: 78%`, `y: 12%`) |
| **Narrative Captions** | Crisp bitmap/pixel sans (`18–22px`), centered upper-third (`y: 26%`), **typewriter reveal** per character, pure white `#ffffff` with `2px` black outline; **1–2 key dramatic words highlighted** in crimson `#e83038`, violet `#b05cff`, or amber `#f5b82e` | Upper-center, max 2 lines |
| **Leader-Line Callout** | `4×4px` white square anchor dot on 3D object's projected screen coords → sharp 1px white angled/vertical leader line (with 1px black outer stroke) → `#0a0a0e` black box with `1px solid #ffffff` border + uppercase 2-line mono text | Dynamically anchored to 3D world point via `vector.project(camera)` |
| **Title Card / Outro** | Hero title (`YOUR LIFE AS` small + `SUBJECT` giant blocky pixel font) at `00:04–00:06`; Outro question (`Which life would you live next?`) over minimalist starfield/silhouette icon at final 5s | Dead-center |

---

## 7. Camera & Pacing Contract (Preserved & Aligned)

- **Aspect / FPS**: `9:16` vertical (`720×1280` or `1080×1920`), deterministic `30fps` or `60fps` (`frame / fps`).
- **Beat Duration**: Rapid visual cadence — **3.5s to 7.0s per scene**, hard cut or `0.4s` pixel-scatter dissolve.
- **Camera Grammar**:
  - Slow locked push-in / dolly (`0.3–0.8 units/sec`) for dread/observation.
  - Side-scrolling parallax tracking shot (`v1 00:29–00:35` centuries montage) with era-morphing background skylines.
  - Snappy spring-eased whip/zoom (`overshoot ~4%`) on impact beats (glass crack, explosion, creature lunge).
  - Subtle deterministic handheld micro-sway (`sin(t * 1.7) * 0.015`) during POV/action shots.

---

## 8. Critique Agent Scoring Rubric (Mandatory >= 9/10 Gate)

After generating any procedural scene/video, spawn a **Critique Agent** to inspect rendered frames/code and score `1–10` on each of the 7 layers. Any layer `< 9` MUST trigger an automatic patch loop until ALL layers score `>= 9/10`.

| # | Layer | 9–10/10 Pass Criteria | Instant Failure (< 7/10) |
| :--- | :--- | :--- | :--- |
| 1 | **Pixel Pipeline & Resolution** | True `180×320` (or integer-locked) nearest-neighbor 3D buffer + zero blur/AA + crisp separate UI layer | Smooth high-res 3D, blurry upscaling, or pixelated unreadable text |
| 2 | **Bayer Dithering & Quantization** | Visible 4×4 Bayer stipple on light/shadow gradients & quantized color bands | Smooth PBR gradients or zero dithering |
| 3 | **Lighting & Atmosphere** | Matches 1 of 6 Mood Archetypes, `≥35%` shadow ratio, visible practical light, volumetric cones, selective bloom | Flat bright ambient light or unmotivated lighting |
| 4 | **Procedural Textures** | All surfaces have crisp `NearestFilter` procedural canvas textures (tiles, bricks, stripes, grime, noise) | Untextured flat-colored primitives |
| 5 | **Geometry & Silhouettes** | Segmented PS1 low-poly actors/props with 1px dark silhouette outlines & 3 depth bands | Raw placeholder boxes/spheres or missing outlines |
| 6 | **Camera & Pacing** | Frame-deterministic motion, snappy spring/dolly/parallax variety, 0.4s pixel-scatter dissolves | Linear robotic camera or static single-angle video |
| 7 | **HUD, Callouts & Narrative** | Typewriter captions with accent highlight words + 3D-anchored 1px leader-line callouts + top metadata | Missing callouts, generic fonts, or unanchored overlays |
