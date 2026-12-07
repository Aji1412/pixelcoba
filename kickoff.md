Build a standalone cinematic 2.5D pixel-art rendering engine using TypeScript and Three.js.

Primary objective: reproduce a visual style combining genuine 3D environments, 2D artwork, pixel-art presentation and modern cinematic lighting.

Requirements:
1. Modular Three.js scene and rendering architecture.
2. Perspective cameras, 3D geometry, materials, lighting, fog and shadows.
3. 2D artwork positioned in 3D space, with an interface that can eventually accommodate skeletal 2D meshes.
4. Configurable internal rendering resolution and nearest-neighbor upscaling.
5. Modular post-processing pipeline with custom shader support.
6. Depth, normal and emissive information for future post-processing.
7. Configurable bloom, color grading, pixel-grid treatment, vignette and film grain.
8. Deterministic rendering at a specified frame or timestamp.

Initial demonstration: one cinematic rainy urban alley with a perspective camera, buildings, environmental lights, reflective surfaces, fog and a placeholder 2D character. Support static camera and slow camera push-in.

Engineering requirements: TypeScript, modular independently testable components, minimal dependencies, configurable rendering parameters, real-time preview, deterministic screenshot capture, reusable visual styles, documented render passes.

Do not implement AI asset generation, story generation, audio, video editing or a full animation editor yet. Prioritize visual quality and architectural extensibility over feature count. After implementation, capture screenshots, inspect the results and iterate on visual shortcomings before adding features.