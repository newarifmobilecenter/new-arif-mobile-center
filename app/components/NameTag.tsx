import { variantTag } from "@/lib/variant";

/** Product ka naam (lamba ho to ... se kate) + Network/Battery tag jo hamesha poora nazar aaye. */
export default function NameTag({ name, p, max = 420 }: { name: string; p: any; max?: number }) {
  const t = variantTag(p);
  return (
    <span style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0, maxWidth: `min(52vw, ${max}px)` }}>
      <span title={name} style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{name}</span>
      {t && <b style={{ flex: "none", fontSize: "0.85em", color: "#0ea5e9", whiteSpace: "nowrap" }}>[{t}]</b>}
    </span>
  );
}
