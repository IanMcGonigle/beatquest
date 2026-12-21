import { useState } from "react";
import { backup, restore, reset } from "../../persistence/config";
import { currentPreferences } from "../../persistence/preferences";
export function Backup() {
  const [error, setError] = useState("");
  function download() {
    try {
      const url = URL.createObjectURL(
        new Blob([backup(currentPreferences())], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "beat-quest.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setError("");
    } catch {
      setError("Could not export settings. Check browser storage.");
    }
  }
  async function apply(file?: File) {
    try {
      if (file) {
        if (file.size > 2_000_000) throw Error();
        const json = await file.text();
        if (!confirm("Replace your settings and drum maps with this backup?"))
          return;
        restore(json);
      } else {
        if (
          !confirm(
            "Reset all Beat Quest settings and drum maps on this browser?",
          )
        )
          return;
        reset();
      }
      location.reload();
    } catch {
      setError(
        "Could not apply settings. Check the backup file and browser storage.",
      );
    }
  }
  return (
    <section className="setup pb-10 space-y-4">
      <h2>Settings backup</h2>
      <p>
        Backups include device IDs and drum maps. Importing or resetting
        replaces your settings and reloads Beat Quest.
      </p>
      <button onClick={download}>Export settings</button>
      <label className="block">
        Import settings
        <input
          type="file"
          className="block max-w-full"
          accept=".json,application/json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void apply(file);
          }}
        />
      </label>
      <button onClick={() => void apply()}>Reset settings</button>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
