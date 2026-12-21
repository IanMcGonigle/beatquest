import { copyFileSync, mkdirSync } from "node:fs";
// GitHub Pages serves directory indexes on direct visits and refreshes.
for (const route of ["free-play", "settings"]) {
  mkdirSync("dist/" + route, { recursive: true });
  copyFileSync("dist/index.html", "dist/" + route + "/index.html");
}
