# Architecture

The React entry point mounts the shared shell. The app handles internal links with pushState and popstate to retain the active MIDI port. Direct visits load the same entry document. The shell selects a feature from the pathname and shows the same status indicators on every screen. Unknown paths display Home.

| Path under src                     | Responsibility                                                          |
| ---------------------------------- | ----------------------------------------------------------------------- |
| app                                | Navigation, status display and MIDI lifecycle and engine wiring         |
| ui                                 | Shared presentational elements                                          |
| features/home, free-play, settings | Screen components and interaction                                       |
| features/gameplay                  | Reserved for lesson timing, challenges and scoring                      |
| drums                              | Plain data for pads and future kit definitions                          |
| persistence                        | Zustand preferences stored in localStorage under beat-quest-preferences |
| midi                               | Standalone Web MIDI adapter and message parser                          |
| audio                              | Standalone Web Audio playback engine                                    |

## Input flow

src/input/events.ts defines InstrumentInput and InstrumentInputEvent for source-independent consumers. Keyboard and pointer adapters can use string controls. MIDI uses the note or controller number. All adapters should use the browser event clock in milliseconds and a value from 0 to 127.

App owns one MidiEngine per mount and injects the native access function. useSyncExternalStore tracks connection state. Settings subscribes separately to messages and discards its bounded log on unmount. See [MIDI lifecycle](../src/midi/README.md).

## Playback

Application code maps MIDI notes to logical instrument events and sends them to the audio engine without a React render. Free Play previews use the same logical instruments. The sound path should run independently of React renders. Engines must expose explicit setup and disposal and accept browser dependencies that tests can replace. Neither engine may import React, Zustand or the other engine.

The General MIDI note mapping is a starting point; individual kits may need configurable mappings in a future milestone. Audio is activated explicitly and uses locally synthesized fallback buffers. See [audio engine](../src/audio/README.md).
