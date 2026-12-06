/** User-Agent se device / browser / OS (simple, bina library ke). */
export function parseUA(ua: string) {
  const u = ua || "";
  const os = /Windows NT 10/i.test(u) ? "Windows 10/11" : /Windows/i.test(u) ? "Windows" : /Android ([\d.]+)/i.test(u) ? "Android " + (u.match(/Android ([\d.]+)/i)?.[1] || "") : /iPhone|iPad|iPod/i.test(u) ? "iOS" : /Mac OS X/i.test(u) ? "macOS" : /CrOS/i.test(u) ? "ChromeOS" : /Linux/i.test(u) ? "Linux" : "Unknown";
  const browser = /Edg\//i.test(u) ? "Edge" : /OPR\/|Opera/i.test(u) ? "Opera" : /SamsungBrowser/i.test(u) ? "Samsung Browser" : /Firefox\//i.test(u) ? "Firefox" : /Chrome\//i.test(u) ? "Chrome" : /Safari\//i.test(u) ? "Safari" : "Unknown";
  const device = /iPad|Tablet/i.test(u) ? "Tablet" : /Mobi|Android|iPhone/i.test(u) ? "Mobile" : "Computer";
  const model = u.match(/;\s*([^;)]*?)\s+Build\//)?.[1] || "";
  return { os, browser, device, model };
}
