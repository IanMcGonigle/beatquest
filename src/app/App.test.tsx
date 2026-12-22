import { StrictMode } from "react";
import { vi } from "vitest";
import { AudioEngine } from "../audio/engine";
import { defaults } from "../drums/mapping";
import { saveKit } from "../persistence/kits";
import { afterEach, expect, it } from "vitest";
import {
  act,
  cleanup,
  render,
  screen,
  fireEvent,
} from "@testing-library/react";
import { App } from "./App";
import { MockInput, MockAccess } from "../midi/mock";
afterEach(cleanup);
it.each(["/", "/free-play", "/settings"])(
  "shows offline indicators and unavailable modes on %s",
  (path) => {
    history.replaceState(null, "", path);
    render(<App />);
    const status = screen.getByRole("status");
    expect(status.textContent).toContain("Kit disconnected");
    expect(status.textContent).toContain("Audio off");
    expect(screen.getByRole("link", { name: "Learn" })).toBeTruthy();
    for (const name of [/Play Along/])
      expect(
        screen.getByRole("button", { name }).hasAttribute("disabled"),
      ).toBe(true);
    expect(document.querySelector("[aria-current]")?.getAttribute("href")).toBe(
      path,
    );
  },
);
it("saves the label choice and applies it to the silent pads", () => {
  history.replaceState(null, "", "/settings");
  const settings = render(<App />);
  fireEvent.click(
    screen.getByRole("checkbox", { name: "Show drum names in Free Play" }),
  );
  expect(
    JSON.parse(localStorage.getItem("beat-quest-preferences")!).state.labels,
  ).toBe(false);
  settings.unmount();
  history.replaceState(null, "", "/free-play");
  render(<App />);
  expect(screen.getByRole("button", { name: "Snare" }).textContent).toBe("7");
});

it("shows live diagnostics, limits history and keeps the port across navigation", async () => {
  const access = new MockAccess(),
    kit = new MockInput("usb", "Kit A");
  access.connect(kit);
  Object.defineProperty(navigator, "requestMIDIAccess", {
    configurable: true,
    value: access.request,
  });
  try {
    history.replaceState(null, "", "/settings");
    render(<App />);
    expect(access.request).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Enable MIDI"));
    fireEvent.change(
      await screen.findByRole("combobox", { name: /Available MIDI inputs/ }),
      {
        target: { value: "usb" },
      },
    );
    await screen.findByText("Kit connected");
    act(() => {
      for (let i = 0; i < 51; i++) kit.send([0x99, 38, 100], i);
      kit.send([0xb9, 4, 87]);
    });
    expect(screen.getAllByRole("row")).toHaveLength(51);
    expect(screen.getByText("control-change")).toBeTruthy();
    expect(screen.getByText("123.456")).toBeTruthy();
    fireEvent.click(screen.getByText("Home"));
    expect(screen.getByText("Kit connected")).toBeTruthy();
    act(() => access.disconnect(kit));
    expect(screen.getByText("Kit disconnected")).toBeTruthy();
    expect(access.request).toHaveBeenCalledOnce();
  } finally {
    Reflect.deleteProperty(navigator, "requestMIDIAccess");
  }
});

it("explains blocked access and lets the user retry", async () => {
  const access = new MockAccess();
  access.request.mockRejectedValueOnce(
    new DOMException("Blocked", "NotAllowedError"),
  );
  Object.defineProperty(navigator, "requestMIDIAccess", {
    configurable: true,
    value: access.request,
  });
  try {
    history.replaceState(null, "", "/settings");
    render(<App />);
    fireEvent.click(screen.getByText("Enable MIDI"));
    expect((await screen.findByRole("alert")).textContent).toContain("blocked");
    fireEvent.click(screen.getByText("Enable MIDI"));
    await screen.findByRole("combobox", { name: /Available MIDI inputs/ });
    expect(screen.queryByRole("alert")).toBeNull();
  } finally {
    Reflect.deleteProperty(navigator, "requestMIDIAccess");
  }
});

it("plays only mapped hits using the selected kit's saved notes", async () => {
  const access = new MockAccess();
  const input = new MockInput("custom", "Custom");
  access.connect(input);
  const config = defaults();
  config.notes.openHat = [70];
  saveKit("custom", config);
  const play = vi.spyOn(AudioEngine.prototype, "play").mockReturnValue(false);
  Object.defineProperty(navigator, "requestMIDIAccess", {
    configurable: true,
    value: access.request,
  });
  try {
    history.replaceState(null, "", "/settings");
    render(<App />);
    fireEvent.click(screen.getByText("Enable MIDI"));
    fireEvent.change(
      await screen.findByRole("combobox", { name: /Available MIDI inputs/ }),
      { target: { value: "custom" } },
    );
    await screen.findByText("Kit connected");
    act(() => {
      input.send([0x99, 46, 85]);
      input.send([0x99, 70, 85], 1);
      input.send([0x89, 70, 0]);
      input.send([0xb9, 4, 87]);
    });
    expect(play).toHaveBeenCalledExactlyOnceWith({
      instrument: "open-hat",
      velocity: 85,
      timestamp: 1,
    });
  } finally {
    play.mockRestore();
    localStorage.removeItem('beat-quest-kit:"custom"');
    Reflect.deleteProperty(navigator, "requestMIDIAccess");
  }
});

it("keeps engines usable across StrictMode effect replay and disposes on unmount", async () => {
  history.replaceState(null, "", "/free-play");
  const dispose = vi.spyOn(AudioEngine.prototype, "dispose");
  try {
    const view = render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(dispose).not.toHaveBeenCalled();
    view.unmount();
    await Promise.resolve();
    expect(dispose).toHaveBeenCalledOnce();
  } finally {
    dispose.mockRestore();
  }
});
