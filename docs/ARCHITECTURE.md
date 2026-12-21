# Architecture

The React entry point mounts the shared shell. The app handles internal links with pushState and popstate to retain the active MIDI port. Direct visits load the same entry document. The shell selects a feature from the pathname and shows the same status indicators on every screen. Unknown paths display Home.

| Path under src                     | Responsibility                                                   |
| ---------------------------------- | ---------------------------------------------------------------- |
| app                                | Navigation, status display and MIDI lifecycle and engine wiring  |
| ui                                 | Shared presentational elements                                   |
| features/home, free-play, settings | Screen components and interaction                                |
| features/gameplay                  | Reserved for lesson timing, challenges and scoring               |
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

Application code maps MIDI notes to logical instrument events and sends them to the audio engine without a React render. Free Play previews use the same logical instruments. The sound path should run independently of React renders. Engines must expose explicit setup and disposal and accept browser dependencies that tests can replace. Neither engine may import React, Zustand or the other engine.

Audio is activated explicitly. Versioned sound kit manifests are independent of physical MIDI maps; the selected kit is persisted locally and loaded atomically. Included sounds are synthesized locally. See [audio engine](../src/audio/README.md).
