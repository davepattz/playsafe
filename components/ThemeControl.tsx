"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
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

  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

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

  const options: { value: ThemePreference; label: string; icon: React.ReactNode }[] = [
    { value: "light", label: "Light", icon: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></> },
    { value: "dark", label: "Dark", icon: <path d="M20.9 13.35A9 9 0 0 1 10.65 3.1a9 9 0 1 0 10.25 10.25Z" /> },
    { value: "system", label: "System", icon: <><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8m-4-4v4" /></> },
  ];

  return <div ref={container} className="relative shrink-0"
    onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
    <button ref={trigger} type="button" aria-label="More options" aria-expanded={open} aria-controls={panelId}
      title="More options" onClick={() => setOpen((value) => !value)}
      className="inline-flex size-11 items-center justify-center rounded-xl text-ps-accent hover:bg-ps-chip focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ps-accent">
      <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" fill="currentColor">
        <circle cx="12" cy="5" r="1.75" /><circle cx="12" cy="12" r="1.75" /><circle cx="12" cy="19" r="1.75" />
      </svg>
    </button>
    <div id={panelId} hidden={!open}
      className="absolute right-0 top-full z-40 mt-1 w-44 rounded-xl border border-ps-border bg-ps-panel p-2 text-foreground shadow-lg">
      <p className="px-3 py-2 text-xs font-bold text-ps-muted">Appearance</p>
      <div role="group" aria-label="Appearance">
        {options.map(({ value, label, icon }) => <button key={value} type="button"
          aria-pressed={preference === value} onClick={() => {
            choose(value);
            setOpen(false);
            trigger.current?.focus();
          }}
          className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm hover:bg-ps-chip focus-visible:outline-2 focus-visible:outline-ps-accent aria-pressed:bg-ps-chip aria-pressed:font-bold">
          <svg aria-hidden="true" className="size-4 shrink-0 text-ps-accent" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{icon}</svg>
          <span className="flex-1">{label}</span>
          {preference === value && <svg aria-hidden="true" className="size-4 text-ps-accent" viewBox="0 0 24 24"
            fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6" /></svg>}
        </button>)}
      </div>
    </div>
  </div>;
}
