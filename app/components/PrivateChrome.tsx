"use client";
// POS ke login wale hisse (top bar, auto backup, reminders) public /store page par nahi chalne chahiye.
import { usePathname } from "next/navigation";
import AuthNavigation from "./AuthNavigation";
import AutoBackup from "./AutoBackup";
import NegativeStockReminder from "./NegativeStockReminder";
import AutoPrintJobs from "./AutoPrintJobs";

export default function PrivateChrome() {
  const p = usePathname() || "";
  if (p === "/store" || p.startsWith("/store/")) return null;
  return <><AuthNavigation /><AutoBackup /><NegativeStockReminder /><AutoPrintJobs /></>;
}
