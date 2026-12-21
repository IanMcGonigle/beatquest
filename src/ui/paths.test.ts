import { expect, it } from "vitest";
import { routePath } from "./paths";
it("resolves root hosting and GitHub Pages directory indexes", () => {
  for (const base of ["/", "/beatquest/"]) {
    expect(routePath(base, base)).toBe("/");
    expect(routePath(base + "settings/", base)).toBe("/settings");
    expect(routePath(base + "free-play", base)).toBe("/free-play");
  }
  expect(routePath("/elsewhere", "/beatquest/")).toBeNull();
});
