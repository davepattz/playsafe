import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { normalizeTheme, resolveTheme, themeBootstrap, themeStorageKey } from "../lib/theme.ts";

test("theme settings default to system and respect explicit choices", () => {
  for (const invalid of [null, undefined, "", "auto", "system", 42]) assert.equal(normalizeTheme(invalid), "system");
  assert.equal(normalizeTheme("light"), "light");
  assert.equal(normalizeTheme("dark"), "dark");
  assert.equal(resolveTheme("system", true), "dark");
  assert.equal(resolveTheme("system", false), "light");
  assert.equal(resolveTheme("light", true), "light");
  assert.equal(resolveTheme("dark", false), "dark");
});

test("pre-paint bootstrap resolves stored and system choices without storage access", () => {
  function bootstrap(stored, prefersDark, storageBlocked = false) {
    const document = { documentElement: { dataset: {} } };
    vm.runInNewContext(themeBootstrap, {
      document,
      localStorage: { getItem(key) {
        assert.equal(key, themeStorageKey);
        if (storageBlocked) throw new Error("Storage blocked");
        return stored;
      } },
      matchMedia: () => ({ matches: prefersDark }),
    });
    return document.documentElement.dataset.theme;
  }
  assert.equal(bootstrap("light", true), "light");
  assert.equal(bootstrap("dark", false), "dark");
  assert.equal(bootstrap("system", true), "dark");
  assert.equal(bootstrap(null, false), "light");
  assert.equal(bootstrap("invalid", true), "dark");
  assert.equal(bootstrap(null, true, true), "dark");
});
