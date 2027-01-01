/** Product ke naam mein likhe "4g / 5g / 4g+5g" ko Network field mein bhejna aur naam se hata dena.
 *  Rules Settings -> Network Variants se badal sakte hain (keyword -> Network). */
export const NETWORK_RULES_TYPE = "networkRules";
export type NetRule = { keyword: string; network: string };
export const DEFAULT_NET_RULES: NetRule[] = [
  { keyword: "4g+5g", network: "4G+5G" }, { keyword: "4g 5g", network: "4G+5G" },
  { keyword: "5g", network: "5G" }, { keyword: "4g", network: "4G" }, { keyword: "3g", network: "3G" },
];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

export function detectNetwork(name: string, rules: NetRule[] = DEFAULT_NET_RULES): { network: string; name: string } | null {
  const list = [...rules].filter((r) => r.keyword.trim() && r.network.trim()).sort((a, b) => b.keyword.length - a.keyword.length);
  for (const r of list) {
    const kwp = esc(r.keyword.trim()).replace(/\\\s/g, "\\s+");
    const par = new RegExp(`\\s*\\(\\s*${kwp}\\s*\\)`, "i");
    if (par.test(name)) return { network: r.network.trim(), name: cap(name.replace(par, "").replace(/\s{2,}/g, " ").trim()) };
    const re = new RegExp(`(^|[\\s(/\\-])${esc(r.keyword.trim()).replace(/\\\s/g, "\\s+")}(?=$|[\\s)/\\-,])`, "i");
    if (!re.test(name)) continue;
    const cleaned = name.replace(re, (_m, pre) => (pre === "(" ? "" : pre === "/" || pre === "-" ? pre : " ")).replace(/\(\s*\)/g, "").replace(/\s{2,}/g, " ").replace(/\s+([/)])/g, "$1").trim();
    return { network: r.network.trim(), name: cap(cleaned) };
  }
  return null;
}
