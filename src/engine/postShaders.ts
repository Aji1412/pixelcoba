import * as THREE from 'three';
import { STYLE_CONFIG } from '../config/styleConfig';

const FULLSCREEN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/**
 * Core Style Bible post-processing shader:
 * 1. Linear -> sRGB encoding so midtones & shadows match authored palette (no 2.2 gamma crush)
 * 2. Depth + Normal 1px dark silhouette outlines (#09090d, darken-only so outlines never halo)
 * 3. Bayer 4x4 ordered dithering + discrete color quantization in sRGB space
 * 4. Optional Red-Alert crimson grading + subtle dark vignette
 * 5. Chunky 180x320 deterministic pixel-scatter dissolve transition
 */
export function createPixelPostMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      tSceneA: { value: null },
      tDepthA: { value: null },
      tNormalA: { value: null },
      tSceneB: { value: null },
      uResolution: {
        value: new THREE.Vector2(STYLE_CONFIG.internal.width, STYLE_CONFIG.internal.height),
      },
      uNear: { value: 0.2 },
      uFar: { value: 60.0 },
      uColorSteps: { value: STYLE_CONFIG.bayerColorSteps },
      uDitherStrength: { value: STYLE_CONFIG.bayerDitherStrength },
      uDepthThreshold: { value: STYLE_CONFIG.outlineDepthThreshold },
      uNormalThreshold: { value: STYLE_CONFIG.outlineNormalThreshold },
      uDissolve: { value: 0.0 },
      uAlertTint: { value: 0.0 },
      uVignette: { value: 0.24 },
    },
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: /* glsl */ `
      uniform sampler2D tSceneA;
      uniform sampler2D tDepthA;
      uniform sampler2D tNormalA;
      uniform sampler2D tSceneB;
      uniform vec2 uResolution;
      uniform float uNear;
      uniform float uFar;
      uniform float uColorSteps;
      uniform float uDitherStrength;
      uniform float uDepthThreshold;
      uniform float uNormalThreshold;
      uniform float uDissolve;
      uniform float uAlertTint;
      uniform float uVignette;

      varying vec2 vUv;

      vec3 linearToSrgb(vec3 c) {
        return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
      }

      float linearDepth(float d) {
        float z = d * 2.0 - 1.0;
        return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
      }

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

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      vec3 quantizeBayer(vec3 col, vec2 px) {
        float d = bayer4x4(px) * (uDitherStrength / uColorSteps);
        vec3 c = clamp(col + d, 0.0, 1.0);
        return floor(c * uColorSteps + 0.5) / uColorSteps;
      }

      void main() {
        vec2 px = floor(vUv * uResolution);
        vec2 uv = (px + 0.5) / uResolution;
        vec2 texel = 1.0 / uResolution;

        vec3 colA = linearToSrgb(texture2D(tSceneA, uv).rgb);

        // 1px Depth + Normal silhouette outline on Scene A (darken-only to prevent light halos)
        float dC = linearDepth(texture2D(tDepthA, uv).r) / uFar;
        float dL = linearDepth(texture2D(tDepthA, uv - vec2(texel.x, 0.0)).r) / uFar;
        float dR = linearDepth(texture2D(tDepthA, uv + vec2(texel.x, 0.0)).r) / uFar;
        float dU = linearDepth(texture2D(tDepthA, uv + vec2(0.0, texel.y)).r) / uFar;
        float dD = linearDepth(texture2D(tDepthA, uv - vec2(0.0, texel.y)).r) / uFar;

        float depthEdge = max(max(abs(dC - dL), abs(dC - dR)), max(abs(dC - dU), abs(dC - dD)));

        vec3 nC = texture2D(tNormalA, uv).rgb;
        vec3 nR = texture2D(tNormalA, uv + vec2(texel.x, 0.0)).rgb;
        vec3 nU = texture2D(tNormalA, uv + vec2(0.0, texel.y)).rgb;
        float normalEdge = max(length(nC - nR), length(nC - nU));

        float isNear = 1.0 - smoothstep(0.28, 0.55, dC);
        float edge = max(
          step(uDepthThreshold, depthEdge),
          step(uNormalThreshold, normalEdge) * 0.85
        ) * isNear;

        vec3 ink = vec3(0.035, 0.035, 0.052);
        colA = min(colA, mix(colA, ink, edge * 0.92));

        // Optional red-alert tinting
        if (uAlertTint > 0.001) {
          float lum = dot(colA, vec3(0.299, 0.587, 0.114));
          vec3 crimson = vec3(lum * 1.45, lum * 0.22, lum * 0.24);
          colA = mix(colA, crimson, uAlertTint * 0.52);
        }

        // Subtle vignette before dithering so shadow edges dither naturally
        vec2 centered = (uv - 0.5) * vec2(1.0, 1.35);
        float vig = 1.0 - dot(centered, centered) * uVignette;
        colA *= clamp(vig, 0.48, 1.0);

        vec3 finalCol = quantizeBayer(colA, px);

        // Chunky 180x320 pixel-scatter dissolve transition
        if (uDissolve > 0.001) {
          float rnd = hash21(px + vec2(17.0, 31.0));
          if (rnd < uDissolve) {
            vec3 colB = linearToSrgb(texture2D(tSceneB, uv).rgb);
            colB *= clamp(vig, 0.48, 1.0);
            finalCol = quantizeBayer(colB, px);
          }
        }

        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
  });
}

/**
 * Layer-2 Selective Emissive Bloom Composite:
 * Reads the crisp 180x320 sRGB quantized buffer with NearestFilter for the base image,
 * then adds a smooth multi-ring radial halo strictly around hot emissive pixels (> threshold).
 * Attenuates cleanly during pixel-scatter dissolves so Scene A bloom never leaks onto Scene B.
 */
export function createBloomCompositeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      tPixel: { value: null },
      tGlowSrc: { value: null },
      uPixelRes: {
        value: new THREE.Vector2(STYLE_CONFIG.internal.width, STYLE_CONFIG.internal.height),
      },
      uThreshold: { value: STYLE_CONFIG.bloomThreshold },
      uStrength: { value: STYLE_CONFIG.bloomStrength },
      uDissolve: { value: 0.0 },
    },
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: /* glsl */ `
      uniform sampler2D tPixel;
      uniform sampler2D tGlowSrc;
      uniform vec2 uPixelRes;
      uniform float uThreshold;
      uniform float uStrength;
      uniform float uDissolve;

      varying vec2 vUv;

      vec3 extractGlow(vec2 uv) {
        vec3 c = pow(clamp(texture2D(tGlowSrc, uv).rgb, 0.0, 1.0), vec3(1.0 / 2.2));
        float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
        float mask = smoothstep(uThreshold, uThreshold + 0.16, lum);
        return c * mask;
      }

      void main() {
        vec2 snappedUv = (floor(vUv * uPixelRes) + 0.5) / uPixelRes;
        vec3 base = texture2D(tPixel, snappedUv).rgb;

        float dissolveFade = 1.0 - smoothstep(0.0, 0.45, uDissolve);
        vec3 glow = vec3(0.0);
        if (dissolveFade > 0.01) {
          float total = 0.0;
          vec2 aspect = vec2(1.0, 9.0 / 16.0);
          for (int r = 1; r <= 3; r++) {
            float radius = float(r) * 0.019;
            float w = 1.0 / float(r);
            for (int a = 0; a < 8; a++) {
              float angle = float(a) * 0.78539816 + float(r) * 0.35;
              vec2 off = vec2(cos(angle), sin(angle)) * radius * aspect;
              glow += extractGlow(clamp(vUv + off, 0.0, 1.0)) * w;
              total += w;
            }
          }
          glow /= max(total, 1.0);
        }

        vec3 outCol = clamp(base + glow * uStrength * dissolveFade, 0.0, 1.0);
        gl_FragColor = vec4(outCol, 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
  });
}

/** Sharp-edged volumetric light cone shader (additive, zero depth write). */
export function createVolumetricConeMaterial(
  colorHex: number,
  opacity = 0.14,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float edgeFade = pow(abs(dot(vNormalView, vViewDir)), 1.25);
        float verticalFade = smoothstep(0.0, 0.88, vUv.y);
        float alpha = uOpacity * edgeFade * verticalFade;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/** Giant Bayer-4x4 quantized moon disk shader for Scene 3 silhouette contrast. */
export function createBayerMoonMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uCoreColor: { value: new THREE.Color(0xf6f8ff) },
      uMidColor: { value: new THREE.Color(0xf2ca72) },
      uCraterColor: { value: new THREE.Color(0xb88446) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCoreColor;
      uniform vec3 uMidColor;
      uniform vec3 uCraterColor;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float dist = length(p);
        if (dist > 1.0) discard;

        float c1 = smoothstep(0.28, 0.24, length(p - vec2(-0.28, 0.22)));
        float c2 = smoothstep(0.22, 0.18, length(p - vec2(0.32, -0.15)));
        float c3 = smoothstep(0.16, 0.12, length(p - vec2(-0.10, -0.35)));
        float crater = clamp(c1 + c2 + c3, 0.0, 1.0);

        float limb = smoothstep(0.32, 1.0, dist);
        vec3 col = mix(uCoreColor, uMidColor, limb * 0.88);
        col = mix(col, uCraterColor, crater * 0.55);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    fog: false,
  });
}

/** Soft radial atmospheric corona glow behind the giant moon (additive falloff). */
export function createRadialCoronaMaterial(colorHex = 0x7c5428): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float dist = length(vUv * 2.0 - 1.0);
        if (dist > 1.0) discard;
        float halo = pow(clamp(1.0 - dist, 0.0, 1.0), 2.4) * 0.72;
        gl_FragColor = vec4(uColor * halo, halo);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
}
