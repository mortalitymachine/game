# THE MORALITY MACHINE

A browser-based psychological thriller built as a static React application for direct deployment on Cloudflare Pages.

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Install

```bash
npm install
```

## Local development

```bash
npm run dev
```

Vite prints the local development URL, normally `http://localhost:5173`.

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

The current experiment, decision history, character relationships, discovered documents, delayed events, run summaries and unlocked endings are stored locally in the browser using IndexedDB, with a LocalStorage fallback. A small service worker caches the static app shell and same-origin assets after the first visit so the game can reopen offline after it has been loaded once. Settings are stored locally as well.

Save data does not synchronize across browsers or devices. Use the Morality Archive export and import controls to move a backup manually. Clearing browser data can remove local progress.

## Game structure

- Seven chapters
- Twenty-one decision scenes
- Three choices per scene
- Eight recurring characters
- Ten hidden psychological dimensions
- Delayed consequence scheduler
- Contextual character relationships
- Evidence and investigation records
- Twelve ending classifications
- Persistent local experiment archive

## Developer tools

Press `Ctrl + Shift + D` during an active experiment to toggle the local developer telemetry panel. It displays hidden attributes, world indicators, flags and pending consequences. This shortcut is intended for development and testing, not normal play.

## Troubleshooting

- If an existing browser save cannot be restored after an application update, export it from the older build before deploying the update. The current schema version is `1`.
- If browser privacy settings block IndexedDB, the game falls back to LocalStorage.
- If no sound plays, interact with the page first and check the sound setting. Browsers restrict audio before user interaction.
- If a Pages deployment shows a blank page, confirm the output directory is `dist` and inspect the browser console for failed asset requests.
