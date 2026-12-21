# Beat Quest

A browser drum playground for an eight-year-old with a Chromebook and an electronic MIDI kit. The goal is to grow from exploring sounds to following rhythms and playing along with songs.

This first Phase 1 milestone includes Home, a silent Free Play pad preview, and Settings. Changing “Show drum names” switches pads between names and numbers on this browser. The kit indicator follows the selected MIDI input. Audio remains off. The app runs locally without a backend or account.

## Try MIDI on the Chromebook

1. Connect the powered kit via USB and open Beat Quest in Chrome over HTTPS or localhost.
2. Open Settings. Click **Enable MIDI**, allow access and choose the kit under **Available MIDI inputs**. If blocked, check site permissions and retry. The rest of the app works without MIDI.
3. Strike pads softly and firmly. Compare note numbers, velocity, channel and millisecond timestamps. Look for note releases and move the hi-hat pedal to check for control changes if the kit sends them.
4. Switch screens and back. Check that the header stays connected. Unplug the kit, verify disconnection, then reconnect and verify messages resume once per hit. If the browser assigns a new ID, select the new input.
5. Refresh to start a new session. Confirm no automatic access request. Also check the denied-permission flow with site permissions reset.

Settings shows the newest 50 supported messages received while that screen is open. No MIDI data is saved. Incoming notes do not trigger sounds or light up pads yet.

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

# beatquest

## GitHub Pages

Choose **GitHub Actions** under repository Settings → Pages → Build and deployment. Push to main or run the Pages workflow manually. The site URL is [Beat Quest](https://ianmcgonigle.github.io/beatquest/).

Run `npm run build:pages` to build with the /beatquest/ prefix. The Pages build creates directory indexes for Free Play and Settings so direct visits work. Add new routes to scripts/pages.mjs. Netlify and local development keep the root base path.
