/** Source-native control identifiers, before any drum mapping. */
export interface InstrumentInputEvent<Source extends string = string> {
  readonly source: Source;
  readonly deviceId: string;
  readonly timestamp: number;
  readonly type: "note-on" | "note-off" | "control-change";
  readonly control: string | number;
  /** Note velocity or continuous control value, 0–127. */
  readonly value: number;
}
export interface InstrumentInput<
  E extends InstrumentInputEvent = InstrumentInputEvent,
> {
  subscribe(listener: (event: E) => void): () => void;
}

export function subscribers<T>() {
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
          console.error("Input subscriber failed", error);
        }
      }
    },
    clear() {
      listeners.clear();
    },
  };
}
