import type { InstrumentInput } from "../input/events";
import { parseMidi, type MidiEvent } from "./messages";

interface Device {
  readonly id: string;
  readonly name: string;
}
export interface MidiState {
  readonly supported: boolean;
  readonly permission:
    | "unavailable"
    | "not requested"
    | "requesting"
    | "granted"
    | "denied"
    | "error";
  readonly devices: readonly Device[];
  readonly selected: Device | null;
  readonly connection:
    "disconnected" | "connecting" | "connected" | "waiting" | "failed";
}
type RequestAccess = Navigator["requestMIDIAccess"];
function subscribers<T>() {
  const listeners = new Set<(value: T) => void>();
  return {
    subscribe(listener: (value: T) => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    emit(value: T) {
      for (const listener of listeners) {
        try {
          listener(value);
        } catch (error) {
          console.error("MIDI subscriber failed", error);
        }
      }
    },
    clear() {
      listeners.clear();
    },
  };
}
export class MidiEngine implements InstrumentInput<MidiEvent> {
  private access?: MIDIAccess;
  private port?: MIDIInput;
  private state: MidiState;
  private generation = 0;
  private events = subscribers<MidiEvent>();
  private changes = subscribers<void>();
  readonly subscribe = this.events.subscribe;
  readonly watch = this.changes.subscribe;
  readonly snapshot = () => this.state;

  constructor(private request?: RequestAccess) {
    this.state = {
      supported: !!request,
      permission: request ? "not requested" : "unavailable",
      devices: [],
      selected: null,
      connection: "disconnected",
    };
  }
  private update(patch: Partial<MidiState>) {
    this.state = { ...this.state, ...patch };
    this.changes.emit();
  }
  async enable() {
    if (!this.request || this.access || this.state.permission === "requesting")
      return;
    const generation = this.generation;
    this.update({ permission: "requesting" });
    try {
      const access = await this.request({ sysex: false });
      if (generation !== this.generation) return;
      this.access = access;
      access.addEventListener("statechange", this.refresh);
      this.refresh();
    } catch (error) {
      if (generation !== this.generation) return;
      const denied =
        typeof error === "object" &&
        error !== null &&
        "name" in error &&
        (error.name === "SecurityError" || error.name === "NotAllowedError");
      this.update({ permission: denied ? "denied" : "error" });
    }
  }
  select(id: string | null) {
    const selected =
      this.state.devices.find((device) => device.id === id) ?? null;
    if (id !== null && !selected) return;
    this.refreshSelection(selected, true);
  }
  private refresh = () => {
    const devices: Device[] = [];
    this.access?.inputs.forEach((input) => {
      if (input.state === "connected")
        devices.push({ id: input.id, name: input.name || input.id });
    });
    const selected =
      devices.find((device) => device.id === this.state.selected?.id) ??
      this.state.selected;
    this.state = { ...this.state, permission: "granted", devices };
    this.refreshSelection(selected, false);
  };
  private refreshSelection(selected: Device | null, retry: boolean) {
    const input = selected ? this.access?.inputs.get(selected.id) : undefined;
    if (input && input.state === "connected") {
      if (
        input === this.port &&
        !(retry && this.state.connection === "failed")
      ) {
        this.update({ selected });
        return;
      }
      this.detach();
      this.port = input;
      this.update({ selected, connection: "connecting" });
      void this.open(input, this.generation);
    } else {
      this.detach();
      this.update({
        selected,
        connection: selected ? "waiting" : "disconnected",
      });
    }
  }
  private async open(input: MIDIInput, generation: number) {
    try {
      await input.open();
      if (generation !== this.generation) return;
      if (input.state !== "connected") {
        this.refresh();
        return;
      }
      input.addEventListener("midimessage", this.receive);
      this.update({ connection: "connected" });
    } catch {
      if (generation === this.generation) this.update({ connection: "failed" });
    }
  }
  private receive = (message: MIDIMessageEvent) => {
    if (!this.port || message.currentTarget !== this.port) return;
    const event = parseMidi(message, this.port.id);
    if (event) this.events.emit(event);
  };
  private detach() {
    const previous = this.port;
    if (!previous) return;
    this.generation++;
    this.port = undefined;
    previous.removeEventListener("midimessage", this.receive);
    void previous.close().catch(() => {});
  }
  dispose() {
    this.generation++;
    this.access?.removeEventListener("statechange", this.refresh);
    this.access = undefined;
    this.detach();
    this.events.clear();
    this.changes.clear();
    this.state = {
      ...this.state,
      devices: [],
      selected: null,
      connection: "disconnected",
      permission: this.request ? "not requested" : "unavailable",
    };
  }
}
