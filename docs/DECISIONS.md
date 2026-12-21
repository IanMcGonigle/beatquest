# Decisions

- Use React, strict TypeScript, Vite and Tailwind for the client. Netlify serves static assets with an index fallback for deep links.
- Keep native links and intercept ordinary internal clicks using the History API. This preserves an active input across screens without another dependency.
- Request MIDI only from Settings, with SysEx disabled. Remember the selected ID in memory for hot-plug recovery. A reload clears selection and requires a fresh user action. Permission status reflects the last request in this session.
- Store display preferences locally through Zustand. No user identity or remote storage is required.
- Keep time-sensitive engines in framework-independent TypeScript to allow deterministic testing and avoid render delays.
- Test components in jsdom. Playwright intercepts requests and serves production files with the SPA fallback so browser checks can run without a listening server. Deployment routing still needs a Netlify smoke test.
