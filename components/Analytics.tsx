"use client";

import Script from "next/script";
import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import {
  analyticsAllowed, analyticsId, analyticsPreference, analyticsReadyEvent, setAnalyticsAllowed, subscribeAnalytics,
} from "@/lib/analytics";

function useAnalyticsPreference() {
  return useSyncExternalStore(subscribeAnalytics, analyticsAllowed, () => false);
}

export function AnalyticsSettings() {
  const allowed = useAnalyticsPreference();
  return <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 font-bold">
    <input type="checkbox" checked={allowed} onChange={(event) => setAnalyticsAllowed(event.target.checked)} />
    Allow optional Google Analytics
  </label>;
}

function AnalyticsConsentBanner() {
  const preference = useSyncExternalStore(subscribeAnalytics, analyticsPreference, () => "unavailable" as const);
  if (preference !== "unselected") return null;

  const buttonClass = "min-h-11 flex-1 rounded-xl border px-4 py-2 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ps-accent sm:flex-none";

  return (
    <aside
      aria-labelledby="analytics-consent-title"
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 mx-auto max-w-4xl rounded-2xl border border-ps-border bg-ps-panel p-4 text-foreground shadow-lg [font-family:var(--font-lato),sans-serif] sm:inset-x-6 sm:p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 id="analytics-consent-title" className="text-lg font-bold text-ps-heading">Help improve PlaySafe</h2>
          <p className="mt-1 text-sm leading-relaxed text-ps-muted">
            We use optional Google Analytics to understand how PlaySafe is used and improve the site. You can continue without analytics and change your choice at any time in our{" "}
            <Link href="/privacy#analytics" className="font-bold text-ps-accent underline underline-offset-2">privacy policy</Link>.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0">
          <button type="button" className={`${buttonClass} border-ps-heading bg-ps-panel text-ps-heading hover:bg-ps-chip`} onClick={() => setAnalyticsAllowed(false)}>Decline</button>
          <button type="button" className={`${buttonClass} border-[#563569] bg-white text-[#563569] hover:bg-[#f2e5fa] [[data-theme=dark]_&]:border-white`} onClick={() => setAnalyticsAllowed(true)}>Accept analytics</button>
        </div>
      </div>
    </aside>
  );
}

export default function Analytics() {
  const allowed = useAnalyticsPreference();
  useEffect(() => {
    Object.assign(window, { [`ga-disable-${analyticsId}`]: !allowed });
    if (!allowed) return;
    if (!window.gtag) {
      const queue = window.dataLayer ??= [];
      window.gtag = (...args) => { queue.push(args); };
      window.gtag("js", new Date());
      window.gtag("config", analyticsId, {
        send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
        page_location: window.location.origin + window.location.pathname, page_referrer: "",
      });
    }
    window.dispatchEvent(new Event(analyticsReadyEvent));
  }, [allowed]);
  return <>
    <AnalyticsConsentBanner />
    {allowed && <Script src={`https://www.googletagmanager.com/gtag/js?id=${analyticsId}`} strategy="afterInteractive" />}
  </>;
}
