/** Notification ki pasand — HAR DEVICE ki apni (browser mein), taake sirf chune hue device par aaye. */
export const KINDS: [string, string, string][] = [
  ["order", "🛒", "Naye online orders"], ["stock", "📦", "Minus / zero stock"], ["reminder", "⏰", "Repair & payment reminders"],
  ["device", "📡", "Naye device ka login"], ["error", "⚠️", "Errors / masail"], ["message", "💬", "Dusre messages"],
];
export type Prefs = { on: boolean; popup: boolean; kinds: Record<string, boolean> };
const KEY = "na-notif-prefs";
export const defaultPrefs = (): Prefs => ({ on: true, popup: false, kinds: Object.fromEntries(KINDS.map(([k]) => [k, true])) });
export function loadPrefs(): Prefs {
  try { const p = JSON.parse(localStorage.getItem(KEY) || "null"); if (p) return { ...defaultPrefs(), ...p, kinds: { ...defaultPrefs().kinds, ...(p.kinds || {}) } }; } catch {}
  return defaultPrefs();
}
export function savePrefs(p: Prefs) { try { localStorage.setItem(KEY, JSON.stringify(p)); window.dispatchEvent(new Event("na-notif-prefs")); } catch {} }
