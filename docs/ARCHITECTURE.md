# Architecture

The React entry point mounts the shared shell. The app handles internal links with pushState and popstate to retain the active MIDI port. Direct visits load the same entry document. The shell selects a feature from the pathname and shows the same status indicators on every screen. Unknown paths display Home.

| Path under src                     | Responsibility                                                   |
| ---------------------------------- | ---------------------------------------------------------------- |
| app                                | Navigation, status display and MIDI lifecycle and engine wiring  |
| ui                                 | Shared presentational elements                                   |
| features/home, free-play, settings | Screen components and interaction                                |
| features/gameplay                  | Play controls, results and Canvas highway                        |
| drums                              | Instrument registry, versioned kit schema and pure MIDI mapper   |
| persistence                        | Zustand preferences and validated per-input maps in localStorage |
| midi                               | Standalone Web MIDI adapter and message parser                   |
| audio                              | Standalone Web Audio playback engine                             |

## Input flow

src/input/events.ts defines InstrumentInput and InstrumentInputEvent for source-independent consumers. Keyboard and pointer adapters can use string controls. MIDI uses the note or controller number. All adapters should use the browser event clock in milliseconds and a value from 0 to 127.

App owns one MidiEngine per mount and injects the native access function. useSyncExternalStore tracks connection state. Settings subscribes separately to messages and discards its bounded log on unmount. See [MIDI lifecycle](../src/midi/README.md).

## Drum mapping

The app binds the selected device to a version 1 DrumConfig. Its notes field holds an array of integers per instrument ID. Device profiles use the beat-quest-kit: prefix plus the JSON-encoded input ID. A null ID identifies the optional fallback. Missing profiles inherit that fallback or General MIDI. Invalid or unknown versions load General MIDI without overwriting stored data.

src/drums/pads.ts owns IDs, names, colours, geometry, prompts, optional flags and initial notes. createMapper validates the entire map and indexes the notes once. The mapped subscription delivers note events with an instrument ID and unchanged MIDI metadata. Unknown notes are dropped. Control changes pass through unchanged. Free Play uses only positive note-on events for visual feedback.

Settings listens to raw MIDI so even unknown notes can be learned. The wizard groups hits over 180 ms, ignores releases and control changes, collapses repeated identical notes and rejects multiple distinct notes. Losing the port pauses capture. Setup drafts remain local to the selected device screen until the player saves.

## Playback

Application code maps MIDI notes to logical instrument events and sends them to the audio engine without a React render. App owns a synchronous Hit stream (src/input/hits.ts). Mapped positive MIDI note-ons, Free Play keyboard shortcuts and pointer presses share this stream. The app maps logical IDs to sounds once for playback. Free Play subscribes independently for pad feedback and session totals. Pad refs and per-instrument timers allow overlapping hits without triggering React renders. The session clock uses performance.now() from the first strike. Keyboard mappings are validated as part of the preferences record. The sound path should run independently of React renders. Engines must expose explicit setup and disposal and accept browser dependencies that tests can replace. Neither engine may import React, Zustand or the other engine.

Audio is activated explicitly. Versioned sound kit manifests are independent of physical MIDI maps; the selected kit is persisted locally and loaded atomically. Included sounds are synthesized locally. See [audio engine](../src/audio/README.md).

## Musical timing

The framework-independent src/timing service uses performance timestamps in milliseconds and Web Audio context times in seconds. syncClock samples the context between two monotonic reads and uses their midpoint as the anchor. Take a fresh anchor for each run, including after suspension. This maps the context render clock. Speaker and device delay are still present in the player's observed offset. The difference function adds the saved signed adjustment at comparison time, leaving original MIDI timestamps and live playback intact.

meter uses zero-based bar and beat positions. scheduleBeats computes absolute times from a fixed origin, checks a 300 ms horizon every 25 ms and skips overdue deadlines. Its callback queues audio and returns a cancellation function. AudioEngine schedules short oscillator envelopes through master gain. Settings uses requestAnimationFrame for the visual position only. Leaving Settings, hiding the tab or losing audio ends a run.

Calibration ignores two count-in clicks and captures the first mapped hit or tap within half a beat (up to 250 ms) of each remaining click. Four samples are required for a suggestion. Statistics use the raw median and median absolute deviation in milliseconds. The suggested replacement adjustment is the rounded negative median. Only the adjustment persists in local preferences.

## Storage and installation

Version 1 of beat-quest-preferences contains the selected MIDI ID, sound kit, audio controls, comparison adjustment, display preferences and keyboard map. The loader migrates the original Zustand version 0 record and separate beat-quest-keys entry. Invalid preferences fall back to defaults with a warning. The JSON backup combines these values with the versioned profiles. Restore validates the full set first, saves previous values for rollback and touches only Beat Quest keys. Browser storage failures can still prevent writes. Reset and restore reload the app.

All current configuration is small enough for localStorage. There are no user recordings or binary sample libraries requiring IndexedDB. The production build hashes the worker template and bundled files. Cache Storage holds the app shell and synthesizer under a scope-specific revision. Only listed files and known same-origin navigations are handled. An installed update waits until accepted or old clients close. Activation removes only older caches in the same Beat Quest scope.

## Music and playback

src/music owns [charts](MUSICAL-DATA-MODEL.md), the rhythm library, Transport and Judge. src/app/sound.tsx subscribes to the existing mapped kit and keyboard. src/app/playback.ts creates one transport for the mounted player and cancels scheduled nodes on unmount, restart or stop. A hidden document, disconnected port or suspended context pauses transport. The live input voice is independent. See [timing](TIMING-AND-SCORING.md).

## Features and storage

/play selects charts or runs Game. /sequencer runs an immutable snapshot editor with undo history and one recording take. It suspends editor input while Game is mounted. Entries use bq-pattern: plus a UUID. bq-best: keys include chart and timing level. Input offset uses the shared adjustmentMs preference.

/learn, /practice, /continue and /parents share School. content.ts contains authoring rows. progress.ts expands them into lessons, substitutes missing instruments and validates progress records. The runner passes the chart to Game and saves only assessments to bq-school-v1. All content is local.
