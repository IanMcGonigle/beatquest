# Beat Quest

A browser drum playground for an eight-year-old with a Chromebook and an electronic MIDI kit. The goal is to grow from exploring sounds to following rhythms and playing along with songs.

Beat Quest includes Home, Free Play and Settings. Changing “Show drum names” switches pads between names and numbers on this browser. The kit indicator follows the selected MIDI input. Select “Enable audio” to hear the synthesized kit. In Settings, choose Rock, Electronic or Space and preview each instrument; the selection is saved on this browser. Rock is a synthesized acoustic-style approximation, not a recording. All included sounds are generated locally without third-party samples. The app runs locally without a backend or account.

## Try MIDI on the Chromebook

1. Connect the powered kit via USB and open Beat Quest in Chrome over HTTPS or localhost.
2. Open Settings. Click **Enable MIDI**, allow access and choose the kit under **Available MIDI inputs**. If blocked, check site permissions and retry. The rest of the app works without MIDI.
3. Strike pads softly and firmly. Compare note numbers, velocity, channel and millisecond timestamps. Look for note releases and move the hi-hat pedal to check for control changes if the kit sends them.
4. Switch screens and back. Check that the header stays connected. Unplug the kit, verify disconnection, then reconnect and verify messages resume once per hit. If the browser assigns a new ID, select the new input.
5. Refresh to start a new session. Confirm no automatic access request. Also check the denied-permission flow with site permissions reset.

Settings shows the newest 50 supported messages received while that screen is open. Live messages stay in memory. Free Play lights mapped pads even when audio is off.

## Match your drums

1. In Settings, enable MIDI and select your kit. Choose **Set up my kit**.
2. Hit the highlighted part once. Confirm the note, or choose **Try again**. Snare and kick are required. Skip anything else your kit lacks. If a hit produces several notes, play more gently or use the manual editor.
3. Try closed hi-hat, open hi-hat and the pedal separately. If the pedal only sends control changes or two articulations share a note, skip the unresolved step. The app does not guess how to interpret pedal values.
4. Tap any instrument in the review to redo it. **Save my kit** replaces the selected input’s map with confirmed notes. Skipped parts are blank. Cancel to keep the old map.
5. Open Free Play and check that each hit lights the right pad. Reload, enable MIDI and select the same device to check that the mapping returns.

**Edit notes** accepts comma-separated notes such as 38, 40 for snare. Clear a field to disable it. Remove a note from its previous instrument before reassigning it. **Use General MIDI** fills the editor with defaults for review before saving.

Maps live in this browser on this site. With no input selected, the editor changes the fallback for kits without a saved map. A selected kit uses its own saved map first. Switching inputs or leaving Settings discards unfinished edits.

## Development

Use Node 22.14 or a newer 22.x release and npm.

- `npm ci` installs the locked dependencies.
- `npm run dev` starts Vite.
- `npm run lint` and `npm run typecheck` check code and types.
- `npm test` runs Vitest and React Testing Library.
- `npm run test:e2e` builds and runs Playwright in installed Google Chrome at Chromebook and phone widths.
- `npm run format` writes Prettier changes. `npm run format:check` checks formatting.
- `npm run build` checks types and bundles into `dist/`. Use `npm run preview` to serve it locally.

Netlify reads [netlify.toml](netlify.toml) from the repository root. After deploying, refresh /free-play and /settings directly to verify the SPA rewrite.

See the [architecture](docs/ARCHITECTURE.md), [roadmap](docs/ROADMAP.md), [decisions](docs/DECISIONS.md) and [contributor guidance](AGENTS.md).

## GitHub Pages

Choose **GitHub Actions** under repository Settings → Pages → Build and deployment. Push to main or run the Pages workflow manually. The site URL is [Beat Quest](https://ianmcgonigle.github.io/beatquest/).

Run `npm run build:pages` to build with the /beatquest/ prefix. The Pages build creates directory indexes for Free Play and Settings so direct visits work. Add new routes to scripts/pages.mjs. Netlify and local development keep the root base path.
