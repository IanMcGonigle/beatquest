# Web MIDI input

Construct MidiEngine with a bound requestMIDIAccess function or undefined for an unsupported environment. Construction never requests access. Call enable() from a user gesture, then select(id) from snapshot().devices. Use select(null) to stop listening. Only the selected port is opened. A disconnected selection waits for its ID to return.

- snapshot() reads the current connection and permission state. watch(listener) tracks state changes.
- subscribe(listener) receives typed note-on, note-off and control-change messages. Both subscriptions return cleanup functions. Keep callbacks short because delivery is synchronous.
- dispose() removes listeners, closes the active port and invalidates pending requests and opens.

Channels use 1–16. Notes, controller numbers, velocities and values use 0–127. A zero-velocity note-on becomes a note-off. Timestamps retain the original event.timeStamp in milliseconds. Unsupported and malformed messages are ignored. No SysEx, output, audio or mapping is involved.
