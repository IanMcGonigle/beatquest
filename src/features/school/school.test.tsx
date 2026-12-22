import { live } from "../../audio/synth";
import { it, expect, vi, afterEach } from "vitest";
import {
  render,
  cleanup,
  fireEvent,
  screen,
  act,
} from "@testing-library/react";
import { App } from "../../app/App";
import { defaults } from "../../drums/mapping";
import {
  lessons,
  validate,
  complete,
  adapt,
  fresh,
  load,
  persist,
  read,
  next,
  reset,
  session,
  advice,
  type Attempt,
} from "./progress";
import { parse, serialize } from "../../music/chart";
let now = 0;
vi.mock("../../audio/synth", () => ({
  settings: { offset: 0, volume: 0.6 },
  bindAudio: () => {},
  live: { play: vi.fn() },
  unlock: () => ({ state: "running" }),
  clock: () => now,
  audible: () => true,
  voice: () => ({ play: vi.fn(), cancel: vi.fn(), band: vi.fn() }),
}));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  localStorage.clear();
});
const first = lessons[0]!;
const hit: Attempt = {
  id: first.id,
  bpm: 65,
  level: "Beginner",
  accuracy: 90,
  at: 1000,
  stars: 3,
  early: 1,
  late: 1,
  parts: [{ drum: "kick", accuracy: 100 }],
};
it("validates all lessons, prerequisites, instrument references and sparse kits", () => {
  expect(lessons.length).toBeGreaterThanOrEqual(48);
  validate(lessons);
  expect(() => validate([{ ...first, prior: "missing" }])).toThrow();
  for (const l of lessons) {
    const map = defaults().notes;
    for (const d of l.required) if (d !== "kick" && d !== "snare") map[d] = [];
    const adjusted = adapt(l.chart, map);
    expect(parse(serialize(adjusted.chart)).notes.length).toBe(
      l.chart.notes.length,
    );
  }
  expect(
    adapt(lessons[28]!.chart, {
      ...defaults().notes,
      openHat: [],
    }).replacements.get("openHat"),
  ).toBe("closedHat");
});
it("validates local progress, completion and reset isolation", () => {
  const p = fresh();
  p.attempts.push(hit);
  persist(p);
  expect(load()).toEqual(p);
  expect(complete(p, first)).toBe(true);
  expect(next(p)).toBe(lessons[1]);
  expect(() =>
    read(JSON.stringify({ ...p, attempts: [{ ...hit, accuracy: 101 }] })),
  ).toThrow();
  localStorage.setItem("beat-quest-kit:null", "kit");
  localStorage.setItem("bq-pattern:1", "pattern");
  reset();
  expect(load()).toEqual(fresh());
  expect(localStorage.length).toBe(2);
});
it("requires repeated evidence and plans timed practice", () => {
  const p = fresh();
  p.attempts = [hit, hit];
  expect(advice(p, first).bpm).toBe(65);
  p.attempts.push(hit);
  expect(advice(p, first).bpm).toBe(70);
  p.attempts = p.attempts.map((a) => ({
    ...a,
    accuracy: 25,
    early: 5,
    parts: [{ drum: "kick", accuracy: 25 }],
  }));
  expect(advice(p, first).tips.join()).toContain("Kick");
  expect(advice(p, first).bpm).toBe(60);
  for (const m of [5, 10, 15])
    expect(session(p, m).reduce((n, a) => n + a.seconds, 0)).toBe(m * 60);
});
it("runs the first lesson, scores keyboard hits, resumes and allows parent override", () => {
  vi.useFakeTimers();
  vi.spyOn(Event.prototype, "timeStamp", "get").mockImplementation(() =>
    performance.now(),
  );
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    new Proxy({}, { get: () => () => {} }) as CanvasRenderingContext2D,
  );
  const visit = (path: string) => {
    cleanup();
    history.replaceState(null, "", path);
    render(<App />);
  };
  const click = (name: string) =>
    fireEvent.click(screen.getByRole("button", { name }));
  visit("/continue");
  click("Find my drum");
  click("Kick");
  function advance(seconds: number) {
    act(() => {
      now += seconds;
      vi.advanceTimersByTime(30);
    });
  }
  for (const mode of [
    "Watch and listen",
    "Practice",
    "Practice",
    "Challenge",
  ]) {
    click("Start " + mode);
    advance(4);
    fireEvent.keyDown(window, { key: "a" });
    advance(2);
    fireEvent.keyDown(window, { key: "a" });
    advance(2.5);
  }
  expect(screen.getByText("Lesson complete!")).toBeTruthy();
  visit("/continue");
  expect(screen.getByText(lessons[1]!.title)).toBeTruthy();
  visit("/parents");
  expect(screen.getByText(/1 of 48/)).toBeTruthy();
  fireEvent.click(screen.getByText(/Octopus parade/));
  fireEvent.change(screen.getByLabelText("Difficulty"), {
    target: { value: "Advanced" },
  });
  expect((screen.getByLabelText("Difficulty") as HTMLSelectElement).value).toBe(
    "Advanced",
  );
});

it("detaches the editor monitor in game and cancels on navigation", () => {
  vi.useFakeTimers();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    new Proxy({}, { get: () => () => {} }) as CanvasRenderingContext2D,
  );
  history.replaceState(null, "", "/sequencer");
  render(<App />);
  for (const name of ["Kick step 1", "Play as a Game", "Start Practice"])
    fireEvent.click(screen.getByRole("button", { name }));
  vi.mocked(live.play).mockClear();
  fireEvent.keyDown(window, { key: "a" });
  expect(live.play).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("link", { name: "Home" }));
  fireEvent.keyDown(window, { key: "a" });
  expect(live.play).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});
it("records the selected mapped MIDI device with velocity and pauses when unplugged", async () => {
  const { MockAccess, MockInput } = await import("../../midi/mock");
  const { list } = await import("../sequencer/edit");
  const access = new MockAccess(),
    input = new MockInput("mapped");
  access.connect(input);
  const map = defaults();
  map.notes.kick = [71];
  localStorage.setItem('beat-quest-kit:"mapped"', JSON.stringify(map));
  Object.defineProperty(navigator, "requestMIDIAccess", {
    value: access.request,
    configurable: true,
  });
  try {
    history.replaceState(null, "", "/settings");
    render(<App />);
    const click = (name: string) =>
      fireEvent.click(screen.getByRole("button", { name }));
    click("Enable MIDI");
    fireEvent.change(
      await screen.findByRole("combobox", { name: /Available MIDI inputs/ }),
      {
        target: { value: "mapped" },
      },
    );
    await screen.findByText("Kit connected");
    fireEvent.click(screen.getByRole("link", { name: "Sequencer" }));
    click("Advanced");
    click("Record overdub");
    now += (4 * 60) / 65 + 0.25;
    act(() => {
      input.send([153, 71, 77], performance.now());
      input.send([153, 38, 85], performance.now());
      input.send([153, 71, 0], performance.now());
    });
    act(() => access.disconnect(input));
    expect(screen.getByRole("button", { name: "Resume" })).toBeTruthy();
    click("Stop");
    click("Save pattern");
    expect(list()[0]!.notes).toMatchObject([
      { drum: "kick", velocity: 77 },
      { drum: "snare", velocity: 85 },
    ]);
    expect(list()[0]!.notes[0]!.tick).toBeGreaterThan(100);
    click("Undo");
    expect(
      screen
        .getByRole("button", { name: "Play as a Game" })
        .hasAttribute("disabled"),
    ).toBe(true);
  } finally {
    Reflect.deleteProperty(navigator, "requestMIDIAccess");
  }
});
it("scores one full challenge, stores its best and waits through the call before scoring a response", () => {
  vi.useFakeTimers();
  vi.spyOn(Event.prototype, "timeStamp", "get").mockImplementation(() =>
    performance.now(),
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    new Proxy({}, { get: () => () => {} }) as CanvasRenderingContext2D,
  );
  history.replaceState(null, "", "/play");
  render(<App />);
  fireEvent.click(screen.getByText("Big steps"));
  const click = (name: string) =>
    fireEvent.click(screen.getByRole("button", { name }));
  const advance = (beats: number) =>
    act(() => {
      now += (beats * 60) / 65;
      vi.advanceTimersByTime(30);
    });
  for (const mode of ["Challenge", "Call and response"]) {
    fireEvent.change(screen.getByLabelText("Mode"), {
      target: { value: mode },
    });
    click("Start " + mode);
    if (mode === "Call and response") {
      advance(8.01);
      expect(screen.getByText("Play on the gold line!")).toBeTruthy();
    }
    click("Pause");
    advance(2);
    click("Resume");
    advance(4);
    for (let i = 0; i < 4; i++) {
      fireEvent.keyDown(window, { key: "a" });
      advance(1);
    }
    advance(0.5);
    expect(screen.getByText(/400 points · 100%/)).toBeTruthy();
    click("Try again");
  }
  click("← Back");
  expect(screen.getByText(/Best 100%/)).toBeTruthy();
});
