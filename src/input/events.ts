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
