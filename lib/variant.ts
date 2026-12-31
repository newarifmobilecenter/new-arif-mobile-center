/** Product ka optional Network (3G/4G/5G/4G+5G) aur Battery tag — list/search mein naam ke saath dikhane ke liye. */
export const NETWORK_DEFAULTS = ["3G", "4G", "5G", "4G+5G"];
export const variantTag = (p: any) =>
  [String(p?.network ?? "").trim(), String(p?.battery ?? "").trim()].filter(Boolean).join(" · ");
