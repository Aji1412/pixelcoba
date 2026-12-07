# AGENTS.md

All project instructions, conventions and commands live in [`CLAUDE.md`](./CLAUDE.md).
Read it before making changes. The short version:

- Scaffold stage: do not claim the kickoff demo exists yet.
- Render deterministically from frame index; no wall-clock or unseeded randomness.
- 480×270 internal buffer, nearest-neighbour integer upscale.
- Three.js is the only runtime dependency; keep it that way unless justified.
- Verify with `npm run typecheck && npm run lint && npm test && npm run build`.
- Capture visual changes with `npm run capture`; record motion with `npm run record`.
- Log meaningful changes in `logs/` following `docs/devlog.md`: reasons, failures,
  wins, and evidence in `logs/assets/<entry-id>/`.
