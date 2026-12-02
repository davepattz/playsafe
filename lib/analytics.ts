const preferenceKey = "playsafe-analytics";
let sessionOptOut = false;
export const analyticsPreferenceEvent = "playsafe-analytics-preference";
export const analyticsReadyEvent = "playsafe-analytics-ready";
export const analyticsId = "G-QXFD5D8991";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export type AnalyticsPreference = "accepted" | "declined" | "unselected" | "unavailable";

export function analyticsPreference(): AnalyticsPreference {
  if (sessionOptOut) return "declined";
  try {
    const value = window.localStorage.getItem(preferenceKey);
    return value === "yes" ? "accepted" : value === "no" ? "declined" : "unselected";
  } catch {
    return "unavailable";
  }
}

export function analyticsAllowed() {
  return analyticsPreference() === "accepted";
}

export function setAnalyticsAllowed(value: boolean) {
  try {
    window.localStorage.setItem(preferenceKey, value ? "yes" : "no");
    sessionOptOut = false;
    window.dispatchEvent(new Event(analyticsPreferenceEvent));
    return true;
  } catch {
    // Fail closed for this page session if the preference cannot be saved.
    sessionOptOut = true;
    window.dispatchEvent(new Event(analyticsPreferenceEvent));
    return false;
  }
}

export function subscribeAnalytics(callback: () => void) {
  window.addEventListener(analyticsPreferenceEvent, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(analyticsPreferenceEvent, callback);
    window.removeEventListener("storage", callback);
  };
}

type Events = {
  game_alternatives_impression: { source_app_id: number; count: number };
  game_alternative_clicked: { source_app_id: number; destination_app_id: number; position: number };
  compare_opened: { source: "navigation" | "report" | "direct" };
  compare_game_selected: { steam_app_id: number; slot: number };
  compare_completed: { game1: number; game2: number };
  compare_shared: { game1: number; game2: number; method: "copy" };
  compare_report_clicked: { steam_app_id: number };
  game_search: { result_count: number };
  game_select: { steam_app_id: number };
  report_view: { steam_app_id: number };
  report_share: { steam_app_id: number; method: "native" | "copy" };
  steam_store_click: { steam_app_id: number };
  steam_store_clicked: { steam_app_id: number; retailer_name: "Steam"; link_type: "steam_store"; affiliate: false };
  where_to_buy_opened: { steam_app_id: number };
  retailer_link_clicked: { steam_app_id: number; retailer_name: string; link_type: "retailer_search"; affiliate: false };
};

export function track<K extends keyof Events>(event: K, values: Events[K]) {
  if (!analyticsAllowed() || !window.gtag) return false;
  window.gtag("event", event, {
    ...values, page_location: window.location.origin + window.location.pathname, page_referrer: "",
  });
  return true;
}
