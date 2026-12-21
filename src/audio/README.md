# Audio engine

`AudioEngine` is independent of UI and MIDI. Construct one instance and call `activate()` from a user gesture; it creates one context, resumes it, and generates and caches the fallback kit. Activation can be retried after suspension or an error. Dispose it when finished. Playback never resumes the context implicitly.

`play(event)` plays a logical instrument event immediately; `preview(instrument, velocity)` is a convenience for UI previews. `schedule(event, time)` accepts an absolute AudioContext time in seconds, exposed by `currentTime`, for future sequencers and metronomes. Input timestamps are in milliseconds and are not automatically converted to the audio clock. Scheduling returns false when audio is unavailable, suspended, or the event is invalid. Voices overlap, are bounded by maximum polyphony, and release nodes on completion. Closed hats choke earlier open hats at their scheduled time. Master volume, mute, per-instrument volume and velocity curves can be changed independently.

The original fallback sounds are generated into AudioBuffers locally. `loadSample` decodes and caches supplied audio data for an instrument; decode failures retain the previous buffer and report an error. Browser latency values are estimates reported by the context and are not measurements of the complete input-to-speaker path.

## Virtual sound kits

Version 1 manifests in `src/drums/kits.ts` define the visual theme, attribution, logical instruments, gain, velocity layers, variations, choke groups and optional instrument fallback. Layers cover velocities 1–127 without gaps; variations are selected round-robin per instrument and layer. A sample is either a procedural recipe or a file path. File paths are fetched and decoded during kit loading. Manifests are validated before use.

Kit loading stages every buffer before switching. The old kit remains playable on failure, and the UI only saves a choice after a successful load. The saved choice is prepared when audio is enabled. The physical MIDI note mapping is separate from these sound definitions.

All three included kits use original procedural synthesis generated locally. No third-party audio is distributed or required. Rock Kit approximates acoustic drums with synthesis rather than recorded acoustic samples. The electronic and space kits vary the generated sounds. Attribution and licensing details are included in each manifest.
