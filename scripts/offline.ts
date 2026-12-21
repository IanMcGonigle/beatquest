import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

export function buildWorker() {
  const template = readFileSync("scripts/worker.js", "utf8");
  const files = [
    "index.html",
    "manifest.webmanifest",
    "octo.svg",
    "icon-192.png",
    "icon-512.png",
    ...readdirSync("dist/assets")
      .filter((name) => /\.(js|css)$/.test(name))
      .sort()
      .map((name) => "assets/" + name),
  ];
  const hash = createHash("sha256").update(template);
  for (const file of files)
    hash.update(file).update(readFileSync("dist/" + file));
  writeFileSync(
    "dist/sw.js",
    template
      .replace("__FILES__", JSON.stringify(files))
      .replace("__REVISION__", hash.digest("hex")),
  );
}
