/** Browser ke Client Hints (Android: phone ka model aur asli version; Windows 10/11). PC ka hardware model browser nahi batata. */
export type Hints = { model?: string; platform?: string; platformVersion?: string };
export function applyHints<T extends { os: string; model: string }>(pu: T, h?: Hints | null): T {
  if (!h || typeof h !== "object") return pu;
  const model = String(h.model || "").trim().slice(0, 60), pv = String(h.platformVersion || "").trim().slice(0, 20), pf = String(h.platform || "").trim();
  const out = { ...pu };
  if (model) out.model = model;
  if (/android/i.test(pf) && pv) out.os = "Android " + pv.split(".")[0];
  else if (/windows/i.test(pf) && pv) out.os = parseInt(pv, 10) >= 13 ? "Windows 11" : "Windows 10";
  return out;
}

/** User-Agent se device / browser / OS (simple, bina library ke). */
export function parseUA(ua: string) {
  const u = ua || "";
  const os = /Windows NT 10/i.test(u) ? "Windows 10/11" : /Windows/i.test(u) ? "Windows" : /Android ([\d.]+)/i.test(u) ? "Android " + (u.match(/Android ([\d.]+)/i)?.[1] || "") : /iPhone|iPad|iPod/i.test(u) ? "iOS" : /Mac OS X/i.test(u) ? "macOS" : /CrOS/i.test(u) ? "ChromeOS" : /Linux/i.test(u) ? "Linux" : "Unknown";
  const browser = /Edg\//i.test(u) ? "Edge" : /OPR\/|Opera/i.test(u) ? "Opera" : /SamsungBrowser/i.test(u) ? "Samsung Browser" : /Firefox\//i.test(u) ? "Firefox" : /Chrome\//i.test(u) ? "Chrome" : /Safari\//i.test(u) ? "Safari" : "Unknown";
  const device = /iPad|Tablet/i.test(u) ? "Tablet" : /Mobi|Android|iPhone/i.test(u) ? "Mobile" : "Computer";
  const model = u.match(/;\s*([^;)]*?)\s+Build\//)?.[1] || "";
  return { os, browser, device, model };
}
