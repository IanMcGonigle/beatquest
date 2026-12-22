import type { Instrument } from "../drums/pads";
import { ppq, type Chart, type Note } from "./chart";
const code: Record<string, Instrument> = {
  k: "kick",
  s: "snare",
  h: "closedHat",
  o: "openHat",
  t: "highTom",
  m: "midTom",
  f: "floorTom",
  c: "crash",
  r: "ride",
  x: "rim",
  p: "pedal",
  b: "bell",
};
export function phrase(
  id: string,
  title: string,
  description: string,
  type: string,
  bpm: number,
  pattern: string,
  beats = 4,
): Chart {
  const bars = pattern.split("|"),
    grid = bars[0]!.split(" ").length / beats;
  const notes: Note[] = [];
  bars.forEach((bar, i) => {
    const cells = bar.split(" ");
    if (cells.length !== beats * grid) throw Error(title);
    cells.forEach((cell, j) => {
      for (const char of cell)
        if (char !== "-")
          notes.push({
            tick: (i * beats + j / grid) * ppq,
            drum: code[char.toLowerCase()]!,
            velocity: char === char.toUpperCase() ? 120 : 78,
            accent: char === char.toUpperCase(),
          });
    });
  });
  return {
    version: 1,
    id,
    title,
    description,
    type,
    bpm,
    beats,
    bars: bars.length,
    grid,
    count: 1,
    notes,
    level:
      grid === 4
        ? "Advanced"
        : grid > 1 || pattern.includes("kh")
          ? "Intermediate"
          : "Beginner",
  };
}
const rows: [string, string, string, number, string, number?][] = [
  ["Big steps", "Press the kick on each count", "Pulse", 65, "k k k k"],
  ["Pink parade", "Tap four even snares", "Pulse", 70, "s s s s"],
  ["Tiny ticks", "Keep the hat steady", "Pulse", 70, "h h h h"],
  [
    "Between beats",
    "Say one and two and as you tap",
    "Pulse",
    65,
    "h h h h h h h h",
  ],
  ["See saw", "Trade foot and hand", "Coordination", 70, "k s k s"],
  [
    "Stamp and tap",
    "Land foot and hat together",
    "Coordination",
    60,
    "kh kh kh kh",
  ],
  ["Twin taps", "Line up both hands", "Coordination", 65, "sh sh sh sh"],
  [
    "First groove",
    "Keep hats above alternating drums",
    "Rock",
    70,
    "kh sh kh sh",
  ],
  [
    "Rolling wheels",
    "Keep hats moving between counts",
    "Rock",
    75,
    "kh h sh h kh h sh h",
  ],
  ["Double step", "Add a foot after one", "Rock", 75, "kh kh sh h kh h sh h"],
  [
    "Side step",
    "Move the third kick forward half a beat",
    "Rock",
    80,
    "kh h sh kh h h sh h",
  ],
  ["Tom trail", "Move high to low", "Fill", 75, "t m t f"],
  ["Downhill", "Finish with two low taps", "Fill", 70, "s - t - m - f f"],
  ["Splash", "Meet beat one with a crash", "Fill", 80, "s t m f|ck s k s"],
  ["Triangle", "Count in threes", "Waltz", 70, "k s s", 3],
  ["Spin", "Keep three hat taps in a bar", "Waltz", 75, "kh sh h", 3],
  [
    "Quick sticks",
    "Fit four taps into beat four",
    "Fill",
    55,
    "k - - - s - - - k - - - s s t t",
  ],
  [
    "Raindrops",
    "Alternate hands in groups of four",
    "Pulse",
    50,
    "s s s s - - - - t t t t - - - -",
  ],
  [
    "Ride away",
    "Switch cymbals after four",
    "Rock",
    85,
    "kh sh kh sh|kr sr kr sr",
  ],
  [
    "Home run",
    "Return to the beat after a fill",
    "Rock",
    90,
    "kh sh kh sh|kh sh t f|ck sh kh sh|kh sh kh sh",
  ],
];
export const library = rows.map(([a, b, c, d, e, f], i) =>
  phrase("beat-" + i, a, b, c, d, e, f),
);
