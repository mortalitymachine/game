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
- [x] Mobile analog movement joystick with pointer capture and dead-zone/clamped travel
- [x] Dedicated right-side touch look zone supporting simultaneous two-finger movement and camera control
- [x] Mobile hold-to-sprint and contextual interact controls
- [x] Touch input cleanup on pause, browser backgrounding and focus loss
- [x] Mobile-safe viewport sizing, orientation resize handling, safe-area insets and touch modal sizing
- [x] Lower default rendering cost on coarse-pointer devices (anti-aliasing/shadow/pixel-ratio adjustments)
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

- TypeScript/TSX syntax transpilation passed for all 14 application source files.
- PostCSS parsing passed for the complete stylesheet, including the responsive touch-control rules.
- The new world component was checked with temporary declaration stubs for its external React/Three.js APIs; this is not a substitute for a real dependency-backed TypeScript build.
- `npm install` was attempted but the package registry timed out in this environment. Dependencies, including Three.js, are declared in `package.json` but are not installed here.
- Full `npm run test`, `npm run build`, live WebGL browser tests, physical iOS/Android device testing and Cloudflare Pages deployment remain unverified. Static TypeScript/TSX syntax transpilation passes for the updated game component.

## Next production milestones

1. Install dependencies and run the actual TypeScript build.
2. Replace procedural humans with original optimized GLB characters and animation rigs.
3. Replace prototype geometry with detailed authored environments and PBR textures.
4. Record or generate final voice performances and scene-specific ambient sound.
5. Produce local WebM/MP4 cinematics and integrate them into the cinematic player.
6. Add full collision/interaction polish, puzzle validation and end-to-end tests across all narrative paths.
7. Profile on representative desktop and mobile hardware before production deployment.

## PLAYING UI / FEEL UPDATE (2026-12-29)

### Implemented in this revision
- Replaced the previous in-game HUD with a layered cinematic HUD: experiment branding, chapter progress, run progress, contextual objective card, interaction prompt, subtitles, and restrained system status.
- Added animated entry/exit transitions for objective changes, nearby interaction prompts, subtitle changes, and mobile interaction availability.
- Reworked decision overlays into responsive glass-style panels with staggered option-card entrances and clearer action hierarchy.
- Improved mobile action controls with a contextual nearby-target label and a more prominent, state-aware interaction button.
- Added an active reticle state when an interactable is in focus.
- Added eased player acceleration/deceleration and damped camera position to make movement feel less abrupt.
- Fixed the chapter intro camera transition so its interpolated position is no longer overwritten in the same animation frame.
- Prevented movement keyboard shortcuts from stealing input while the player is interacting with form controls or a modal.

### Validation
- TypeScript/TSX syntax transpilation: passed for `src/game/world/GameWorld.tsx`.
- CSS delimiter balance: passed.
- Full dependency installation and production build: not completed because the npm registry install timed out in this environment. Run `npm install` and `npm run build` before deploying.
- Physical-device QA: not performed in this environment; test phone portrait/landscape and desktop pointer-lock behavior before production release.

## MIND-BENDING GAMEPLAY / CAUSAL LAYER UPDATE (2026-12-29)

### Implemented in this revision
- Added a physical temporal anchor in Chapter 5 after the player reconstructs the inverted chronology in Chapter 4.
- Added a second 3D geometry layer representing the same facility in 2064: an older assessment desk and chair, wireframe room boundaries, an archival date plate and a faceless prior administrator.
- Added a smooth transition between the present and 2064 using blended scene fog/background and a visible in-world archive overlay indicator.
- Made the prior administrator an actual world-space character interaction. Approaching the figure and preserving its identity trace adds persistent investigation evidence and the flags required to pursue the hidden Unclassified ending route.
- Changed the Chapter 5 story reveal: the K-09 image carries the player's current access identity, and the old room layer contradicts the official empty-room record.
- Added a contextual HUD status label while the player is viewing the 2064 layer; it is responsive and respects reduced-motion preferences.
- Updated proximity tests to respect parent-group visibility, so interactables nested inside a hidden 3D layer cannot be selected while that layer is inactive.
- Preserved local save architecture, existing decisions, delayed events, character memories and the twelve ending classifications.

### Performance work in the current 3D vertical slice
- Uses clamped physics delta after dropped frames while keeping true wall-clock delta for frame-time measurement.
- Performs proximity checks at 8 Hz rather than every render frame.
- Reuses temporary vectors in the render loop.
- Uses batched point particles, cached box geometries/materials and lower-cost mobile render presets.
- Dynamically reduces renderer pixel ratio when measured frame rate falls below the current device target.
- Pauses world rendering behind modal dialogs and when the document is backgrounded.

### Validation for this revision
- TypeScript/TSX syntax transpilation: passed for all application source files.
- PostCSS stylesheet parsing: passed.
- Targeted strict TypeScript check of the updated 3D world and its narrative/engine dependencies using temporary external-library declarations: passed. This verifies application-level types but is not a substitute for checking against the real installed React/Three.js declaration packages.
- Full `npm install`, `npm run test`, `npm run build`, live browser profiling and real Android/iOS device testing remain unverified because dependencies could not be installed in this environment.

### Remaining art/production gap
- The new 2064 layer, previous-administrator figure and environmental props are procedural Three.js geometry. They are real interactive 3D objects, but they are not photoreal assets or motion-captured character models.
- Professional character models/rigs, final voice performances and pre-rendered cinematic scenes remain pending.
