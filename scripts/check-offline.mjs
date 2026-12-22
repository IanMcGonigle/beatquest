import { strict as assert } from "node:assert";
import { readFileSync, existsSync } from "node:fs";
import { runInNewContext } from "node:vm";
// Exercise the generated worker with Cache Storage and an offline network double.
const events = {},
  scope = "https://beat.test/beatquest/",
  keys = new Set(["another-app", "beat-quest:" + scope + ":past"]),
  cached = new Map();
const cache = {
  addAll(paths) {
    for (const path of paths) {
      const file =
        "dist/" +
        new URL(path.url).pathname.slice(new URL(scope).pathname.length);
      assert.ok(existsSync(file), path);
      cached.set(new URL(path.url, scope).href, readFileSync(file, "utf8"));
    }
  },
  match(input) {
    return cached.get(
      typeof input === "string" ? new URL(input, scope).href : input.url,
    );
  },
};
const caches = {
  async open(name) {
    keys.add(name);
    return cache;
  },
  async keys() {
    return [...keys];
  },
  delete(k) {
    return keys.delete(k);
  },
};
runInNewContext(readFileSync("dist/sw.js", "utf8"), {
  Request,
  URL,
  self: {
    location: new URL(scope),
    registration: { scope },
    clients: { claim() {} },
    addEventListener(name, fn) {
      events[name] = fn;
    },
  },
  caches,
  fetch() {
    throw Error("Network unavailable");
  },
});
let result;
for (const event of ["install", "activate"]) {
  events[event]({
    waitUntil(p) {
      result = p;
    },
  });
  await result;
}
assert(keys.has("another-app"));
assert.equal(keys.size, 2);
for (const url of [scope + "learn", ...cached.keys()]) {
  events.fetch({
    request: {
      method: "GET",
      url,
      mode: url.endsWith("learn") ? "navigate" : "cors",
    },
    respondWith(p) {
      result = p;
    },
  });
  const body = await result;
  assert.ok(body);
  if (url.endsWith("learn")) assert.match(body, /Beat Quest/);
}
console.log(
  "Simulated offline navigation and",
  cached.size,
  "built resources passed",
);
