# Working on Beat Quest

Read docs/ARCHITECTURE.md before changing boundaries. Keep TypeScript strict. Keep MIDI and audio independent of React, Zustand and each other. Connect them in src/app only when engine work begins.

Use npm and commit package-lock.json with dependency changes. Keep components accessible by keyboard and touch. Use clear language, visible focus and text alongside status colours. Keep the shell usable without hardware.

Add behaviour tests beside features and browser flows in e2e. Run npm run format:check, npm run lint, npm run typecheck, npm test and npm run test:e2e before handing off. The last command builds production assets. Record hardware or browser checks that could not run.

Keep charts at 480 ticks per quarter. Route new exercises through src/music and src/app/playback.ts. Keep the editor input subscription inactive while Game owns input. Keep progress, patterns and device profiles in separate storage namespaces. Validate every bundled lesson and run node scripts/check-offline.mjs after production builds. Update scripts/pages.mjs for new top-level routes.
