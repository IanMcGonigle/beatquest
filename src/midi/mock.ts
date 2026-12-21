import { vi } from "vitest";
export class MockInput extends EventTarget {
  constructor(
    readonly id: string,
    readonly name = id,
  ) {
    super();
  }
  state: MIDIPortDeviceState = "connected";
  open = vi.fn(async () => this);
  close = vi.fn(async () => this);
  send(bytes: number[], timestamp = 123.456) {
    const event = new Event("midimessage");
    Object.defineProperties(event, {
      data: { value: new Uint8Array(bytes) },
      timeStamp: { value: timestamp },
    });
    this.dispatchEvent(event);
  }
}
export class MockAccess extends EventTarget {
  inputs = new Map<string, MockInput>();
  request = vi.fn(async () => this as unknown as MIDIAccess);
  connect(input: MockInput) {
    input.state = "connected";
    this.inputs.set(input.id, input);
    this.dispatchEvent(new Event("statechange"));
  }
  disconnect(input: MockInput) {
    input.state = "disconnected";
    this.inputs.delete(input.id);
    this.dispatchEvent(new Event("statechange"));
  }
}
