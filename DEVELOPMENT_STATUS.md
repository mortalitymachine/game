# Development status — THE MORALITY MACHINE

## Narrative foundation

- [x] Vite + React + TypeScript static application scaffold
- [x] Seven chapters and twenty-one authored decision scenes
- [x] Ten hidden psychological attributes and world indicators
- [x] Data-driven decision engine
- [x] Delayed consequence scheduler
- [x] Eight recurring narrative characters and relationship memory
- [x] Evidence documents and investigation records
- [x] Twelve ending classifications and conditional evaluator
- [x] IndexedDB persistence, migrations, local archive and backup import/export

## Immersive 3D vertical slice added

- [x] Three.js WebGL renderer integrated into the React application
- [x] First-person camera with pointer-lock mouse look
- [x] WASD movement, sprint, camera head-bob and basic prop collision
- [x] Coarse-pointer virtual movement pad and touch-drag look
- [x] Seven chapter-specific procedural environment compositions
- [x] Procedural props, terminal screens, lighting, fog, emissive materials and ambient scene styling
- [x] Interactable decision terminal wired to the existing decision engine
- [x] Evidence station wired to existing archive/investigation records
- [x] Character interaction wired to existing relationship/knowledge tracking
- [x] Three-relay environmental interaction puzzle
- [x] Chapter-transfer camera move and opening cinematic title sequence
- [x] Ending-specific real-time environment variants
- [x] Graphics presets (LOW / MEDIUM / HIGH)
- [x] Synthetic MORALIS and character voice clips bundled locally
- [x] Procedural ambient drone, UI tones and footsteps through Web Audio API
- [x] Subtitles, pause controls and immersive interface overlay

## Asset limitations — not production-final

- Current 3D environments use procedural Three.js geometry and materials. They are playable first-pass scenes, not finished AAA environments.
- Human characters are low-poly procedural stand-ins. Production-quality GLB characters, facial rigs, motion capture and lip-sync are not included.
- Included voices are synthetic placeholder performances generated for the prototype. Professional voice acting is not included.
- The opening and chapter transitions are real-time camera sequences. Pre-rendered MP4/WebM cutscenes are not included yet.
- Ending variations change the real-time scene composition; dedicated rendered video endings are still pending.

## Validation status

- Syntax transpilation passed for the modified React/TypeScript files.
- The new world component was checked with temporary declaration stubs for its external React/Three.js APIs; this is not a substitute for a real dependency-backed TypeScript build.
- `npm install` was attempted but the package registry timed out in this environment. Dependencies, including Three.js, have been added to `package.json` but are not installed here.
- Full `npm run test`, `npm run build`, WebGL browser tests, pointer-lock behavior, mobile touch testing and Cloudflare Pages deployment remain unverified.

## Next production milestones

1. Install dependencies and run the actual TypeScript build.
2. Replace procedural humans with original optimized GLB characters and animation rigs.
3. Replace prototype geometry with detailed authored environments and PBR textures.
4. Record or generate final voice performances and scene-specific ambient sound.
5. Produce local WebM/MP4 cinematics and integrate them into the cinematic player.
6. Add full collision/interaction polish, puzzle validation and end-to-end tests across all narrative paths.
7. Profile on representative desktop and mobile hardware before production deployment.
