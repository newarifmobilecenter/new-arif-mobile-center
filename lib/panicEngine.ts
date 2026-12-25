// iPhone Panic Full analyzer — sirf TEXT parse karta hai, kuch execute nahi karta. Natija "indicator based" hai (qatai faisla nahi).
export type Finding = { id: string; title: string; severity: "high" | "medium" | "low" | "info"; confidence: number; evidence: string[]; component: string; flex: string; board: string; checks: string[]; steps: string[] };
export type Analysis = {
  modelId: string; modelName: string; os: string; bugType: string; time: string; panicHead: string; panickedTask: string;
  indicators: Record<string, boolean | string[]>; missingSensors: string[]; findings: Finding[]; summary: string; level: "high" | "medium" | "low" | "unknown";
};
export type ParseResult = { ok: true; analysis: Analysis } | { ok: false; error: string };

export const MAX_BYTES = 1_500_000;
const MODELS: Record<string, string> = {
  "iPhone7,2": "iPhone 6", "iPhone7,1": "iPhone 6 Plus", "iPhone8,1": "iPhone 6s", "iPhone8,2": "iPhone 6s Plus", "iPhone8,4": "iPhone SE (1st gen)",
  "iPhone9,1": "iPhone 7", "iPhone9,3": "iPhone 7", "iPhone9,2": "iPhone 7 Plus", "iPhone9,4": "iPhone 7 Plus",
  "iPhone10,1": "iPhone 8", "iPhone10,4": "iPhone 8", "iPhone10,2": "iPhone 8 Plus", "iPhone10,5": "iPhone 8 Plus", "iPhone10,3": "iPhone X", "iPhone10,6": "iPhone X",
  "iPhone11,2": "iPhone XS", "iPhone11,4": "iPhone XS Max", "iPhone11,6": "iPhone XS Max", "iPhone11,8": "iPhone XR",
  "iPhone12,1": "iPhone 11", "iPhone12,3": "iPhone 11 Pro", "iPhone12,5": "iPhone 11 Pro Max", "iPhone12,8": "iPhone SE (2nd gen)",
  "iPhone13,1": "iPhone 12 mini", "iPhone13,2": "iPhone 12", "iPhone13,3": "iPhone 12 Pro", "iPhone13,4": "iPhone 12 Pro Max",
  "iPhone14,4": "iPhone 13 mini", "iPhone14,5": "iPhone 13", "iPhone14,2": "iPhone 13 Pro", "iPhone14,3": "iPhone 13 Pro Max", "iPhone14,6": "iPhone SE (3rd gen)",
  "iPhone14,7": "iPhone 14", "iPhone14,8": "iPhone 14 Plus", "iPhone15,2": "iPhone 14 Pro", "iPhone15,3": "iPhone 14 Pro Max",
  "iPhone15,4": "iPhone 15", "iPhone15,5": "iPhone 15 Plus", "iPhone16,1": "iPhone 15 Pro", "iPhone16,2": "iPhone 15 Pro Max",
  "iPhone17,3": "iPhone 16", "iPhone17,4": "iPhone 16 Plus", "iPhone17,1": "iPhone 16 Pro", "iPhone17,2": "iPhone 16 Pro Max",
};

// Missing sensor ka naam -> mumkina hissa. Ye repair community ka aam tajurba hai, har model par 100% nahi; is liye confidence kam/zyada.
const SENSORS: Record<string, { c: number; component: string; flex: string; board: string; checks: string[]; steps: string[] }> = {
  tg0b: { c: 85, component: "Battery (temperature / gauge line)", flex: "Battery aur uska connector / battery flex", board: "Battery connector ki i2c (SDA/SCL) lines, gas gauge", checks: ["Original/known-good battery laga kar dobara test karein", "Battery connector ke pins mein mitti, lag ya jalan dekhein", "Battery connector par i2c lines ki continuity/diode reading check karein"], steps: ["Pehle battery badal kar check karein", "Phir bhi aaye to connector reflow/replace aur i2c line ki repair"] },
  tg0v: { c: 80, component: "Battery (temperature / gauge line)", flex: "Battery aur battery connector", board: "Battery i2c / BMS line", checks: ["Known-good battery se test", "Battery connector aur is ke aas paas ki chhoti parts dekhein"], steps: ["Battery badlein", "Na chale to connector aur board line ki repair"] },
  tcal: { c: 45, component: "Temperature calibration data", flex: "Recently badli hui parts (battery / charging flex / screen)", board: "Agar parts pehle se theek hon to board/NAND calibration", checks: ["Kya haal hi mein battery, dock flex ya screen badli gayi?", "Original ya kharab quality ki part to nahi?"], steps: ["Recent parts dobara check karein", "Evidence mile bina board par kaam shuru na karein"] },
  prs0: { c: 80, component: "Charging port flex (is par barometer sensor Prs0 hota hai)", flex: "Charging port (dock / lightning) flex assembly", board: "Dock flex ka connector aur barometer i2c line", checks: ["Naya/known-good ORIGINAL dock flex laga kar test (kharab aftermarket flex bhi Prs0 missing deta hai)", "Dock flex ke connector (logic board par) mein lag/pani ke nishan", "Dock flex badalne ke baad bhi aaye to connector ki pins aur i2c line check"], steps: ["Dock (charging port) flex replace", "Phir bhi na chale to logic board ka dock connector / barometer line repair"] },
  mic1: { c: 70, component: "Charging port flex (is par bottom mic Mic1 hota hai)", flex: "Charging port (dock) flex jis par mic hai", board: "Mic ki line/ audio codec side", checks: ["Dock flex badal kar test karein"], steps: ["Dock flex replace; na chale to mic line check"] },
  mic2: { c: 65, component: "Top / rear microphone", flex: "Mic ki flex ya earpiece/ sensor flex (model ke mutabiq)", board: "Mic line", checks: ["Mic wali flex badal kar test karein"], steps: ["Flex replace; phir mic line"] },
  mic3: { c: 60, component: "Extra microphone", flex: "Mic wali flex", board: "Mic line", checks: ["Mic flex badal kar test"], steps: ["Flex replace"] },
  als: { c: 55, component: "Ambient light sensor", flex: "Front sensor / earpiece flex", board: "Sensor ki i2c line", checks: ["Front sensor flex badal kar test"], steps: ["Flex replace; phir i2c line"] },
};

const uniq = (a: string[]) => [...new Set(a)];
const mk = (f: Partial<Finding> & Pick<Finding, "id" | "title" | "severity" | "confidence">): Finding => ({ evidence: [], component: "", flex: "", board: "", checks: [], steps: [], ...f });

/** Windows/Notepad ki UTF-16 file bytes se sahi text (BOM dekh kar). Browser aur server dono use kar sakte hain. */
export function decodeBytes(buf: Uint8Array): string {
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) return new TextDecoder("utf-16le").decode(buf.subarray(2));
  if (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff) return new TextDecoder("utf-16be").decode(buf.subarray(2));
  const probe = buf.subarray(0, 400); let z = 0; for (const x of probe) if (x === 0) z++;
  if (probe.length > 8 && z > probe.length / 4) return new TextDecoder(probe[0] === 0 ? "utf-16be" : "utf-16le").decode(buf);
  return new TextDecoder("utf-8").decode(buf);
}

export function analyzePanic(raw: string): ParseResult {
  let text = String(raw ?? "").replace(/^\uFEFF/, "");
  { const h = text.slice(0, 2000); let z = 0; for (let i = 0; i < h.length; i++) if (h.charCodeAt(i) === 0) z++; if (h.length > 8 && z > h.length / 4) text = text.replace(/[\u0000\uFFFD\uFEFF]/g, ""); } // UTF-16 galat decode hui ho to
  if (!text.trim()) return { ok: false, error: "File khali hai." };
  if (text.length > MAX_BYTES) return { ok: false, error: "File bohat bari hai (1.5 MB se zyada). Sirf panic-full file chunein." };
  if (/\u0000/.test(text.slice(0, 2000))) return { ok: false, error: "Ye text file nahi hai. .ips ya .txt panic file chunein." };

  let header: any = null, body: any = null;
  const nl = text.indexOf("\n");
  try { if (nl > 0) { const h = JSON.parse(text.slice(0, nl)); if (h && typeof h === "object") { header = h; try { body = JSON.parse(text.slice(nl + 1)); } catch { body = null; } } } } catch { /* plain */ }
  if (!header) { try { const w = JSON.parse(text); if (w && typeof w === "object") body = w; } catch { /* plain */ } }
  const panicString = String((body && (body.panicString || body.panic_string)) || "") || text;
  const whole = `${panicString}\n${text.length < 400000 ? text : text.slice(0, 400000)}`;

  const bugType = String(header?.bug_type || body?.bug_type || "");
  const looksPanic = /panic/i.test(whole) || bugType === "210" || /missing sensor|watchdog timeout|thermalmonitord/i.test(whole);
  if (!looksPanic) return { ok: false, error: "Ye iPhone panic log nahi lagta. 'panic-full-….ips' file (Settings → Privacy → Analytics Data) upload karein." };

  const modelId = String(body?.product || body?.model || (whole.match(/"product"\s*:\s*"(iPhone\d{1,2},\d{1,2})"/) || [])[1] || (whole.match(/\biPhone\d{1,2},\d{1,2}\b/) || [""])[0] || "");
  const modelName = MODELS[modelId] || "";
  const os = String(header?.os_version || body?.os_version || (whole.match(/iPhone OS [\d.]+(?: \([\w]+\))?/) || [""])[0] || "");
  const time = String(header?.timestamp || body?.date || body?.timestamp || (whole.match(/\b\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}/) || [""])[0] || "");
  const panickedTask = String((whole.match(/Panicked task [^\n\\]{1,120}/i) || [""])[0]);

  // Asli panic sirf "Debugger message" se pehle ka hissa hai; uske baad poora system dump (drivers, process list) hota hai jis mein har naam maujood hota hai.
  const st = Math.max(0, whole.search(/panic\(cpu/i)), en = whole.indexOf("Debugger message", st);
  const hay = whole.slice(st, en > st ? en : st + 4000);
  const ms = [...hay.matchAll(/missing sensor\(s\):?\s*([^\n\\"]{1,120})/gi)].flatMap((m) => m[1].split(/[\s,;]+/)).map((s) => s.replace(/[^A-Za-z0-9_]/g, "")).filter((s) => s.length >= 2 && s.length <= 12);
  const missingSensors = uniq(ms);
  const has = (re: RegExp) => re.test(hay);
  const m1 = (re: RegExp) => (hay.match(re) || [""])[0].slice(0, 140);
  const services = uniq([...hay.matchAll(/no successful checkins from ([A-Za-z0-9_.\-]{2,40})/gi), ...hay.matchAll(/service: ([A-Za-z0-9_.\-]{2,40})(?: \([^)\n]*\))?, no successful checkins/gi)].map((m) => m[1]));
  const ind = {
    missingSensor: missingSensors.length > 0, thermalmonitord: has(/thermalmonitord/i), kernelWatchdog: has(/watchdogd|watchdog timeout/i) && !services.length || has(/no checkins from watchdogd/i),
    userspaceWatchdog: services.length > 0, aop: has(/\bAOP\b.{0,20}(NMI|panic|assert|crash)/i), smc: has(/\bSMC\b.{0,12}(panic|assert)/i), i2c: has(/i2c.{0,30}(timeout|error|fail)|timeout.{0,30}i2c/i),
    cpu: has(/(cpu|kernel) (data|instruction) abort|data abort|instruction abort|cpu\d+ ?: ?(?:panic|halt)/i), nand: has(/\bANS\d?\b|NAND|AppleANS|ans2/i), ram: has(/dram|ecc (error|fault)|bad memory|memory (corrupt|error)/i),
    baseband: has(/baseband|AppleBaseband|bbpmu|CP crash/i), wifi: has(/AppleBCMWLAN|wlan.{0,20}(panic|assert|crash)/i), pmu: has(/SPMI|PMIC|\bPMU\b|AppleARMPMU/i), display: has(/\bDCP\b|AppleCLCD|mipi|dispext|AppleMobileDispH/i),
    charging: has(/tristar|hydra|AppleHPM|Apple(Tigris|Tristar)/i), camera: has(/AppleH\d+CamIn|AppleISP|\bISP\b.{0,15}(panic|timeout)/i), sleepWake: has(/sleep\/?wake (failure|timeout)|wake failure/i),
  };

  const F: Finding[] = [];
  for (const s of missingSensors) {
    let k = SENSORS[s.toLowerCase()];
    if (k && s.toLowerCase() === "prs0") {
      const mm = /^iPhone(\d+),/.exec(modelId); const gen = mm ? Number(mm[1]) : 0;
      if (gen >= 13) k = { ...k, c: 65, flex: "Barometer vent / uski flex (model ke mutabiq alag; dock flex ya auxiliary/sensor board)", component: "Barometer sensor Prs0 — pani ya vent kharab hone se aksar fail hota hai", checks: ["Pani lagne ka history / vent seal dekhein", "Model ke mutabiq barometer wali part badal kar test"], steps: ["Related flex/ auxiliary part replace; phir connector/ line"] };
      else if (gen >= 9 && gen <= 10 && !/^iPhone10,(3|6)$/.test(modelId)) k = { ...k, c: 65, flex: "Dock flex ya board par barometer (7/8 par dono mumkin)", checks: ["Dock flex badal kar test", ...k.checks.slice(1)] };
    }
    if (k) F.push(mk({ id: `sensor-${s}`, title: `Missing sensor: ${s}`, severity: k.c >= 70 ? "high" : "medium", confidence: k.c, evidence: [m1(/missing sensor\(s\):?[^\n\\"]{1,100}/i)], component: k.component, flex: k.flex, board: k.board, checks: k.checks, steps: k.steps }));
    else F.push(mk({ id: `sensor-${s}`, title: `Missing sensor: ${s} (database mein nahi)`, severity: "medium", confidence: 35, evidence: [`missing sensor(s): ${s}`], component: "Is sensor ka naam database mein nahi — model ke schematic/forum mein '" + s + "' search karein", flex: "Sensor se judi flex dekhein", board: "Related i2c / sensor line", checks: ["Sensor ka naam + iPhone model search karein", "Haal hi mein badli parts check karein"], steps: ["Pehle flex/parts badal kar test; phir board line"] }));
  }
  if (ind.thermalmonitord) F.push(mk({ id: "thermalmonitord", title: "thermalmonitord ne check-in nahi kiya", severity: missingSensors.length ? "high" : "medium", confidence: missingSensors.length ? 80 : 45, evidence: [m1(/[^\n\\]{0,50}thermalmonitord[^\n\\]{0,80}/i)], component: missingSensors.length ? "Upar missing sensor wala hissa (thermal sensor reply nahi de raha)" : "Koi thermal sensor jawab nahi de raha (naam log mein nahi)", flex: "Battery / dock / sensor flex", board: "Thermal sensor lines", checks: ["Missing sensor ki list dekhein", "Battery aur dock flex badal kar test"], steps: ["Sensor wale hisse ki repair/replace"] }));
  if (ind.userspaceWatchdog) for (const sv of services) {
    if (/thermalmonitord/i.test(sv) && ind.thermalmonitord) continue;
    const map: Record<string, string> = { wifid: "Wi-Fi/Bluetooth module ya uski line", bluetoothd: "Bluetooth/Wi-Fi module", backboardd: "Zyada tar software / display", springboard: "Zyada tar software", locationd: "GPS/sensor ya software", mediaserverd: "Audio/camera/software", sharingd: "Software" };
    F.push(mk({ id: `svc-${sv}`, title: `Service '${sv}' ne check-in nahi kiya`, severity: "medium", confidence: /wifid|bluetoothd/i.test(sv) ? 60 : 35, evidence: [m1(new RegExp(`no successful checkins from ${sv}[^\\n\\\\]{0,60}`, "i"))], component: map[sv.toLowerCase()] || "Is service se judi cheez ya software", flex: "", board: "", checks: ["Pehle DFU restore (data ke baghair mumkin ho to) karke dekhein", "Restore ke baad bhi wohi aaye to hardware ki taraf jayein"], steps: ["Software rule out karne ke baad related hardware"] }));
  }
  if (ind.kernelWatchdog) F.push(mk({ id: "watchdog", title: "Kernel watchdog timeout", severity: "medium", confidence: 40, evidence: [m1(/[^\n\\]{0,40}watchdog[^\n\\]{0,80}/i)], component: "Software ya hardware dono ho sakte hain", flex: "", board: "Agar restore ke baad bhi aaye to NAND/CPU/power line", checks: ["DFU restore karein", "Restore ke baad bhi panic aaye to NAND, power rails aur current draw check karein"], steps: ["Software rule out karein", "Phir board diagnosis"] }));
  if (ind.aop) F.push(mk({ id: "aop", title: "AOP (Always-On Processor) panic", severity: "high", confidence: 55, evidence: [m1(/[^\n\\]{0,40}\bAOP\b[^\n\\]{0,80}/i)], component: "AOP se judi sensor/ i2c line (gyro, barometer, mic, etc.)", flex: "Sensors wali flex", board: "AOP i2c/ sensor lines", checks: ["Missing sensor ho to uski repair pehle", "Sab flex nikal kar boot test (minimal parts)"], steps: ["Parts ek ek karke laga kar faulty line dhoondein"] }));
  if (ind.smc) F.push(mk({ id: "smc", title: "SMC panic", severity: "high", confidence: 50, evidence: [m1(/[^\n\\]{0,30}\bSMC\b[^\n\\]{0,80}/i)], component: "Power / charging / sensor related", flex: "Battery aur dock flex", board: "Power management / charging IC area", checks: ["Battery aur dock flex badal kar test", "Current draw (DC supply) dekhein"], steps: ["Flex replace; phir power IC area"] }));
  if (ind.i2c) F.push(mk({ id: "i2c", title: "i2c timeout/error", severity: "high", confidence: 55, evidence: [m1(/[^\n\\]{0,40}i2c[^\n\\]{0,80}/i)], component: "Kisi i2c wali chip/ sensor ka jawab na dena", flex: "Jo flex i2c line use karti hain (battery, dock, sensor)", board: "Is i2c bus ki lines/ pull-up", checks: ["Bus ka number log se dekh kar related parts pehchanein", "Flex alag alag nikal kar test"], steps: ["Faulty device/line alag karke repair"] }));
  if (ind.nand) F.push(mk({ id: "nand", title: "NAND / ANS indicator", severity: "medium", confidence: 40, evidence: [m1(/[^\n\\]{0,40}(ANS\d?|NAND)[^\n\\]{0,80}/i)], component: "NAND (storage) ya uska controller", flex: "", board: "NAND aur power line", checks: ["DFU restore error (jaise 4013/4014) ka matlab dekhein", "Restore ho jaye aur panic na aaye to hardware nahi tha"], steps: ["Restore fail ho to NAND ki taraf; evidence ke baghair replace na karein"] }));
  if (ind.ram) F.push(mk({ id: "ram", title: "RAM/DRAM ya memory error indicator", severity: "medium", confidence: 35, evidence: [m1(/[^\n\\]{0,40}(dram|ecc|bad memory|memory (corrupt|error))[^\n\\]{0,60}/i)], component: "Memory (CPU ke upar RAM) ya CPU solder joints", flex: "", board: "CPU/RAM area", checks: ["Pehle software rule out", "Pichli drop/ pani ke nishan"], steps: ["Evidence pakka hone par hi reball/ replace"] }));
  if (ind.cpu) F.push(mk({ id: "cpu", title: "CPU/Kernel abort indicator", severity: "medium", confidence: 35, evidence: [m1(/[^\n\\]{0,40}(data abort|instruction abort)[^\n\\]{0,80}/i)], component: "CPU, RAM ya NAND — ya software", flex: "", board: "CPU/RAM/NAND", checks: ["DFU restore", "Abort har bar same address/ task par aata hai ya nahi"], steps: ["Software rule out; CPU replacement bilkul aakhri qadam"] }));
  if (ind.baseband) F.push(mk({ id: "baseband", title: "Baseband indicator", severity: "medium", confidence: 50, evidence: [m1(/[^\n\\]{0,40}baseband[^\n\\]{0,80}/i)], component: "Baseband / modem section", flex: "Antenna aur SIM related flex", board: "Baseband power (PMU) aur modem area", checks: ["SIM tray aur SIM ke bina test", "Baseband ke aas paas pani ke nishan"], steps: ["Baseband power line check; phir modem section"] }));
  if (ind.wifi && !services.some((s) => /wifid/i.test(s))) F.push(mk({ id: "wifi", title: "Wi-Fi / Bluetooth indicator", severity: "low", confidence: 40, evidence: [m1(/[^\n\\]{0,40}(AppleBCMWLAN|wlan|wifid)[^\n\\]{0,60}/i)], component: "Wi-Fi/BT module", flex: "", board: "Wi-Fi module ki power aur lines", checks: ["Wi-Fi band karke test"], steps: ["Module line check"] }));
  if (ind.pmu) F.push(mk({ id: "pmu", title: "PMU / SPMI (power management) indicator", severity: "medium", confidence: 40, evidence: [m1(/[^\n\\]{0,40}(SPMI|PMIC|PMU)[^\n\\]{0,60}/i)], component: "Power management IC ya us se judi line", flex: "", board: "PMU aur power rails", checks: ["DC supply par current dekhein", "Rails ki voltage reading"], steps: ["Short wali rail dhoondein"] }));
  if (ind.display) F.push(mk({ id: "display", title: "Display (DCP / panel) indicator", severity: "medium", confidence: 50, evidence: [m1(/[^\n\\]{0,40}(DCP|AppleCLCD|mipi)[^\n\\]{0,60}/i)], component: "Display/ screen ya uska connector", flex: "Screen ya display flex", board: "Display connector / power", checks: ["Known-good screen laga kar test"], steps: ["Screen badlein; phir display connector/ power line"] }));
  if (ind.charging) F.push(mk({ id: "charging", title: "Charging IC (Tristar/Hydra/USB) indicator", severity: "medium", confidence: 50, evidence: [m1(/[^\n\\]{0,40}(tristar|hydra|AppleHPM)[^\n\\]{0,60}/i)], component: "Charging port IC", flex: "Dock/ charging flex", board: "USB/charging IC area", checks: ["Dock flex badal kar test", "Charge karne par panic aata hai ya nahi"], steps: ["Dock flex; phir charging IC"] }));
  if (ind.camera) F.push(mk({ id: "camera", title: "Camera / ISP indicator", severity: "low", confidence: 45, evidence: [m1(/[^\n\\]{0,40}(CamIn|ISP)[^\n\\]{0,60}/i)], component: "Camera module", flex: "Camera flex", board: "Camera power line", checks: ["Camera nikal kar boot test"], steps: ["Camera badlein; phir line check"] }));
  if (ind.sleepWake) F.push(mk({ id: "sleepwake", title: "Sleep/Wake failure", severity: "medium", confidence: 40, evidence: [m1(/[^\n\\]{0,40}sleep\/?wake[^\n\\]{0,60}/i)], component: "Koi device wake-up nahi hua (sensor/ flex/ power)", flex: "Battery, dock aur sensor flex", board: "Power/ wake lines", checks: ["Parts ek ek karke nikal kar test"], steps: ["Faulty device alag karein"] }));

  F.sort((a, b) => b.confidence - a.confidence);
  const top = F[0];
  const level: Analysis["level"] = !top ? "unknown" : top.confidence >= 70 ? "high" : top.confidence >= 45 ? "medium" : "low";
  const summary = top
    ? `${modelName || modelId || "iPhone"}: sab se mazboot indicator — ${top.title}. Sab se mumkin hissa: ${top.component}. Confidence ${top.confidence}% (indicator-based, qatai nahi).`
    : `${modelName || modelId || "iPhone"}: koi saaf hardware indicator nahi mila. DFU restore karke dobara check karein, aur further diagnosis zaroori hai.`;
  return { ok: true, analysis: { modelId, modelName, os, bugType, time, panicHead: panicString.slice(0, 400), panickedTask, indicators: { ...ind, services }, missingSensors, findings: F, summary, level } };
}
