/** Merge ka suggested naam: "0353 Y20 Panel" + "0535 Y33s Panel" => "0353 Y20 Panel / Y33s Panel".
 *  Dusre naam ke shuru ka number (code) hata diya jata hai; jo hissa pehle se maujood ho dobara nahi lagta. */
export function joinNames(keep: string, dup: string): string {
  const a = String(keep || "").trim();
  const parts = String(dup || "").split(/\s*\/\s*/).map((x) => x.trim().replace(/^\d{2,}[\s\-_.]+/, "").trim()).filter(Boolean);
  const have = new Set(a.split(/\s*\/\s*/).map((x) => x.toLowerCase().replace(/\s+/g, " ")));
  const add = parts.filter((x) => !have.has(x.toLowerCase().replace(/\s+/g, " ")));
  return add.length ? `${a} / ${add.join(" / ")}` : a;
}
