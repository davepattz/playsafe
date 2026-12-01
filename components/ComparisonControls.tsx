"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { analyticsReadyEvent, track } from "@/lib/analytics";
import { comparisonPath, comparisonSelection, selectComparisonGame } from "@/lib/comparison";
import type { ComparisonSelection } from "@/lib/comparison";
import GameSearch from "./GameSearch";

type Card = { status: "ready"; id: number; title: string; artwork?: string; year?: string; href: string; incomplete: boolean; stale?: string }
  | { status: "busy" | "unavailable" | "error" } | null;
const action = "inline-flex min-h-11 items-center font-bold text-ps-accent underline underline-offset-4";

export default function ComparisonControls({ selection, cards, fromReport, children }: {
  selection: ComparisonSelection; cards: Card[]; fromReport: boolean; children: ReactNode;
}) {
  const [pending, setPending] = useState(false);
  const [editing, setEditing] = useState<[number, number]>();
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const [shareStatus, setShareStatus] = useState("");
  const [manualLink, setManualLink] = useState("");
  const opened = useRef(false);
  const completed = useRef("");
  const [first, second] = selection;
  const bothReady = cards.every((card) => card?.status === "ready");
  const pair = first && second ? { game1: first, game2: second } : null;

  useEffect(() => {
    const restoreControls = (event: PageTransitionEvent) => {
      if (event.persisted) setPending(false);
    };
    window.addEventListener("pageshow", restoreControls);
    return () => window.removeEventListener("pageshow", restoreControls);
  }, []);

  useEffect(() => {
    const previous = document.referrer ? new URL(document.referrer) : null;
    const previousComparison = previous?.origin === window.location.origin && previous.pathname === "/compare";
    const previousPair = previousComparison
      ? comparisonSelection(Object.fromEntries(previous.searchParams)).sort((a, b) => Number(a) - Number(b)).join(",")
      : null;
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (navigation && navigation.type !== "navigate") return;
    const reportEvents = () => {
      if (!previousComparison && !opened.current) opened.current = track("compare_opened", {
        source: fromReport ? "report" : first || second ? "direct" : "navigation",
      });
      if (!bothReady || !first || !second) return;
      const key = [first, second].sort((a, b) => a - b).join(",");
      if (previousPair !== key && completed.current !== key && track("compare_completed", { game1: first, game2: second })) completed.current = key;
    };
    reportEvents();
    window.addEventListener(analyticsReadyEvent, reportEvents);
    return () => window.removeEventListener(analyticsReadyEvent, reportEvents);
  }, [bothReady, first, second, fromReport]);

  function navigate(next: ComparisonSelection) {
    setPending(true);
    // Document requests use the same interactive cache and refresh path as game search.
    window.location.assign(comparisonPath(next, fromReport));
  }

  async function share() {
    if (!pair) return;
    const url = new URL(comparisonPath(selection), window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setManualLink("");
      setShareStatus("Comparison link copied.");
      track("compare_shared", { ...pair, method: "copy" });
    } catch {
      setManualLink(url);
      setShareStatus("Select and copy the address below.");
    }
  }

  return <div className="group space-y-5" data-differences={onlyDifferences} aria-busy={pending}>
    <div className="grid grid-cols-2 gap-2 sm:gap-4">
      {([0, 1] as const).map((slot) => {
        const card = cards[slot];
        const id = selection[slot];
        const changing = editing?.[0] === slot && editing[1] === id;
        return <section key={slot} aria-labelledby={`compare-slot-${slot}`}
          className="min-w-0 space-y-2 rounded-2xl border border-ps-border bg-ps-panel p-2 sm:p-4">
          <h2 id={`compare-slot-${slot}`} className="text-sm font-bold">Game {slot + 1}</h2>
          {card?.status === "ready" && <>
            {card.artwork && <Image src={card.artwork} alt="" width={460} height={215} unoptimized
              referrerPolicy="no-referrer" className="aspect-[460/215] w-full rounded-lg object-cover" />}
            <p className="break-words text-lg font-bold">{card.title}</p>
            <p className="text-sm text-ps-muted">{card.year ?? "Release year unavailable"}</p>
            {card.stale && <p className="text-sm text-ps-warning-text">Outdated Steam information</p>}
            {card.incomplete && <p className="text-sm text-ps-muted">Some Steam sources did not return data.</p>}
            <a href={card.href} className={action}
              onClick={() => track("compare_report_clicked", { steam_app_id: card.id })}>View full report</a>
          </>}
          {card && card.status !== "ready" && <>
            <p className="text-sm text-ps-warning-text">{card.status === "busy" ? "Too many report requests. Try again in a moment." : "This game report could not be loaded."}</p>
            <button type="button" disabled={pending} className={action}
              onClick={() => { setPending(true); window.location.reload(); }}>Try again</button>
          </>}
          {id !== null && <div className="flex flex-wrap gap-x-3 text-sm">
            <button type="button" disabled={pending} className={action} aria-expanded={changing}
              onClick={() => setEditing(changing ? undefined : [slot, id])}>{changing ? "Cancel change" : "Change game"}</button>
            <button type="button" disabled={pending} className={action} onClick={() => navigate(selectComparisonGame(selection, slot, null))}>Remove game</button>
          </div>}
          {(id === null || changing) && <GameSearch key={id ?? "empty"} label={`Search Steam for game ${slot + 1}`}
            excludedAppId={selection[1 - slot] ?? undefined} onSelect={({ appId }) => {
              if (pending || appId === id || appId === selection[1 - slot]) return;
              track("compare_game_selected", { steam_app_id: appId, slot: slot + 1 });
              navigate(selectComparisonGame(selection, slot, appId));
            }} />}
        </section>;
      })}
    </div>
    {pending && <p role="status" className="text-sm text-ps-muted">Loading comparison…</p>}
    {!pair && <p className="text-sm text-ps-muted">{first || second ? "Select a second game to start comparing." : "Select two Steam games to start comparing."}</p>}
    {pair && <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
      <button type="button" disabled={pending} className={action} onClick={() => navigate([pair.game2, pair.game1])}>Swap games</button>
      <button type="button" disabled={pending} className={action} onClick={share}>Copy comparison link</button>
      <label className="inline-flex min-h-11 items-center gap-2 font-bold">
        <input type="checkbox" disabled={!bothReady} checked={onlyDifferences} onChange={(event) => setOnlyDifferences(event.target.checked)} />
        Show differences only
      </label>
      <p className="basis-full" role="status">{shareStatus}</p>
      {manualLink && <input aria-label="Comparison address" readOnly value={manualLink} onFocus={(event) => event.target.select()}
        className="w-full max-w-md rounded border bg-ps-panel p-2" />}
    </div>}
    {children}
  </div>;
}
