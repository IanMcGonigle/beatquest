# Beat Quest Phase 1 review

## Release assessment

The Phase 1 implementation is ready for a test deployment. Automated validation passed. Physical Chromebook, USB drum kit and hosted-site acceptance remain open. No physical hardware, acoustic measurements or external deployment were used in this review.

## Implementation and audit

| Area                | Findings                                                                                                                                                                                                                                                                                                 |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Architecture        | The app owns engine lifecycle, the MIDI mapper and the shared hit stream. Audio, MIDI and timing have no React or Zustand dependency. Free Play subscribes to logical strikes independently of sound playback.                                                                                           |
| MIDI and mapping    | Opt-in Web MIDI preserves browser timestamps, channels and velocity. Zero velocity releases, unmapped notes and CCs cannot trigger hits. The preferred device is selected after access. Reconnecting the same ID recovers its port. The wizard and manual editor validate note ownership.                |
| Playback            | Interactive Web Audio uses one context, an explicit gesture, a 32-voice default limit, velocity curves, instrument and master gains, and scheduled hi-hat choking. File decoding stages replacements before switching. Current kits synthesize two velocity layers with two variations each.             |
| Audio assets        | Rock, Electronic and Space declare original Beat Quest synthesis and attribution. No third-party recordings or remote sample dependencies ship. Rock is an approximation.                                                                                                                                |
| Free Play           | Twelve controls share registry names and colours. Independent velocity feedback, simultaneous hits, remappable keys, key hints, full screen, session hits and elapsed time are available. Shortcuts ignore repeats and editing. The clock starts on the first hit and includes pauses.                   |
| Accessibility       | Native controls, focus styles, text status, accessible drum names, reduced motion and touch targets are present. The Chromebook browser test checks the entire studio fits at 1366×768. Phone layout switches to a grid. Assistive technology and physical touch testing remain open.                    |
| Timing              | The clock maps application milliseconds to context seconds using a monotonic midpoint. A 25 ms poll queues 300 ms ahead. Beat visuals follow the audio clock. The 40–200 BPM metronome accents bar starts. Raw median, median absolute deviation and a signed comparison adjustment support calibration. |
| Persistence         | Versioned local settings and per-input maps support migration, invalid-data fallback, validated JSON replacement and confirmed reset. No account, telemetry, advertising or remote data store. Backups contain device IDs.                                                                               |
| Offline             | Standalone manifest, icons, revisioned same-origin shell cache and explicit update handling support offline starts and synthesized kits. Other requests, including third-party media, bypass the worker.                                                                                                 |
| Lifetime and errors | The diagnostic log is capped at 50 entries. Subscriptions, port listeners, frame callbacks and pad timers have cleanup paths. Voices disconnect on completion, stealing or disposal. Audio startup can retry. Permission denial and disconnection leave the shell usable.                                |

## Corrections during review

- Fixed premature disposal of audio during React Strict Mode effect replay. Added a lifecycle regression test.
- Requested interactive latency, limited the reusable sound cache to the active kit and avoided reloading an already selected kit. Existing voices retain their own buffers until completion.
- Fixed keyboard remapping when a single-character field already held a value. Verified saved shortcuts after reload.
- Updated Vitest, PostCSS and the dependency lockfile. The initial npm audit reported 11 findings. The final audit reported zero known vulnerabilities at review time.

## Automated results

Local environment used Node 24.21.0, npm 12.2.0 and headless Google Chrome. The Netlify Node 22.14 environment was not exercised remotely.

| Check                                                  | Result                                                                                                             |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| npm run format:check, npm run lint, npm run typecheck  | Passed                                                                                                             |
| npm test                                               | 37 tests across 9 files passed, including engine, timing, mapping, persistence, component and integration coverage |
| npm run test:e2e                                       | 20 tests passed across 1366×768 and 375×812 viewports against production assets                                    |
| npm run build and npm run build:pages                  | Passed for root and /beatquest/ builds. Checked prefixed manifest and asset links.                                 |
| npm audit                                              | Zero known vulnerabilities                                                                                         |
| npm ci --dry-run --ignore-scripts --offline --no-audit | Lockfile dry run passed                                                                                            |

Browser MIDI tests use simulated inputs. Calibration tests use generated taps. A loopback server exercised actual service worker installation, a simulated release change, activation, offline navigation from a new page and switching all three kits. Browser audio state and node tests do not verify audible quality. The tests did not install a ChromeOS shelf app.

## Known limitations and outstanding issues

- Twelve logical controls share nine sound channels. Rim uses snare, bell uses ride and the pedal uses closed hi-hat. Controller-only hat positions and shared-note articulations need device-specific interpretation.
- Calibration includes human reaction, anticipation and the audio path. It cannot isolate USB or speaker latency. The saved adjustment affects comparisons and leaves monitoring immediate.
- Site storage can be evicted. Offline use requires a successful online cache fill. Device IDs may change across profiles. No sustained memory or latency measurements were made on target hardware.
- Managed ChromeOS policy may block MIDI or installation. Live routing, cache headers and update behavior require a hosted smoke test.

## Manual Chromebook and hardware acceptance

Record model, ChromeOS version, kit model, audio route, test date and observations. See the [troubleshooting guide](CHROMEBOOK.md).

- [ ] At 1366×768 check default zoom, browser chrome, full screen, keyboard focus, screen reader names, reduced motion, touch and simultaneous strikes.
- [ ] Deny and retry MIDI access, select the USB input, map every available articulation, reload, enable MIDI again and confirm the saved map.
- [ ] Unplug and reconnect during play. Verify one event per strike. Test sleep and wake and changing ports.
- [ ] Listen on speakers and wired headphones. Compare soft and loud hits, fast rolls, overlapping cymbals, open hat choke, mute and all sound kits. Record perceptible delay, clipping or dropouts.
- [ ] Run the metronome at 40 and 200 BPM. Repeat calibration on the same output and record median and variation. Use an independent recording if actual end-to-end latency is required.
- [ ] Play for an extended session while switching screens and kits. Inspect memory and CPU for sustained growth, stale voices and duplicate listeners.
- [ ] Install from HTTPS, relaunch offline, export and restore settings, reconnect online and accept an update.

## Deployment

Netlify should build from the repository root using npm run build and publish dist. The checked-in netlify.toml selects Node 22.14, rewrites SPA routes to index.html and sets no-cache for sw.js. After an authorized deployment, verify HTTPS, direct loads and refreshes of /free-play and /settings, JavaScript content type for /sw.js, manifest icons, offline reopening and update activation. Use npm run build:pages only for GitHub Pages. The existing workflow runs on pushes to main and manual dispatch.

The remote main commit matched local HEAD before the review commits. No push, repository creation or deployment was performed.

## Phase 2 recommendations

Complete hardware acceptance first. Use the existing timestamp conversion and comparison adjustment for future timing experiments. Establish tolerances from repeated measurements and child playtesting before designing rhythm feedback. Lessons, scoring and rhythm judgement remain outside Phase 1.
