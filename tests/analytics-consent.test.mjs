import assert from "node:assert/strict";
import test from "node:test";
import {
  analyticsAllowed,
  analyticsPreference,
  analyticsPreferenceEvent,
  setAnalyticsAllowed,
  track,
} from "../lib/analytics.ts";

test("analytics consent defaults to off, remembers choices and fails closed", () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const values = new Map();
  const events = [];
  let readFails = false;
  let writeFails = false;
  let changes = 0;
  const browser = Object.assign(new EventTarget(), {
    localStorage: {
      getItem(key) {
        if (readFails) throw new Error("Storage blocked");
        return values.get(key) ?? null;
      },
      setItem(key, value) {
        if (writeFails) throw new Error("Storage blocked");
        values.set(key, value);
      },
    },
    gtag(...args) { events.push(args); },
    location: { origin: "https://playsafe.games", pathname: "/blog", search: "?private=value" },
  });
  Object.defineProperty(globalThis, "window", { configurable: true, value: browser });
  browser.addEventListener(analyticsPreferenceEvent, () => { changes++; });

  try {
    assert.equal(analyticsPreference(), "unselected");
    assert.equal(analyticsAllowed(), false);
    assert.equal(track("game_search", { result_count: 1 }), false);
    assert.equal(events.length, 0);

    assert.equal(setAnalyticsAllowed(false), true);
    assert.equal(analyticsPreference(), "declined");
    assert.equal(values.get("playsafe-analytics"), "no");
    assert.equal(track("game_search", { result_count: 1 }), false);

    assert.equal(setAnalyticsAllowed(true), true);
    assert.equal(analyticsPreference(), "accepted");
    assert.equal(values.get("playsafe-analytics"), "yes");
    assert.equal(track("game_search", { result_count: 1 }), true);
    assert.deepEqual(events, [["event", "game_search", {
      result_count: 1, page_location: "https://playsafe.games/blog", page_referrer: "",
    }]]);

    readFails = true;
    assert.equal(analyticsPreference(), "unavailable");
    assert.equal(analyticsAllowed(), false);
    readFails = false;

    writeFails = true;
    assert.equal(setAnalyticsAllowed(false), false);
    assert.equal(analyticsAllowed(), false);
    assert.equal(track("game_search", { result_count: 1 }), false);
    assert.equal(events.length, 1);
    assert.equal(changes, 3);

    writeFails = false;
    assert.equal(setAnalyticsAllowed(false), true);
    assert.equal(analyticsPreference(), "declined");
  } finally {
    if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
    else delete globalThis.window;
  }
});
