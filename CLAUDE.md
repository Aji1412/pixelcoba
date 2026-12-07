# CLAUDE.md

Project instructions for AI coding agents working in this repository.
`AGENTS.md` points here; keep this file the single source of truth.

## What this is

A standalone cinematic 2.5D pixel-art rendering engine: TypeScript + Three.js.
It combines genuine 3D environments, 2D artwork, low-resolution pixel
presentation and modern cinematic lighting. `kickoff.md` holds the full brief.

**Current status: alley blockout.** Toolchain, engine skeleton and documentation
exist, and the kickoff alley is blocked out with three depth bands, an eye-level
camera and a deterministic push-in. The 2D character is still a primitive
placeholder; the full light rig, post-processing and rain motion are not
implemented. Do not describe the blockout as the finished demo.

Read first: `kickoff.md` (what to build), `docs/art-direction.md` (what it
should look like), `docs/architecture.md` (how it is laid out),
`docs/render-passes.md` (pass contract and roadmap). Third-party study images
live in `ref/`; read [`ref/README.md`](./ref/README.md) before using them.

## Commands

| Command              | Purpose                                    |
| -------------------- | ------------------------------------------ |
| `npm run dev`        | Vite dev server at http://localhost:5173   |
| `npm run build`      | Typecheck + production build               |
| `npm run preview`    | Serve the production build                 |
| `npm run typecheck`  | `tsc --noEmit`                             |
| `npm test`           | Vitest, single run                         |
| `npm run test:watch` | Vitest, watch mode                         |
| `npm run lint`       | ESLint (flat config)                       |
| `npm run format`     | Prettier write                             |
| `npm run capture`    | Deterministic screenshots into `shots/`    |
| `npm run record`     | Deterministic GIF recording for devlogs    |
| `npm run logs:check` | Validate devlog entries against the schema |
| `npm run clean`      | Remove generated build/cache output        |

First-time capture setup: `npx playwright install chromium`.

Useful URLs:

- `http://localhost:5173/?frame=96` — render a single frame, no playback.
- `http://localhost:5173/?camera=static` — hold the authored camera; the default is
  a push-in.
- `http://localhost:5173/?debug=0` — hide the HUD.

## Devlog logging

`logs/` is the source material for a generated development video produced by a
system outside this repository. The contract is [`docs/devlog.md`](./docs/devlog.md).
Logs are not changelogs: they must explain reasons, record failures as honestly as
wins, and point at visuals.

- One entry per session/milestone: `logs/YYYY-MM-DD-slug.md`, starting from
  `logs/TEMPLATE.md`. Use `schema: devlog/v1` frontmatter.
- Write `## Why this session` before the work, then chronological beats
  (`decision`, `setback`, `win`, …) with **Why**, **Did**, **Result**, **Evidence**.
- Evidence lines use `[shot]`, `[gif]`, `[ref]`, `[code]`, `[commit]` or
  `[command]` and a repo-relative path plus a caption. Keep one evidence entry per
  physical line.
- Curated media goes in `logs/assets/<entry-id>/` and is committed. `shots/` is
  scratch and gitignored — never reference it from a log.
- `[ref]` points at third-party study images in `ref/`, never at our captures.
  References are analysis input: not runtime assets, not `logs/assets/` content,
  and never b-roll in a published video.
- Generate stills with `npm run capture -- --out logs/assets/<entry-id>` and GIFs
  with `npm run record -- --out logs/assets/<entry-id>/name.gif`.
- Inspect every asset. Set `status: ready` only when verification and evidence
  are complete. Add new beats rather than rewriting history.

## Layout

```
src/
├── main.ts          composition root (config + scene + camera -> Engine)
├── app/             runtime options (URL params)
├── config/          EngineConfig types, defaults, validation
├── engine/          PixelSurface, EngineRenderer, Timeline, RenderPipeline, passes
├── scene/           alley blockout kit + deterministic camera rig
├── debug/           DOM HUD (no rendering logic)
└── styles.css
docs/                architecture, art direction, render passes, devlog contract
logs/                devlog entries + committed evidence (see logs/README.md)
ref/                 third-party study references (never runtime assets)
scripts/             node utilities (capture, record, clean)
public/              static assets
shots/               generated captures (gitignored)
```

## Non-negotiable invariants

1. **Internal resolution first.** Render at `config.pixel.internalResolution`
   (480×270 default). Present with nearest-neighbour, integer scaling when
   possible. No antialiasing, no DPR scaling, no blur over the canvas.
2. **Frame-driven determinism.** Rendering reads only `FrameInfo`
   (`frame / fps`). Never call `Date.now()`, `performance.now()`,
   `Math.random()` or unseeded noise inside scene/pass code. Playback may use
   wall-clock only to decide when to advance frames.
3. **One-way dependencies.** `main → engine → config`; `scene` may consume config
   types. Engine never imports scene/main. Passes implement engine contracts.
4. **Every pass is documented** in `docs/render-passes.md` with inputs/outputs
   and config keys. New visual features go through the pass pipeline, not ad-hoc
   renderer calls.
5. **Minimal runtime dependencies.** Three.js is the only runtime dependency.
   Justify anything new; prefer a small local implementation over a package for
   post-processing, math or UI.
6. **Config over hard-coding.** Visual values (colors, exposure, bloom, grain,
   resolution, fps) belong in `src/config/` so styles remain reusable and
   reproducible.
7. **Scope discipline.** No AI asset generation, story generation, audio, video
   editing or animation editor. Prioritise visual quality and extensibility over
   feature count.
8. **References are not assets.** `ref/` holds third-party study images. They may
   inform composition, lighting, palette and lens language, but must not be
   copied one-to-one, imported by `src/`, moved into `logs/assets/`, or published
   as b-roll. Original characters, signage and layouts only.

## Conventions

- TypeScript strict; `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and
  `verbatimModuleSyntax` are on. Use `import type` for type-only imports.
- Named exports only; classes get PascalCase files (`RenderPipeline.ts`), pure
  helpers get camelCase files (`displayScale.ts`).
- Two-space indent, single quotes, semicolons, 100-column width (Prettier).
- Units: seconds for time, radians for angles, world units for distance. Name
  config fields with units where ambiguous.
- Comment _why_, not _what_. Public engine contracts get short doc comments.
- Tests live next to the module as `*.test.ts` and must not require WebGL;
  extract pure math into testable helpers.
- Dispose Three.js resources (`geometry`, `material`, `texture`, render targets)
  in `dispose()` methods.

## Definition of done

For any non-trivial change:

1. `npm run typecheck && npm run lint && npm test` pass.
2. `npm run build` succeeds.
3. Deterministic evidence taken for visual changes (`npm run capture` and, when
   motion matters, `npm run record`) and inspected; curated assets copied to
   `logs/assets/<entry-id>/`.
4. Docs updated when architecture, passes or config keys change.
5. A devlog entry in `logs/YYYY-MM-DD-slug.md` following `docs/devlog.md` and
   `logs/TEMPLATE.md`, with reasons, failures, wins and evidence; `status: ready`
   once verified. `npm run logs:check` must pass.

## Visual iteration loop

Build → capture → inspect the pixels → fix the biggest visual problem → repeat.
Prefer several small, documented iterations over one large unverified change.
Check silhouette, value grouping, fog depth, highlight clipping and pixel-grid
artefacts at 1× before judging the upscaled image.

## Git

- Do **not** add a `Co-Authored-By` trailer to commits; the global git hook adds
  the appropriate trailer automatically.
- Keep commits scoped to one concern; do not commit `dist/`, `node_modules/`,
  `shots/*.png` or tooling logs.
