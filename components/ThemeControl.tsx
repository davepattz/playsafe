"use client";

import { useEffect, useSyncExternalStore } from "react";
import { normalizeTheme, resolveTheme, themeChangeEvent, themeStorageKey, type ThemePreference } from "@/lib/theme";

let sessionPreference: ThemePreference | null = null;
const systemQuery = "(prefers-color-scheme: dark)";

function getPreference(): ThemePreference {
  if (sessionPreference !== null) return sessionPreference;
  try { return normalizeTheme(localStorage.getItem(themeStorageKey)); }
  catch { return "system"; }
}

function subscribe(callback: () => void) {
  window.addEventListener(themeChangeEvent, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(themeChangeEvent, callback);
    window.removeEventListener("storage", callback);
  };
}

function apply(preference: ThemePreference) {
  document.documentElement.dataset.theme = resolveTheme(preference, window.matchMedia(systemQuery).matches);
}

function choose(preference: ThemePreference) {
  try {
    localStorage.setItem(themeStorageKey, preference);
    sessionPreference = null;
  } catch { sessionPreference = preference; }
  apply(preference);
  window.dispatchEvent(new Event(themeChangeEvent));
}

export default function ThemeControl() {
  const preference = useSyncExternalStore(subscribe, getPreference, () => "system" as const);

  useEffect(() => {
    const media = window.matchMedia(systemQuery);
    const sync = () => apply(getPreference());
    sync();
    media.addEventListener("change", sync);
    window.addEventListener("storage", sync);
    window.addEventListener(themeChangeEvent, sync);
    return () => {
      media.removeEventListener("change", sync);
      window.removeEventListener("storage", sync);
      window.removeEventListener(themeChangeEvent, sync);
    };
  }, []);

  return <label className="relative inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-ps-accent hover:bg-ps-chip focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ps-accent">
    <svg aria-hidden="true" className="size-5 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {preference === "light" ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></>
        : preference === "dark" ? <path d="M20.9 13.35A9 9 0 0 1 10.65 3.1a9 9 0 1 0 10.25 10.25Z" />
        : <><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8m-4-4v4" /></>}
    </svg>
    <span className="sr-only">Appearance</span>
    <select aria-label="Appearance" title="Appearance" value={preference}
      onChange={(event) => choose(normalizeTheme(event.target.value))}
      className="absolute inset-0 size-full cursor-pointer opacity-0">
      <option value="light">Light</option>
      <option value="dark">Dark</option>
      <option value="system">System</option>
    </select>
  </label>;
}
