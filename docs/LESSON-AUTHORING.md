# Add a Drum School lesson

Edit only the content rows in src/features/school/content.ts. Append a row to the chosen world before its closing bracket. Keep existing IDs stable for saved progress. For example, add this two-bar exercise to Find the Beat.

```ts
[
  "quiet-four",
  "Quiet four",
  "Keep counting through a rest",
  "Tap on one, two and three. Whisper four. Start again on one.",
  65,
  "s s s -|s s s -",
];
```

Fields are stable ID, title, objective, short instructions, tempo, rhythm and optional beats per bar (default four). A pipe separates bars. Use equal numbers of space-separated cells in every bar and 1, 2, 3 or 4 cells per beat. A dash means rest. Join letters for simultaneous sounds. Uppercase accents a drum. Use k kick, s snare, h closed hat, o open hat, p hat pedal, t high tom, m middle tom, f floor tom, c crash, r ride, x rim and b bell.

progress.ts expands rows to version 1 lessons with suggested previous lesson, drum list, timing and steps. The same chart serves demonstration, guided, solo and assessment. Optional questions have choices and a zero-based answer. A check at 60% completes a lesson. Band world rows receive local accompaniment. Keep IDs unique and use recognizable rhythms. Run npm test and complete the lesson in Learn. Review substitutions on a kit with just kick and snare.
