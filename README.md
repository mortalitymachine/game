# THE MORALITY MACHINE

A browser-based psychological thriller with a narrative decision engine and an immersive first-person 3D game layer. It is designed as a static client-side application for direct deployment on Cloudflare Pages.

## Current experience

- First-person WebGL exploration powered by Three.js.
- Desktop: WASD movement, pointer-locked mouse look, Shift sprint and E interaction.
- Mobile/tablet: floating left analog joystick, right-side drag-to-look region, hold-to-run and contextual interact button; controls support simultaneous two-finger movement and camera look.
- Seven chapter-specific procedural environment layouts.
- Interactive decision terminals connected to the existing moral-choice engine.
- Evidence stations, recurring character interactions and a small environmental relay puzzle.
- Chapter transitions and ending-specific real-time environment changes.
- Local synthetic voice clips, synthesized ambient audio, footsteps and interface tones.
- Subtitles, pause menu and LOW / MEDIUM / HIGH graphics presets.
- Original narrative system with 21 decision scenes, delayed consequences, character memory, evidence and 12 ending classifications.

The current 3D scenes are a playable vertical slice built from procedural geometry and materials. They are not finished AAA art assets. Human models are low-poly stand-ins, included voices are synthetic placeholders and pre-rendered video cutscenes are still pending. See `ASSET_MANIFEST.md` and `DEVELOPMENT_STATUS.md` for the exact asset status.

## Requirements

- Node.js 20.19+ or 22.12+
- npm
- A modern browser with WebGL support

## Install

```bash
npm install
```

## Local development

```bash
npm run dev
```

Vite prints the local development URL, normally `http://localhost:5173`.

## Controls

### Desktop

- `W`, `A`, `S`, `D` — move
- Mouse — look around (click the game view to capture the pointer)
- `E` — interact with the highlighted object
- `Shift` — run
- `Esc` — pause / release mouse capture

### Mobile / touch

Use the floating joystick at the lower-left to move. Drag in the open right side of the game view to look around. Hold **RUN** to sprint, and tap the circular **E / INTERACT** button when an object is highlighted. You can move and look simultaneously with two fingers. The game adjusts its default graphics preset for touch devices and adapts the scene to portrait and landscape orientations.

## Production build

```bash
npm run build
```

The complete static application is generated in `dist/`.

## Production preview

```bash
npm run preview
```

## Tests

```bash
npm run test
```

## Cloudflare Pages deployment

1. Push this repository to GitHub or GitLab.
2. In Cloudflare, open **Workers & Pages → Create → Pages → Connect to Git**.
3. Select this repository.
4. Set the framework preset to **React (Vite)**.
5. Set the build command to `npm run build`.
6. Set the build output directory to `dist`.
7. Leave the root directory as `/` unless the project is in a subdirectory.
8. Deploy.

No environment variables, API keys, Pages Functions, Workers, D1, KV or R2 bindings are required.

Cloudflare Pages automatically serves the SPA entry point for routes that do not match a static asset when no top-level `404.html` is present. This project intentionally does not ship a top-level `404.html`.

## Save data

The current experiment, decision history, character relationships, discovered documents, delayed events, run summaries and unlocked endings are stored locally in the browser using IndexedDB, with a LocalStorage fallback. Save data does not synchronize across browsers or devices. Use the Morality Archive export and import controls to move a backup manually. Clearing browser data can remove local progress.

## Asset budgets

Cloudflare Pages has a 25 MiB per-file limit for static assets. All current bundled voice WAVs are below that limit. Compress future audio/video/3D assets and load chapter assets on demand. The current procedural environment geometry is created at runtime and does not require large external scene downloads.

## Developer tools

Press `Ctrl + Shift + D` during the narrative console to toggle the local developer telemetry panel. It displays hidden attributes, world indicators, flags and pending consequences.

## Troubleshooting

- On desktop, click the game view to capture the mouse; press `Esc` to release it. On touch devices, use the on-screen joystick and right-side look area—pointer lock is not requested.
- If the mobile controls are not visible, check that the browser is reporting touch input and reload the game after switching browser/device mode.
- If the 3D canvas is blank, enable browser hardware acceleration and confirm WebGL is available.
- If no sound plays, click **ENTER THE EXPERIMENT** first; browsers restrict audio before a user gesture.
- If browser privacy settings block IndexedDB, the game falls back to LocalStorage.
- If a Pages deployment shows a blank page, confirm the output directory is `dist` and inspect the browser console for failed asset requests.

## Latest gameplay UI revision

The in-game presentation now uses a cinematic HUD with chapter and run progress, a contextual objective card, animated interaction prompts, animated decision options, responsive touch actions and smoother first-person movement/camera easing. The mobile action cluster displays the nearby interactable name and highlights the action button when interaction is available.

Before deployment, install dependencies and verify the production build:

```bash
npm install
npm run build
npm run preview
```

Check the game on desktop with mouse/keyboard and on a real phone in both portrait and landscape. The npm registry was unreachable during the previous build attempt, so this revision's full production build has not been verified here.

## Mind-bending gameplay additions

- Chapter 4 includes a 3D chronology board. The player reconstructs the order of the MORALIS seed, K-09 credential closure and their current consent hash.
- Solving the chronology reveals timeline inversion evidence. In Chapter 5 this unlocks an in-world anchor that shifts the room into a second, explorable 2064 geometry layer.
- The earlier layer contains an older assessment setup and Administrator K-09. Approaching and preserving the identity trace adds evidence to the local archive and can unlock the hidden Unclassified ending route.
- The 2064 state is an actual Three.js scene layer with its own geometry and fog/background transition, not a flat page overlay. It is implemented procedurally and is currently stylized rather than photorealistic.

## Performance behaviour

The render loop measures real elapsed frame time, clamps physics after dropped frames, reduces pixel ratio when performance is below target, limits interaction-proximity checks to 8 Hz, and pauses scene rendering while a modal is open or the page is backgrounded. Mobile devices start at a lower graphics preset. Actual frame rate depends on the phone/browser/GPU and still requires device profiling.
