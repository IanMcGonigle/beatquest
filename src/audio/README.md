# Audio engine

`AudioEngine` is independent of UI and MIDI. Construct one instance and call `activate()` from a user gesture; it creates one context, resumes it, and generates and caches the fallback kit. Activation can be retried after suspension or an error. Dispose it when finished. Playback never resumes the context implicitly.

`play(event)` plays a logical instrument event immediately; `preview(instrument, velocity)` is a convenience for UI previews. `schedule(event, time)` accepts an absolute AudioContext time in seconds, exposed by `currentTime`, for future sequencers and metronomes. Input timestamps are in milliseconds and are not automatically converted to the audio clock. Scheduling returns false when audio is unavailable, suspended, or the event is invalid. Voices overlap, are bounded by maximum polyphony, and release nodes on completion. Closed hats choke earlier open hats at their scheduled time. Master volume, mute, per-instrument volume and velocity curves can be changed independently.

The original fallback sounds are generated into AudioBuffers locally. `loadSample` decodes and caches supplied audio data for an instrument; decode failures retain the previous buffer and report an error. Browser latency values are estimates reported by the context and are not measurements of the complete input-to-speaker path.
