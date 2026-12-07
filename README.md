# ZE — Cinematic Pixel Engine

A standalone cinematic 2.5D pixel-art rendering engine built with TypeScript and
Three.js. It targets the look of genuine 3D environments, 2D artwork, a low-res
pixel presentation and modern cinematic lighting in one pipeline.

> **Status: alley blockout.** The toolchain, deterministic frame clock, internal-
> resolution presentation and render-pass pipeline are in place, and the kickoff
> alley exists as a first blockout: three depth bands, an eye-level camera and a
> frame-driven push-in. 2D artwork, the full light rig and post-processing are
> still to come; this is not the finished demo.

## Quick start

```bash
npm install
npm run dev
```

Open http://localhost:5173. Append `?frame=96` to inspect one deterministic
frame, `?camera=static` to hold the camera, or `?debug=0` to hide the HUD.

Deterministic screenshots:

```bash
npx playwright install chromium   # once
npm run capture -- --frames 0,48,96
```

PNGs and a manifest land in `shots/`.

## Commands

| Command              | Description                        |
| -------------------- | ---------------------------------- |
| `npm run dev`        | Vite dev server                    |
| `npm run build`      | Typecheck + production build       |
| `npm run preview`    | Serve `dist/`                      |
| `npm run typecheck`  | TypeScript, no emit                |
| `npm test`           | Vitest unit tests                  |
| `npm run lint`       | ESLint                             |
| `npm run format`     | Prettier                           |
| `npm run capture`    | Headless deterministic screenshots |
| `npm run record`     | Deterministic GIFs for devlogs     |
| `npm run logs:check` | Validate devlog entries            |
| `npm run clean`      | Remove build/cache output          |

## Visual direction

The target is a rain-soaked 2.5D alley staged like a side-on film set: crushed
blacks, hot practicals, a sodium/teal split, wet reflective ground, layered haze
and letterboxed widescreen — low-resolution pixels with high-resolution light.
[`docs/art-direction.md`](./docs/art-direction.md) turns that into composition,
palette, pass order and success criteria.

Third-party study images live in [`ref/`](./ref/README.md). They are analysis
input only: not runtime assets, not devlog b-roll, and not a licence to copy
characters or layouts.

## Architecture at a glance

- **`PixelSurface`** — fixed internal drawing buffer (480×270 default) and
  nearest-neighbour, integer-scale CSS presentation.
- **`Timeline`** — deterministic frame clock: `time = frame / fps`.
- **`Engine`** — owns the loop, composes surface + renderer + pipeline, and
  exposes explicit frame rendering for capture.
- **`RenderPipeline`** — ordered, documented `RenderPass` instances. A camera-rig
  pass updates the eye from the frame index before the scene pass; post-FX will
  extend this chain.
- **`EngineConfig`** — resolution, fps, tone mapping, shadows and every visual
  parameter, so looks are reproducible and reusable.
- **`scene/alley/`** — modular alley kit: facade, city, foreground, props,
  materials and a deterministic camera rig. Detail is seeded so a frame always
  reproduces.

See [`docs/architecture.md`](./docs/architecture.md) and
[`docs/render-passes.md`](./docs/render-passes.md).

## Devlog

`logs/` contains structured development entries that feed a separate devlog-video
script generator. Each entry records the reason for the work, chronological beats,
honest failures and wins, and evidence lines pointing at stills, GIFs, code and
commits. The format contract is [`docs/devlog.md`](./docs/devlog.md); start from
[`logs/TEMPLATE.md`](./logs/TEMPLATE.md).

Record evidence while working:

```bash
npm run capture -- --frames 0,96 --out logs/assets/<entry-id>
npm run record -- --start 0 --end 144 --step 1 --out logs/assets/<entry-id>/push-in.gif
```

Curated assets in `logs/assets/` are committed; `shots/` is throwaway scratch.

## Contributing / agent workflow

Read [`CLAUDE.md`](./CLAUDE.md) for invariants and conventions, and write a devlog
entry in `logs/` for each meaningful change. Visual work is not done until it has
been captured and inspected.

## Out of scope (for now)

AI asset generation, story generation, audio, video editing and a full animation
editor. The priority is visual quality and architectural extensibility.
