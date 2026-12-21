import { usePreferences } from "../../persistence/preferences";
import { useEffect, useState } from "react";
import type { MidiEngine, MidiState } from "../../midi/engine";
import type { MidiEvent } from "../../midi/messages";
export interface MidiProps {
  midi: MidiEngine;
  state: MidiState;
}
const limit = 50;
export function MidiDiagnostics({ midi, state }: MidiProps) {
  const { midiId, change } = usePreferences();
  const [messages, setMessages] = useState<MidiEvent[]>([]);
  useEffect(
    () =>
      midi.subscribe((event) =>
        setMessages((old) => [event, ...old.slice(0, limit - 1)]),
      ),
    [midi],
  );
  const { supported, permission, selected, connection, devices } = state;
  return (
    <section className="pb-8">
      <h2>MIDI diagnostics</h2>
      <div className="rounded-3xl bg-[#181e40] p-5 space-y-4">
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries({
            "Web MIDI": supported ? "Supported" : "Unavailable",
            Permission: permission,
            "Selected device": selected?.name ?? "None",
            Connection: connection,
          }).map(([key, value]) => (
            <div key={key}>
              <dt className="text-sm text-indigo-200">{key}</dt>
              <dd className="capitalize break-words">{value}</dd>
            </div>
          ))}
        </dl>
        {!supported ? (
          <p>Try Chrome on an HTTPS page or localhost to use your kit.</p>
        ) : permission !== "granted" ? (
          <>
            {permission === "denied" && (
              <p role="alert">
                MIDI access was blocked. Ask an adult to check site permissions,
                then try again.
              </p>
            )}
            {permission === "error" && (
              <p role="alert">
                Couldn’t start MIDI. Check your browser and try again.
              </p>
            )}
            <button
              className="cta"
              disabled={permission === "requesting"}
              onClick={async () => {
                await midi.enable();
                if (
                  midiId &&
                  midi.snapshot().devices.some((device) => device.id === midiId)
                )
                  midi.select(midiId);
              }}
            >
              {permission === "requesting"
                ? "Waiting for permission…"
                : "Enable MIDI"}
            </button>
          </>
        ) : (
          <>
            <label className="block">
              Available MIDI inputs ({devices.length})
              <select
                className="block w-full mt-2 rounded-xl bg-[#0c1029] p-3"
                value={selected?.id ?? ""}
                onChange={(e) => {
                  const id = e.target.value || null;
                  change({ midiId: id });
                  midi.select(id);
                }}
              >
                <option value="">Choose an input</option>
                {connection === "waiting" && selected && (
                  <option disabled value={selected.id}>
                    {selected.name} (disconnected)
                  </option>
                )}
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            {connection === "waiting" ? (
              <p>Plug your kit back in to reconnect.</p>
            ) : (
              !devices.length && <p>Plug in your kit and switch it on.</p>
            )}
            {connection === "failed" && selected && (
              <button className="cta" onClick={() => midi.select(selected.id)}>
                Retry connection
              </button>
            )}
          </>
        )}
        <h3 className="pt-3">Incoming messages</h3>
        <p className="text-sm text-indigo-200">
          Last {limit} messages while Settings is open, newest first.
        </p>
        <div
          className="max-h-80 overflow-auto"
          tabIndex={0}
          aria-label="MIDI history"
        >
          <table className="w-full text-left text-sm whitespace-nowrap tabular-nums">
            <thead className="sticky top-0 bg-[#292f56]">
              <tr>
                {[
                  "Time (ms)",
                  "Device ID",
                  "Message",
                  "Channel",
                  "Note",
                  "Velocity",
                  "CC",
                  "Value",
                ].map((h) => (
                  <th className="p-2" key={h}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {messages.map((m, i) => (
                <tr key={i} className="even:bg-[#202649]">
                  {[
                    m.timestamp,
                    m.deviceId,
                    m.type,
                    m.channel,
                    "note" in m ? m.note : "—",
                    "velocity" in m ? m.velocity : "—",
                    "controller" in m ? m.controller : "—",
                    m.type === "control-change" ? m.value : "—",
                  ].map((v, j) => (
                    <td className="p-2" key={j}>
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {!messages.length && <p className="py-3">No messages yet.</p>}
        </div>
      </div>
    </section>
  );
}
