# Decisions

- Use React, strict TypeScript, Vite and Tailwind for the client. Netlify serves static assets with an index fallback for deep links.
- Keep native links and intercept ordinary internal clicks using the History API. This preserves an active input across screens without another dependency.
- Request MIDI only from Settings, with SysEx disabled. Remember the preferred input ID locally. A reload requires a fresh user action before reconnecting that ID. Permission status reflects the last request in this session.
- Store display preferences locally through Zustand. No user identity or remote storage is required.
- Keep time-sensitive engines in framework-independent TypeScript to allow deterministic testing and avoid render delays.
- Test components in jsdom. Playwright intercepts shell requests. The service worker tests use a temporary loopback server for production files. Deployment routing still needs a Netlify smoke test.
- Start with the [General MIDI percussion key map](https://musescore.org/sites/musescore.org/files/2024-10/General%20MIDI%20Standard%20Percussion%20Set%20Key%20Map.pdf). Treat side stick (37) as a rim starting point and group tom pitches into three pads. Accept all channels and preserve the original channel. Each note has one owner across channels, and each instrument can have several notes.
- Use separate notes for closed, open and pedal hi-hats. Pass all CC messages through without interpreting controller numbers, ranges or polarity. Kits sharing a note across articulations need a future device-specific rule.
- Require snare and kick in guided setup. Manual editing supports any subset. Store confirmed maps per browser and input ID. Never save a partial wizard draft automatically.

## Phases 2 through 4

- Use the shared sound kits and add local pitched backing voices. No added runtime packages, downloads or microphone input.
- Use a Canvas highway and native buttons for input. The renderer reads a transport. Scoring runs on incoming events and finalization. MIDI timestamps retain their original monotonic clock.
- Share version 1 charts at 480 ticks per quarter, divisible by two, three and four. Use one tempo per take and a quarter-note denominator for now.
- Use validated local JSON for short patterns and checks. Preserve version 1 kit records verbatim. Consider IndexedDB before larger projects or long histories.
- Bundle the small content tables and generated charts with the shell for offline use. Avoid new lazy-loading boundaries until profiling warrants them.
- Keep practice plans optional and progression open. No score is evidence of grip, posture, handedness or expressive control.
