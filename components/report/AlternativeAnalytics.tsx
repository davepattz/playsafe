"use client";
import { useEffect } from "react";
import { track, analyticsReadyEvent, analyticsPreferenceEvent } from "@/lib/analytics";

export default function AlternativeAnalytics({ source, destinations }: { source: number; destinations: number[] }) {
  const key = destinations.join(",");
  useEffect(() => {
    const section = document.getElementById("alternatives");
    if (!section) return;
    let visible = false;
    let sent = false;
    const impression = () => {
      if (visible && !sent) sent = track("game_alternatives_impression", { source_app_id: source, count: key.split(",").length });
    };
    const observer = new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      impression();
    });
    observer.observe(section);
    const click = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-alternative-app-id]") : null;
      if (link) track("game_alternative_clicked", { source_app_id: source, destination_app_id: Number(link.dataset.alternativeAppId), position: Number(link.dataset.alternativePosition) });
    };
    section.addEventListener("click", click);
    window.addEventListener(analyticsReadyEvent, impression);
    window.addEventListener(analyticsPreferenceEvent, impression);
    return () => {
      observer.disconnect();
      section.removeEventListener("click", click);
      window.removeEventListener(analyticsReadyEvent, impression);
      window.removeEventListener(analyticsPreferenceEvent, impression);
    };
  }, [source, key]);
  return null;
}
