// Stand-ins for the Google services the Cook Islands review code calls. Worksheets, files and
// settings come from the database. Nothing is saved here: changes are collected, and store.js
// writes them in one transaction after the code finishes.
const pad = (n, w = 2) => String(n).padStart(w, "0");
export function formatDate(d, tz, f) {
  const p = {};
  for (const x of new Intl.DateTimeFormat("en-GB", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(d))) p[x.type] = x.value;
  const m = { yyyy: p.year, MM: p.month, dd: p.day, HH: pad(p.hour), mm: p.minute, ss: p.second };
  return f.replace(/yyyy|MM|dd|HH|mm|ss/g, (k) => m[k]);
}
const enc = new TextEncoder(), dec = new TextDecoder();
export const bytesOf = (v) => typeof v === "string" ? enc.encode(v) : v instanceof Uint8Array ? v : Uint8Array.from(v, (b) => b & 255);
export function toBase64(v) { const b = bytesOf(v); let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); }
export function fromBase64(s) { const t = atob(String(s).replace(/^data:[^,]*,/, "").replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/")), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; }

export class Need extends Error {}

/** data: {tabs:{name:worksheet}, files:{id:{name,mime,content}}, settings:{k:v}, pages:{url:{code,text}}} */
export function makeGoogle(data, hashes) {
  const need = { tabs: new Set(), files: new Set(), pages: new Map() };
  const out = { cells: new Map(), files: new Map(), settings: {}, need };
  const sheets = {};
  const cellText = (v) => v == null ? "" : v instanceof Date ? formatDate(v, "Pacific/Honolulu", "yyyy-MM-dd") : v === true ? "TRUE" : v === false ? "FALSE" : String(v).replace(/^'/, "");

  function sheet(name) {
    if (sheets[name]) return sheets[name];
    const w = data.tabs[name];
    if (w === null) return null;
    if (!w) { need.tabs.add(name); throw new Need("loading " + name); }
    const H = w.head.length, width = Math.max(...w.head.map((r) => r.length)), calc = new Set(w.calc), rows = new Map();
    let last = H;
    w.head.forEach((r, i) => rows.set(i + 1, r.slice()));
    for (const k in w.rows) { rows.set(+k, w.rows[k].slice()); if (+k > last) last = +k; }
    const isNew = (r) => !w.rows[r];
    const get = (r, c) => { const x = rows.get(r); return x && x[c - 1] != null ? x[c - 1] : ""; };
    function set(r, c, v) {
      const t = cellText(v);
      if (w.fixed) { if (get(r, c) === t) return; throw new Error("The " + name + " worksheet is read-only here."); }
      if (r <= H) { if (get(r, c) !== t) throw new Error("The " + name + " column headings cannot be changed here."); return; }
      if (c > width) { if (t === "") return; throw new Error(name + " has no column " + c + "."); }
      if (calc.has(c)) { if (t === "" || isNew(r)) return; throw new Error(name + ": " + w.head[H - 1][c - 1] + " is calculated automatically."); }
      if (!rows.has(r)) { if (t === "") return; rows.set(r, Array(width).fill("")); }
      if (get(r, c) === t) return;
      rows.get(r)[c - 1] = t;
      if (t !== "" && r > last) last = r;
      if (!out.cells.has(name)) out.cells.set(name, new Map());
      const m = out.cells.get(name); if (!m.has(r)) m.set(r, {}); m.get(r)[c] = t;
    }
    const range = (r, c, nr = 1, nc = 1) => {
      const grid = (f) => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => f(r + i, c + j)));
      const formula = (a, b) => a > H && calc.has(b) && !isNew(a) ? "=calculated" : "";
      const R = {
        getValues: () => grid(get), getDisplayValues: () => grid(get), getValue: () => get(r, c), getDisplayValue: () => get(r, c),
        getFormulas: () => grid(formula), getFormulasR1C1: () => grid(() => ""), getFormula: () => formula(r, c),
        setValue: (v) => { set(r, c, v); return R; }, setFormulaR1C1: () => R, setNote: () => R, setNumberFormat: () => R,
        setValues: (vs) => { vs.forEach((x, i) => x.forEach((v, j) => set(r + i, c + j, v))); return R; },
        clearContent: () => { grid((a, b) => set(a, b, "")); return R; },
      };
      return R;
    };
    return sheets[name] = { getName: () => name, getSheetId: () => name, getLastRow: () => last, getLastColumn: () => width, getMaxRows: () => Math.max(last, H) + 1000, getMaxColumns: () => width, getRange: range,
      insertRowsAfter() {}, insertColumnsAfter() {}, setFrozenRows() {}, appendRow: (v) => range(last + 1, 1, 1, v.length).setValues([v]) };
  }
  const book = { getId: () => "supabase", getSheetByName: sheet, insertSheet: (n) => { throw new Error("The " + n + " table is missing."); } };

  const blob = (bytes, mime, name) => { const b = { getBytes: () => bytesOf(bytes), getContentType: () => mime || "application/octet-stream", getName: () => name || "", setName: (n) => { name = n; return b; }, getDataAsString: () => dec.decode(bytesOf(bytes)) }; return b; };
  function file(id) {
    let f = out.files.get(id) || data.files[id];
    if (f === undefined) { need.files.add(id); throw new Need("loading a file"); }
    if (!f) throw new Error("The file is no longer in the database.");
    const change = (x) => { f = { ...f, ...x }; out.files.set(id, f); };
    return { getId: () => id, getName: () => f.name, getMimeType: () => f.mime, getSize: () => f.content.length, getUrl: () => "admin-file:" + id, getBlob: () => blob(f.content, f.mime, f.name), getThumbnail: () => null,
      setContent: (t) => change({ content: bytesOf(t) }), setSharing: () => change({ public: true }), setTrashed() {}, getParents: () => ({ hasNext: () => false }) };
  }
  let made = 0;
  function create(name, mime, bytes) { const id = "cookfile-" + crypto.randomUUID(); made++; out.files.set(id, { name: name || "file", mime: mime || "application/octet-stream", content: bytesOf(bytes), public: false }); return file(id); }
  const folder = { getId: () => "database", getUrl: () => "", createFile: (a, b, c) => typeof a === "string" ? create(a, c, b) : create(a.getName(), a.getContentType(), a.getBytes()), getFoldersByName: () => ({ hasNext: () => false }), createFolder: () => folder };

  const setting = (k) => k in out.settings ? out.settings[k] : k in data.settings ? data.settings[k] : null;
  const cache = { get(k) { try { const v = JSON.parse(setting("cache:" + k)); return v && v.until > Date.now() ? v.v : null; } catch { return null; } }, put(k, v, s) { out.settings["cache:" + k] = JSON.stringify({ v, until: Date.now() + s * 1000 }); }, remove(k) { out.settings["cache:" + k] = "null"; } };
  const page = (url, o = {}) => {
    const p = data.pages[url];
    if (p === undefined) { need.pages.set(url, o.headers || {}); throw new Need("reading a page"); }
    if (!p) throw new Error("The page could not be read.");
    return { getResponseCode: () => p.code, getContentText: () => p.text, getAllHeaders: () => ({}) };
  };
  return { out, services: {
    SpreadsheetApp: { openById: () => book, getActiveSpreadsheet: () => book, flush() {} },
    DriveApp: { getFileById: file, getFolderById: () => folder, createFolder: () => folder, getRootFolder: () => folder, Access: { ANYONE_WITH_LINK: 1 }, Permission: { VIEW: 1 } },
    UrlFetchApp: { fetch: page }, CacheService: { getScriptCache: () => cache }, Logger: { log() {} }, Drive: undefined, DocumentApp: undefined, ScriptApp: undefined,
    MailApp: { sendEmail() { throw new Error("Email is not available here."); } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: setting, setProperty(k, v) { out.settings[k] = String(v); } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) }, // the database holds the real lock
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: (t) => ({ setMimeType: () => ({ text: t }) }) },
    Utilities: { formatDate, getUuid: () => crypto.randomUUID(), base64Encode: toBase64, base64EncodeWebSafe: (v) => toBase64(v).replace(/\+/g, "-").replace(/\//g, "_"), base64Decode: fromBase64, newBlob: blob, sleep() {},
      DigestAlgorithm: { SHA_256: "sha256" }, computeDigest: (_, v) => hashes.sha256(bytesOf(v)), computeHmacSha256Signature: (v, k) => hashes.hmac(bytesOf(v), k) },
  } };
}
