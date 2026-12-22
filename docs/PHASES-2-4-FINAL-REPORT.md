# Beat Quest delivery

## What changed

- Phase 2 includes 20 original or foundational exercises, a filtered library, Practice, Challenge, Watch and listen and Call and response. Canvas displays the highway. Mapped MIDI, keyboard and pointer hits use one judge. Local bests, timing windows, points and stars are explained in [timing](TIMING-AND-SCORING.md).
- Phase 3 provides the simple and advanced Sequencer, 1–16 bar editing, recording, undo and redo, quantization, row tools, generators, local JSON patterns and direct Play handoff. See [pattern authoring](PATTERN-AUTHORING.md).
- Phase 4 contains 48 playable lesson definitions in Meet Your Drums, Find the Beat, Hands and Feet, Your First Rock Beat, Groove Explorer, Fantastic Fills, Rhythm Explorer and Join the Band. Learn includes optional speech, diagrams, practice, checks, adaptive recommendations, a dashboard and 5, 10 or 15 minute activity plans. [Curriculum](CURRICULUM.md) explains the rules.
- Home links to current activities. Settings includes volume, kit sound, motion, manual calibration, parent progress and the original device setup. Play Along remains unavailable.
- No dependencies added. Existing MIDI and version 1 maps remain unchanged. The starting repository had no audio engine, calibration or service worker. New local synthesis and a scoped production cache keep assets small. The shared chart uses 480 ticks per quarter. The editor and runner use the same chart and transport. Local storage is suitable for the current small files. Back up valued patterns and progress separately.

## Validation

Baseline formatting, lint, types, 17 tests and production build passed. Chrome aborted before six baseline cases ran. Final formatting, ESLint, strict TypeScript and 33 Vitest tests passed. Coverage includes the sparse Phase 1 profile, timing and scoring, simulated mapped MIDI recording and disconnect, editor persistence, duplicate monitoring, full keyboard challenge and response, all lesson schemas, a simulated first lesson and progress isolation. React Testing Library reports an existing act deprecation warning.

Vite production and GitHub Pages builds passed. Pages JavaScript is about 224 kB or 76 kB gzip, up from roughly 55 kB gzip at baseline. CSS is about 4.4 kB gzip. The existing octopus is 3 kB. There are no recorded audio assets. The generated worker passed simulated install, activation, deep-link navigation and retrieval of five cached files via node scripts/check-offline.mjs.

The 12 Playwright cases at two viewport sizes remain unverified. Installed Chrome exits at launch with SIGABRT and the sandbox reports EPERM. No real browser frames, audio output, speech, MIDI hardware, service worker lifecycle, deployment or Chromebook performance measurements were available. Simulated tests do not certify these. Follow [Chromebook testing](CHROMEBOOK-TESTING.md).

## Limits and follow-up

- Use a constant tempo within each take and a quarter-note beat. Input delay is manual. The simple synthetic kits need listening tests. Large lane sets and advanced grids may need horizontal scrolling.
- Off-grid hits remain audible. Quantization can merge coincident hits, so Undo is the full recovery path. Drafts survive the in-editor game, but save before leaving the editor or reloading.
- Lessons reuse an example for demonstration, practice and checking. Estimated times assume repetitions. Plans suggest activities and durations without a forced timer. Total time covers visible lesson visits including reading. Timing scores cannot assess technique or loudness. An English local browser voice is needed for speech.
- Panel data stays local to the site. Browser quotas and clearing storage can affect saves. No cloud backup. Before Phase 5, run the hardware checklist and review timing defaults, substitutions and instruction with a teacher. Consider optional creative rewards after validation.

## Delivery status

The starting and remaining HEAD is 090b89eede623639302751e9e848b27c08ad9d27 on main. The sandbox denies creation of .git/index.lock. No new commit hashes exist. Ordinary pushes to origin main failed because github.com could not resolve. No deployment was triggered or verified. Changes remain in the working tree. Sequential patch backups are under /private/tmp/bq-delivery in this workspace environment. They are for a clean copy of the starting revision only.

## First try

Choose Continue Learning. Listen for the kick, then count the clicks and press the pedal as the dot meets the gold line. Try Big steps with A without hardware. In Sequencer turn on two Kick squares and one Snare square and choose Play as a Game. See the [parent guide](PARENT-GUIDE.md).
