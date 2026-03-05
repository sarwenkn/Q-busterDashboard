
const UNPRODUCTIVE_STATUSES = ["halfway_call", "silence_call", "unknown", "non_related"];
const KNOWN_STATUSES = ["completed", ...UNPRODUCTIVE_STATUSES];

const BOT_LANGUAGE_BY_KEY = {
  "bot 001": "English",
  "bot 003": "English",
  "bot 002": "Malay",
  "bot 004": "Malay"
};

const BOT_SCHEDULE_BY_KEY = {
  "bot 001": "Before 6pm",
  "bot 002": "Before 6pm",
  "bot 003": "After 6pm",
  "bot 004": "After 6pm"
};

const AppState = {
  allRows: [],
  filteredRows: [],
  anomalies: [],
  filterOptions: {},
  charts: {},
  metrics: null,
  insights: [],
  drawer: { open: false, type: null, payload: null },
  filters: {
    startDate: "",
    endDate: "",
    category: [],
    subCategory: [],
    sentiment: [],
    botId: [],
    botLanguage: [],
    botSchedule: [],
    status: [],
    productivity: [],
    ticketOnly: false,
    callbackOnly: false,
    anomalyOnly: false,
    search: ""
  },
  sort: { key: "createdAtTs", dir: "desc" },
  pagination: { page: 1, pageSize: 25 },
  selectedRow: null,
  theme: "light",
  categoryDrill: { mode: "category", category: "" }
  ,
  fullscreenChart: {
    sourceCanvasId: "",
    chart: null,
    zoomScale: 1,
    baseWidth: 0,
    baseHeight: 0,
    drag: { active: false, startX: 0, startY: 0, dx: 0, dy: 0 }
  }
};

const DOM = {
  body: document.body,
  fetchBtn: document.getElementById("fetchBtn"),
  fileInput: document.getElementById("fileInput"),
  exportInsightsBtn: document.getElementById("exportInsightsBtn"),
  exportRowsBtn: document.getElementById("exportRowsBtn"),
  resetFiltersBtn: document.getElementById("resetFiltersBtn"),
  themeToggleBtn: document.getElementById("themeToggleBtn"),
  filterDetails: document.getElementById("filterDetails"),
  dataStatus: document.getElementById("dataStatus"),
  chipLoaded: document.getElementById("chipLoaded"),
  chipFiltered: document.getElementById("chipFiltered"),
  chipRange: document.getElementById("chipRange"),
  loadMessage: document.getElementById("loadMessage"),

  startDate: document.getElementById("startDate"),
  endDate: document.getElementById("endDate"),
  categoryFilter: document.getElementById("categoryFilter"),
  subCategoryFilter: document.getElementById("subCategoryFilter"),
  botFilter: document.getElementById("botFilter"),
  botLanguageFilter: document.getElementById("botLanguageFilter"),
  botScheduleFilter: document.getElementById("botScheduleFilter"),
  statusFilter: document.getElementById("statusFilter"),
  productivityFilter: document.getElementById("productivityFilter"),
  sentimentFilter: document.getElementById("sentimentFilter"),
  searchInput: document.getElementById("searchInput"),
  ticketOnlyToggle: document.getElementById("ticketOnlyToggle"),
  callbackOnlyToggle: document.getElementById("callbackOnlyToggle"),
  anomalyOnlyToggle: document.getElementById("anomalyOnlyToggle"),
  activeFilterPills: document.getElementById("activeFilterPills"),

  kpiGrid: document.getElementById("kpiGrid"),
  categoryChartTitle: document.getElementById("categoryChartTitle"),
  categoryDrillBackBtn: document.getElementById("categoryDrillBackBtn"),
  insightGroups: document.getElementById("insightGroups"),
  driversBody: document.getElementById("driversBody"),
  anomalySummary: document.getElementById("anomalySummary"),
  anomalyList: document.getElementById("anomalyList"),

  recordCount: document.getElementById("recordCount"),
  pageSize: document.getElementById("pageSize"),
  pageInfo: document.getElementById("pageInfo"),
  prevPageBtn: document.getElementById("prevPageBtn"),
  nextPageBtn: document.getElementById("nextPageBtn"),
  recordsBody: document.getElementById("recordsBody"),
  recordsEmpty: document.getElementById("recordsEmpty"),

  drawerOverlay: document.getElementById("drawerOverlay"),
  storyDrawer: document.getElementById("storyDrawer"),
  drawerType: document.getElementById("drawerType"),
  drawerTitle: document.getElementById("drawerTitle"),
  drawerBody: document.getElementById("drawerBody"),
  closeDrawerBtn: document.getElementById("closeDrawerBtn"),
  chartFullscreenOverlay: document.getElementById("chartFullscreenOverlay"),
  chartFullscreenPanel: document.getElementById("chartFullscreenPanel"),
  chartFullscreenDragHandle: document.getElementById("chartFullscreenDragHandle"),
  fsTitle: document.getElementById("fsTitle"),
  fsBody: document.getElementById("fsBody"),
  fsChartCanvas: document.getElementById("fsChartCanvas"),
  fsCategoryBackBtn: document.getElementById("fsCategoryBackBtn"),
  fsZoomInBtn: document.getElementById("fsZoomInBtn"),
  fsZoomOutBtn: document.getElementById("fsZoomOutBtn"),
  fsZoomResetBtn: document.getElementById("fsZoomResetBtn"),
  fsCloseBtn: document.getElementById("fsCloseBtn")
};

function debounce(fn, wait = 200) {
  let t = null;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function safeRate(numerator, denominator) {
  return denominator ? numerator / denominator : 0;
}

function pct(value, total) {
  return `${(safeRate(value, total) * 100).toFixed(1)}%`;
}

function fmtDate(dateObj) {
  return dateObj && !Number.isNaN(dateObj.getTime()) ? dateObj.toLocaleString() : "-";
}

function toDateInputValue(d) {
  if (!d || Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function parseBool(v) {
  const s = String(v ?? "").trim().toLowerCase();
  if (["t", "true", "1", "yes", "y"].includes(s)) return true;
  if (["f", "false", "0", "no", "n"].includes(s)) return false;
  return false;
}

function parseDateSmart(raw) {
  const input = String(raw ?? "").trim();
  if (!input) return null;

  const cleaned = input
    .replace(/(\d{1,2}:\d{2}:\d{2})\..*$/, "$1")
    .replace(/(\d{1,2}\/\d{1,2}\/\d{2,4}\s+\d{1,2}:\d{2}:\d{2}).*$/, "$1")
    .trim();

  const native = new Date(cleaned);
  if (!Number.isNaN(native.getTime())) return native;

  const m = cleaned.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) return null;

  let a = Number(m[1]);
  let b = Number(m[2]);
  let y = Number(m[3]);
  const hh = Number(m[4] ?? 0);
  const mm = Number(m[5] ?? 0);
  const ss = Number(m[6] ?? 0);
  if ([a, b, y, hh, mm, ss].some(Number.isNaN)) return null;

  let day;
  let month;
  if (a > 12) {
    day = a;
    month = b;
  } else {
    month = a;
    day = b;
  }

  if (y < 100) y += 2000;
  const parsed = new Date(y, month - 1, day, hh, mm, ss);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseCSV(text) {
  const src = String(text ?? "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    const next = src[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  row.push(field);
  if (row.length > 1 || row[0] !== "") rows.push(row);
  if (!rows.length) return [];

  rows[0][0] = rows[0][0].replace(/^\uFEFF/, "");
  const headers = rows[0].map((h) => String(h ?? "").trim());
  const out = [];

  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    if (r.every((cell) => String(cell ?? "").trim() === "")) continue;
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = r[idx] ?? "";
    });
    out.push(obj);
  }

  return out;
}

function toCSV(rows) {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  const escapeCell = (v) => {
    const str = String(v ?? "");
    if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };
  const lines = [headers.join(",")];
  rows.forEach((r) => {
    lines.push(headers.map((h) => escapeCell(r[h])).join(","));
  });
  return lines.join("\n");
}

function downloadText(filename, content, contentType = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: contentType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function canonicalBotIdKey(raw) {
  const source = String(raw ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  if (!source) return "";
  const m = source.match(/^bot\s*0*(\d{1,4})$/);
  if (!m) return source;
  return `bot ${String(Number(m[1])).padStart(3, "0")}`;
}

function normalizeStatusKey(raw) {
  return String(raw ?? "").trim().toLowerCase();
}

function deriveProductivity(statusKey) {
  if (!statusKey) return "Other";
  if (statusKey === "completed") return "Productive";
  if (UNPRODUCTIVE_STATUSES.includes(statusKey)) return "Unproductive";
  return "Other";
}

function detectAnomalies(r) {
  const out = [];
  if (r.ticket_error.trim()) out.push({ type: "ticket_error", message: "ticket_error is non-empty" });
  if (r.ticketCreatedBool && !r.ticket_id.trim()) out.push({ type: "ticket_missing_id", message: "ticket_created true but ticket_id missing" });
  if (r.calledBackBool && !r.calledBackAtDate) out.push({ type: "callback_missing_timestamp", message: "called_back true but called_back_at missing" });
  if (!r.transcript.trim()) out.push({ type: "transcript_missing", message: "transcript missing" });
  if (!r.createdAtDate) out.push({ type: "created_invalid", message: "created_at invalid/missing" });
  if (!r.statusKey || r.status === "(missing)") out.push({ type: "status_missing", message: "status empty or (missing)" });
  if (r.statusKey && !KNOWN_STATUSES.includes(r.statusKey)) out.push({ type: "status_unexpected", message: "status unexpected" });
  if (r.bot_language === "(unknown)" || r.bot_schedule === "(unknown)") out.push({ type: "bot_unmapped", message: "bot_id unmapped" });
  return out;
}

function normalizeRow(row, index) {
  const priorityNum = Number(String(row.priority ?? "").trim());
  const rawBot = String(row.bot_id ?? "").trim();
  const botKey = canonicalBotIdKey(rawBot);
  const statusRaw = String(row.status ?? "").trim();
  const statusKey = normalizeStatusKey(statusRaw);
  const productivity = deriveProductivity(statusKey);

  const r = {
    _idx: index,
    id: String(row.id ?? ""),
    agent_name: String(row.agent_name ?? ""),
    phone_number: String(row.phone_number ?? ""),
    enquiry: String(row.enquiry ?? ""),
    category: String(row.category ?? "").trim() || "(missing)",
    urgency: String(row.urgency ?? "").trim(),
    sentiment: String(row.sentiment ?? "").trim() || "(missing)",
    sub_category: String(row.sub_category ?? "").trim() || "(missing)",
    priorityRaw: String(row.priority ?? "").trim(),
    priorityNum: Number.isNaN(priorityNum) ? null : priorityNum,
    conversation_id: String(row.conversation_id ?? "").trim(),
    ticket_id: String(row.ticket_id ?? "").trim(),
    ticket_created: String(row.ticket_created ?? ""),
    ticket_error: String(row.ticket_error ?? ""),
    transcript: String(row.transcript ?? ""),
    called_back: String(row.called_back ?? ""),
    called_back_at: String(row.called_back_at ?? ""),
    created_at: String(row.created_at ?? ""),
    updated_at: String(row.updated_at ?? ""),
    bot_id: rawBot || "(missing)",
    normalizedBotIdKey: botKey || "(unknown)",
    bot_language: BOT_LANGUAGE_BY_KEY[botKey] || "(unknown)",
    bot_schedule: BOT_SCHEDULE_BY_KEY[botKey] || "(unknown)",
    status: statusRaw || "(missing)",
    statusKey,
    productivity,
    isProductive: productivity === "Productive"
  };

  r.ticketCreatedBool = parseBool(r.ticket_created);
  r.calledBackBool = parseBool(r.called_back);
  r.createdAtDate = parseDateSmart(r.created_at);
  r.updatedAtDate = parseDateSmart(r.updated_at);
  r.calledBackAtDate = parseDateSmart(r.called_back_at);
  r.createdAtTs = r.createdAtDate ? r.createdAtDate.getTime() : Number.NEGATIVE_INFINITY;
  r.updatedAtTs = r.updatedAtDate ? r.updatedAtDate.getTime() : Number.NEGATIVE_INFINITY;
  r.calledBackAtTs = r.calledBackAtDate ? r.calledBackAtDate.getTime() : Number.NEGATIVE_INFINITY;
  r.anomalyObjects = detectAnomalies(r);
  r.anomalies = r.anomalyObjects.map((x) => x.message);
  r.anomalyTypes = r.anomalyObjects.map((x) => x.type);
  r.isAnomaly = r.anomalyObjects.length > 0;

  r.searchBlob = [
    r.id,
    r.ticket_id,
    r.conversation_id,
    r.phone_number,
    r.category,
    r.sub_category,
    r.sentiment,
    r.status,
    r.bot_id,
    r.bot_language,
    r.bot_schedule,
    r.productivity,
    r.enquiry,
    r.transcript
  ].join(" ").toLowerCase();

  return r;
}

function validateHeaders(rows) {
  if (!rows.length) return { ok: false, missing: ["all headers"] };
  const required = [
    "id", "agent_name", "phone_number", "enquiry", "category", "urgency", "sentiment", "sub_category", "priority",
    "conversation_id", "ticket_id", "ticket_created", "ticket_error", "transcript", "called_back", "called_back_at",
    "created_at", "updated_at", "bot_id", "status"
  ];
  const sample = rows[0];
  const missing = required.filter((k) => !(k in sample));
  return { ok: missing.length === 0, missing };
}
function countBy(rows, key) {
  const map = new Map();
  rows.forEach((r) => {
    const k = String(r[key] ?? "(missing)");
    map.set(k, (map.get(k) ?? 0) + 1);
  });
  return map;
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function startOfWeek(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  const diff = (day + 6) % 7;
  d.setDate(d.getDate() - diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function keyForDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function movingAverage(values, windowSize = 7) {
  const out = [];
  for (let i = 0; i < values.length; i += 1) {
    let sum = 0;
    let count = 0;
    for (let j = Math.max(0, i - windowSize + 1); j <= i; j += 1) {
      sum += values[j];
      count += 1;
    }
    out.push(count ? sum / count : 0);
  }
  return out;
}

function getSelectedValues(selectElement) {
  return Array.from(selectElement.selectedOptions).map((o) => o.value);
}

function fillSelectOptions(selectElement, values) {
  selectElement.innerHTML = "";
  values.forEach((v) => {
    const option = document.createElement("option");
    option.value = v;
    option.textContent = v;
    selectElement.appendChild(option);
  });
}

function precomputeFilterOptions(rows) {
  const options = {
    category: Array.from(new Set(rows.map((r) => r.category))).sort(),
    subCategory: Array.from(new Set(rows.map((r) => r.sub_category))).sort(),
    sentiment: Array.from(new Set(rows.map((r) => r.sentiment))).sort(),
    botId: Array.from(new Set(rows.map((r) => r.bot_id))).sort(),
    botLanguage: Array.from(new Set(rows.map((r) => r.bot_language))).sort(),
    botSchedule: Array.from(new Set(rows.map((r) => r.bot_schedule))).sort(),
    status: Array.from(new Set(rows.map((r) => r.status))).sort(),
    productivity: ["Productive", "Unproductive", "Other"]
  };

  AppState.filterOptions = options;
  fillSelectOptions(DOM.categoryFilter, options.category);
  fillSelectOptions(DOM.subCategoryFilter, options.subCategory);
  fillSelectOptions(DOM.sentimentFilter, options.sentiment);
  fillSelectOptions(DOM.botFilter, options.botId);
  fillSelectOptions(DOM.botLanguageFilter, options.botLanguage);
  fillSelectOptions(DOM.botScheduleFilter, options.botSchedule);
  fillSelectOptions(DOM.statusFilter, options.status);
  fillSelectOptions(DOM.productivityFilter, options.productivity);
}

function readFiltersFromUI() {
  AppState.filters.startDate = DOM.startDate.value;
  AppState.filters.endDate = DOM.endDate.value;
  AppState.filters.category = getSelectedValues(DOM.categoryFilter);
  AppState.filters.subCategory = getSelectedValues(DOM.subCategoryFilter);
  AppState.filters.sentiment = getSelectedValues(DOM.sentimentFilter);
  AppState.filters.botId = getSelectedValues(DOM.botFilter);
  AppState.filters.botLanguage = getSelectedValues(DOM.botLanguageFilter);
  AppState.filters.botSchedule = getSelectedValues(DOM.botScheduleFilter);
  AppState.filters.status = getSelectedValues(DOM.statusFilter);
  AppState.filters.productivity = getSelectedValues(DOM.productivityFilter);
  AppState.filters.ticketOnly = DOM.ticketOnlyToggle ? DOM.ticketOnlyToggle.checked : false;
  AppState.filters.callbackOnly = DOM.callbackOnlyToggle ? DOM.callbackOnlyToggle.checked : false;
  AppState.filters.anomalyOnly = DOM.anomalyOnlyToggle ? DOM.anomalyOnlyToggle.checked : false;
  AppState.filters.search = DOM.searchInput.value.trim().toLowerCase();
}

function clearSelectValue(selectElement, value) {
  Array.from(selectElement.options).forEach((opt) => {
    if (opt.value === value) opt.selected = false;
  });
}

function applyFilters(rows, f) {
  const hasStart = Boolean(f.startDate);
  const hasEnd = Boolean(f.endDate);
  const startTs = hasStart ? new Date(`${f.startDate}T00:00:00`).getTime() : null;
  const endTs = hasEnd ? new Date(`${f.endDate}T23:59:59`).getTime() : null;

  return rows.filter((r) => {
    if (hasStart || hasEnd) {
      if (!r.createdAtDate) return false;
      const ts = r.createdAtDate.getTime();
      if (startTs !== null && ts < startTs) return false;
      if (endTs !== null && ts > endTs) return false;
    }

    if (f.category.length && !f.category.includes(r.category)) return false;
    if (f.subCategory.length && !f.subCategory.includes(r.sub_category)) return false;
    if (f.sentiment.length && !f.sentiment.includes(r.sentiment)) return false;
    if (f.botId.length && !f.botId.includes(r.bot_id)) return false;
    if (f.botLanguage.length && !f.botLanguage.includes(r.bot_language)) return false;
    if (f.botSchedule.length && !f.botSchedule.includes(r.bot_schedule)) return false;
    if (f.status.length && !f.status.includes(r.status)) return false;
    if (f.productivity.length && !f.productivity.includes(r.productivity)) return false;
    if (f.ticketOnly && !r.ticketCreatedBool) return false;
    if (f.callbackOnly && !r.calledBackBool) return false;
    if (f.anomalyOnly && !r.isAnomaly) return false;
    if (f.search && !r.searchBlob.includes(f.search)) return false;
    return true;
  });
}

function buildBreakdown(rows, field, labels) {
  const out = {};
  labels.forEach((label) => {
    const group = rows.filter((r) => r[field] === label);
    const total = group.length;
    const productive = group.filter((r) => r.productivity === "Productive").length;
    const unproductive = group.filter((r) => r.productivity === "Unproductive").length;
    out[label] = {
      total,
      productive,
      unproductive,
      productiveRate: safeRate(productive, total),
      unproductiveRate: safeRate(unproductive, total)
    };
  });
  return out;
}

function pickBestWorst(breakdown, labels) {
  const rows = labels
    .map((label) => ({ label, ...breakdown[label] }))
    .filter((x) => x.total > 0)
    .sort((a, b) => b.productiveRate - a.productiveRate);

  if (!rows.length) return { best: null, worst: null, delta: 0 };
  return { best: rows[0], worst: rows[rows.length - 1], delta: rows[0].productiveRate - rows[rows.length - 1].productiveRate };
}

function collectLatency(rows) {
  return rows
    .map((r) => {
      if (!r.createdAtDate || !r.calledBackAtDate) return null;
      const minutes = (r.calledBackAtDate.getTime() - r.createdAtDate.getTime()) / 60000;
      return minutes >= 0 ? minutes : null;
    })
    .filter((x) => x !== null);
}

function latencyBins() {
  return [
    { label: "0-30", min: 0, max: 30 },
    { label: "31-60", min: 31, max: 60 },
    { label: "61-120", min: 61, max: 120 },
    { label: "121-240", min: 121, max: 240 },
    { label: "241-480", min: 241, max: 480 },
    { label: "481-1440", min: 481, max: 1440 },
    { label: "1441+", min: 1441, max: Infinity }
  ];
}

function binLatency(values, bins) {
  const counts = new Array(bins.length).fill(0);
  values.forEach((v) => {
    const idx = bins.findIndex((b) => v >= b.min && v <= b.max);
    if (idx >= 0) counts[idx] += 1;
  });
  return counts;
}

function computeMetrics(rows, baselineRows) {
  const total = rows.length;
  const ticketCreated = rows.filter((r) => r.ticketCreatedBool).length;
  const callbackRequested = rows.filter((r) => r.calledBackBool).length;
  const callbackCompleted = rows.filter((r) => r.calledBackAtDate).length;
  const ticketErrorCount = rows.filter((r) => r.ticket_error.trim()).length;

  const productiveCount = rows.filter((r) => r.productivity === "Productive").length;
  const unproductiveCount = rows.filter((r) => r.productivity === "Unproductive").length;
  const otherCount = rows.filter((r) => r.productivity === "Other").length;

  const validDates = rows
    .map((r) => r.createdAtDate)
    .filter((d) => d instanceof Date && !Number.isNaN(d.getTime()))
    .sort((a, b) => a - b);

  const daySpan = validDates.length ? Math.ceil((validDates[validDates.length - 1] - validDates[0]) / 86400000) : 0;
  const useWeek = daySpan > 45;

  const trendMap = new Map();
  const prodTrendMap = new Map();
  const dailyScheduleMap = new Map();
  const hourProductive = new Array(24).fill(0);
  const hourUnproductive = new Array(24).fill(0);
  const anomalyTrendMap = new Map();

  rows.forEach((r) => {
    if (!r.createdAtDate) return;
    const bucketDate = useWeek
      ? startOfWeek(r.createdAtDate)
      : new Date(r.createdAtDate.getFullYear(), r.createdAtDate.getMonth(), r.createdAtDate.getDate());
    const dailyDate = new Date(r.createdAtDate.getFullYear(), r.createdAtDate.getMonth(), r.createdAtDate.getDate());
    const key = keyForDate(bucketDate);
    const dailyKey = keyForDate(dailyDate);
    trendMap.set(key, (trendMap.get(key) ?? 0) + 1);
    if (r.bot_schedule === "Before 6pm" || r.bot_schedule === "After 6pm") {
      if (!dailyScheduleMap.has(dailyKey)) dailyScheduleMap.set(dailyKey, { before: 0, after: 0 });
      if (r.bot_schedule === "Before 6pm") dailyScheduleMap.get(dailyKey).before += 1;
      if (r.bot_schedule === "After 6pm") dailyScheduleMap.get(dailyKey).after += 1;
    }

    if (!prodTrendMap.has(key)) prodTrendMap.set(key, { productive: 0, unproductive: 0 });
    if (r.productivity === "Productive") prodTrendMap.get(key).productive += 1;
    if (r.productivity === "Unproductive") prodTrendMap.get(key).unproductive += 1;

    if (r.isAnomaly) anomalyTrendMap.set(key, (anomalyTrendMap.get(key) ?? 0) + 1);

    const hour = r.createdAtDate.getHours();
    if (r.productivity === "Productive") hourProductive[hour] += 1;
    if (r.productivity === "Unproductive") hourUnproductive[hour] += 1;
  });

  const trendLabels = Array.from(trendMap.keys()).sort();
  const trendValues = trendLabels.map((k) => trendMap.get(k) ?? 0);
  const trendMA = movingAverage(trendValues, 7);
  const dailyScheduleLabels = Array.from(dailyScheduleMap.keys()).sort();
  const dailyScheduleBefore = dailyScheduleLabels.map((k) => dailyScheduleMap.get(k)?.before ?? 0);
  const dailyScheduleAfter = dailyScheduleLabels.map((k) => dailyScheduleMap.get(k)?.after ?? 0);
  const trendProductive = trendLabels.map((k) => prodTrendMap.get(k)?.productive ?? 0);
  const trendUnproductive = trendLabels.map((k) => prodTrendMap.get(k)?.unproductive ?? 0);
  const anomalyTrendValues = trendLabels.map((k) => anomalyTrendMap.get(k) ?? 0);

  const categoryMap = countBy(rows, "category");
  const subCategoryMap = countBy(rows, "sub_category");
  const subCategoryByCategory = new Map();
  rows.forEach((r) => {
    if (!subCategoryByCategory.has(r.category)) subCategoryByCategory.set(r.category, new Map());
    const m = subCategoryByCategory.get(r.category);
    m.set(r.sub_category, (m.get(r.sub_category) ?? 0) + 1);
  });
  const sentimentMap = countBy(rows, "sentiment");
  const statusMap = countBy(rows, "status");

  const topCategories = Array.from(categoryMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const topSubCategories = Array.from(subCategoryMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10);

  const categoriesForSentiment = topCategories.slice(0, 8).map((x) => x[0]);
  const sentiments = Array.from(sentimentMap.keys()).sort();
  const sentimentByProductivity = {
    labels: sentiments,
    productive: sentiments.map((s) => rows.filter((r) => r.sentiment === s && r.productivity === "Productive").length),
    unproductive: sentiments.map((s) => rows.filter((r) => r.sentiment === s && r.productivity === "Unproductive").length)
  };

  const sortedStatuses = Array.from(statusMap.entries()).sort((a, b) => b[1] - a[1]);
  const topStatusBase = sortedStatuses.slice(0, 10);
  const remainingStatus = sortedStatuses.slice(10).reduce((acc, x) => acc + x[1], 0);
  const statusChartLabels = topStatusBase.map((x) => x[0]);
  const statusChartValues = topStatusBase.map((x) => x[1]);
  if (remainingStatus > 0) {
    statusChartLabels.push("Other statuses");
    statusChartValues.push(remainingStatus);
  }
  const scheduleBreakdown = buildBreakdown(rows, "bot_schedule", ["Before 6pm", "After 6pm", "(unknown)"]);
  const languageBreakdown = buildBreakdown(rows, "bot_language", ["English", "Malay", "(unknown)"]);
  const bestSchedule = pickBestWorst(scheduleBreakdown, ["Before 6pm", "After 6pm"]);
  const bestLanguage = pickBestWorst(languageBreakdown, ["English", "Malay"]);

  const unproductiveRows = rows.filter((r) => r.productivity === "Unproductive");
  const unproductiveStatusMap = countBy(unproductiveRows, "status");
  const topUnproductiveStatusEntry = Array.from(unproductiveStatusMap.entries()).sort((a, b) => b[1] - a[1])[0] ?? ["(none)", 0];
  const topUnproductiveStatus = {
    status: topUnproductiveStatusEntry[0],
    count: topUnproductiveStatusEntry[1],
    share: safeRate(topUnproductiveStatusEntry[1], unproductiveRows.length)
  };

  const callbackLatencyAll = collectLatency(rows);
  const callbackLatencyProductive = collectLatency(rows.filter((r) => r.productivity === "Productive"));
  const callbackLatencyUnproductive = collectLatency(rows.filter((r) => r.productivity === "Unproductive"));

  const latencyBucketDefs = latencyBins();
  const latencyAllCounts = binLatency(callbackLatencyAll, latencyBucketDefs);
  const latencyProductiveCounts = binLatency(callbackLatencyProductive, latencyBucketDefs);
  const latencyUnproductiveCounts = binLatency(callbackLatencyUnproductive, latencyBucketDefs);

  const callbackInterplay = {
    Productive: {
      total: rows.filter((r) => r.productivity === "Productive").length,
      ticketCreatedRate: safeRate(rows.filter((r) => r.productivity === "Productive" && r.ticketCreatedBool).length, rows.filter((r) => r.productivity === "Productive").length),
      callbackRequestedRate: safeRate(rows.filter((r) => r.productivity === "Productive" && r.calledBackBool).length, rows.filter((r) => r.productivity === "Productive").length),
      callbackCompletedRate: safeRate(rows.filter((r) => r.productivity === "Productive" && r.calledBackAtDate).length, rows.filter((r) => r.productivity === "Productive").length),
      medianLatencyMinutes: median(callbackLatencyProductive)
    },
    Unproductive: {
      total: rows.filter((r) => r.productivity === "Unproductive").length,
      ticketCreatedRate: safeRate(rows.filter((r) => r.productivity === "Unproductive" && r.ticketCreatedBool).length, rows.filter((r) => r.productivity === "Unproductive").length),
      callbackRequestedRate: safeRate(rows.filter((r) => r.productivity === "Unproductive" && r.calledBackBool).length, rows.filter((r) => r.productivity === "Unproductive").length),
      callbackCompletedRate: safeRate(rows.filter((r) => r.productivity === "Unproductive" && r.calledBackAtDate).length, rows.filter((r) => r.productivity === "Unproductive").length),
      medianLatencyMinutes: median(callbackLatencyUnproductive)
    }
  };

  const scheduleMismatch = {
    "Before 6pm": { before18: 0, after18: 0, mismatchRate: 0, totalKnown: 0 },
    "After 6pm": { before18: 0, after18: 0, mismatchRate: 0, totalKnown: 0 }
  };

  rows.forEach((r) => {
    if (!r.createdAtDate) return;
    if (!(r.bot_schedule in scheduleMismatch)) return;
    const hour = r.createdAtDate.getHours();
    if (hour < 18) scheduleMismatch[r.bot_schedule].before18 += 1;
    else scheduleMismatch[r.bot_schedule].after18 += 1;
    scheduleMismatch[r.bot_schedule].totalKnown += 1;
  });

  scheduleMismatch["Before 6pm"].mismatchRate = safeRate(scheduleMismatch["Before 6pm"].after18, scheduleMismatch["Before 6pm"].totalKnown);
  scheduleMismatch["After 6pm"].mismatchRate = safeRate(scheduleMismatch["After 6pm"].before18, scheduleMismatch["After 6pm"].totalKnown);

  const driverMap = new Map();
  rows.forEach((r) => {
    const key = `${r.category}|||${r.sub_category}`;
    if (!driverMap.has(key)) {
      driverMap.set(key, {
        category: r.category,
        subCategory: r.sub_category,
        volume: 0,
        productive: 0,
        unproductive: 0,
        tickets: 0,
        callbacks: 0,
        errors: 0,
        unproductiveStatusMap: new Map()
      });
    }

    const d = driverMap.get(key);
    d.volume += 1;
    if (r.productivity === "Productive") d.productive += 1;
    if (r.productivity === "Unproductive") {
      d.unproductive += 1;
      d.unproductiveStatusMap.set(r.status, (d.unproductiveStatusMap.get(r.status) ?? 0) + 1);
    }
    if (r.ticketCreatedBool) d.tickets += 1;
    if (r.calledBackBool) d.callbacks += 1;
    if (r.ticket_error.trim()) d.errors += 1;
  });

  const drivers = Array.from(driverMap.values()).map((d) => {
    const productiveRate = safeRate(d.productive, d.volume);
    const unproductiveRate = safeRate(d.unproductive, d.volume);
    const ticketRate = safeRate(d.tickets, d.volume);
    const callbackRate = safeRate(d.callbacks, d.volume);
    const errorRate = safeRate(d.errors, d.volume);
    const topStatus = Array.from(d.unproductiveStatusMap.entries()).sort((a, b) => b[1] - a[1])[0];
    const impactScore = d.volume * unproductiveRate * (1 + errorRate);

    return {
      ...d,
      productiveRate,
      unproductiveRate,
      ticketRate,
      callbackRate,
      errorRate,
      topUnproductiveStatus: topStatus ? topStatus[0] : "-",
      impactScore
    };
  }).sort((a, b) => b.impactScore - a.impactScore);

  const paretoTop = drivers.filter((d) => d.unproductive > 0).slice(0, 10);
  let cumulative = 0;
  const totalUnproductiveDriver = paretoTop.reduce((acc, d) => acc + d.unproductive, 0);
  const pareto = {
    labels: paretoTop.map((d) => `${d.category} / ${d.subCategory}`),
    bars: paretoTop.map((d) => d.unproductive),
    line: paretoTop.map((d) => {
      cumulative += d.unproductive;
      return totalUnproductiveDriver ? (cumulative / totalUnproductiveDriver) * 100 : 0;
    })
  };

  const matrixBuckets = [
    { key: "English/Before 6pm", language: "English", schedule: "Before 6pm" },
    { key: "English/After 6pm", language: "English", schedule: "After 6pm" },
    { key: "Malay/Before 6pm", language: "Malay", schedule: "Before 6pm" },
    { key: "Malay/After 6pm", language: "Malay", schedule: "After 6pm" }
  ].map((bucket) => {
    const group = rows.filter((r) => r.bot_language === bucket.language && r.bot_schedule === bucket.schedule);
    const totalBucket = group.length;
    const productiveBucket = group.filter((r) => r.productivity === "Productive").length;
    return {
      ...bucket,
      total: totalBucket,
      productive: productiveBucket,
      productiveRate: safeRate(productiveBucket, totalBucket)
    };
  });

  const unproductiveByCategory = new Map();
  unproductiveRows.forEach((r) => {
    const key = `${r.category}`;
    if (!unproductiveByCategory.has(key)) {
      unproductiveByCategory.set(key, { total: 0, statuses: new Map() });
    }
    const c = unproductiveByCategory.get(key);
    c.total += 1;
    c.statuses.set(r.statusKey, (c.statuses.get(r.statusKey) ?? 0) + 1);
  });

  const topUnproductiveCategories = Array.from(unproductiveByCategory.entries()).sort((a, b) => b[1].total - a[1].total).slice(0, 6);

  const unproductiveReasonChart = {
    labels: UNPRODUCTIVE_STATUSES,
    values: UNPRODUCTIVE_STATUSES.map((status) => unproductiveRows.filter((r) => r.statusKey === status).length)
  };
  const categoriesAgg = new Map();
  rows.forEach((r) => {
    if (!categoriesAgg.has(r.category)) {
      categoriesAgg.set(r.category, { category: r.category, volume: 0, unproductive: 0 });
    }
    const c = categoriesAgg.get(r.category);
    c.volume += 1;
    if (r.productivity === "Unproductive") c.unproductive += 1;
  });

  const categoriesStats = Array.from(categoriesAgg.values()).map((c) => ({
    ...c,
    unproductiveRate: safeRate(c.unproductive, c.volume)
  }));

  const eligible = categoriesStats.filter((c) => c.volume >= 10).sort((a, b) => a.unproductiveRate - b.unproductiveRate);
  const bestEligibleRate = eligible.length ? eligible[0].unproductiveRate : 0;

  const opportunities = categoriesStats
    .map((c) => ({
      ...c,
      potentialReduced: Math.max(0, c.volume * (c.unproductiveRate - bestEligibleRate))
    }))
    .sort((a, b) => b.potentialReduced - a.potentialReduced);

  const anomalyTypeMap = new Map();
  rows.forEach((r) => {
    r.anomalyTypes.forEach((t) => anomalyTypeMap.set(t, (anomalyTypeMap.get(t) ?? 0) + 1));
  });
  const anomalyBreakdown = Array.from(anomalyTypeMap.entries()).sort((a, b) => b[1] - a[1]);

  const invalidCreated = rows.filter((r) => !r.createdAtDate).length;
  const missingTranscript = rows.filter((r) => !r.transcript.trim()).length;
  const missingCalledBackAt = rows.filter((r) => r.calledBackBool && !r.calledBackAtDate).length;

  const dateRangeLabel = validDates.length
    ? `${toDateInputValue(validDates[0])} to ${toDateInputValue(validDates[validDates.length - 1])}`
    : "No valid created_at";

  return {
    total,
    ticketCreated,
    callbackRequested,
    callbackCompleted,
    ticketErrorCount,
    productiveCount,
    unproductiveCount,
    otherCount,
    productiveRate: safeRate(productiveCount, total),
    unproductiveRate: safeRate(unproductiveCount, total),
    trendLabels,
    trendValues,
    trendMA,
    dailyScheduleLabels,
    dailyScheduleBefore,
    dailyScheduleAfter,
    trendProductive,
    trendUnproductive,
    anomalyTrendValues,
    useWeek,
    hourProductive,
    hourUnproductive,
    topCategories,
    topSubCategories,
    subCategoryByCategory,
    categoriesForSentiment,
    sentimentByProductivity,
    statusChartLabels,
    statusChartValues,
    scheduleBreakdown,
    languageBreakdown,
    bestSchedule,
    bestLanguage,
    topUnproductiveStatus,
    callbackInterplay,
    callbackLatencyAll,
    callbackLatencyProductive,
    callbackLatencyUnproductive,
    latencyBucketDefs,
    latencyAllCounts,
    latencyProductiveCounts,
    latencyUnproductiveCounts,
    scheduleMismatch,
    drivers,
    pareto,
    matrixBuckets,
    unproductiveReasonChart,
    opportunities,
    funnel: {
      labels: ["Total", "Ticket created", "Callback requested", "Callback completed"],
      productive: [
        rows.filter((r) => r.productivity === "Productive").length,
        rows.filter((r) => r.productivity === "Productive" && r.ticketCreatedBool).length,
        rows.filter((r) => r.productivity === "Productive" && r.calledBackBool).length,
        rows.filter((r) => r.productivity === "Productive" && r.calledBackAtDate).length
      ],
      unproductive: [
        rows.filter((r) => r.productivity === "Unproductive").length,
        rows.filter((r) => r.productivity === "Unproductive" && r.ticketCreatedBool).length,
        rows.filter((r) => r.productivity === "Unproductive" && r.calledBackBool).length,
        rows.filter((r) => r.productivity === "Unproductive" && r.calledBackAtDate).length
      ]
    },
    anomalyBreakdown,
    dataQuality: {
      invalidCreated,
      missingTranscript,
      missingCalledBackAt,
      invalidCreatedRate: safeRate(invalidCreated, total),
      missingTranscriptRate: safeRate(missingTranscript, total),
      missingCalledBackAtRate: safeRate(missingCalledBackAt, total)
    },
    dateRangeLabel,
    baseline: {
      total: baselineRows.length,
      callbackRate: safeRate(baselineRows.filter((r) => r.calledBackBool).length, baselineRows.length)
    }
  };
}

function buildInsights(metrics) {
  const insights = [];

  const push = (theme, title, finding, metric, action, details) => {
    insights.push({ theme, title, finding, metric, action, details });
  };

  if (metrics.bestLanguage.best && metrics.bestLanguage.worst) {
    push(
      "Language performance",
      "Best vs worst language",
      `${metrics.bestLanguage.best.label} leads productive outcomes over ${metrics.bestLanguage.worst.label}.`,
      `Delta ${(metrics.bestLanguage.delta * 100).toFixed(1)} pts`,
      "Replicate top language dialog flows and prompt patterns.",
      `Productive rates: ${metrics.bestLanguage.best.label} ${(metrics.bestLanguage.best.productiveRate * 100).toFixed(1)}%, ${metrics.bestLanguage.worst.label} ${(metrics.bestLanguage.worst.productiveRate * 100).toFixed(1)}%.`
    );
  }

  if (metrics.bestSchedule.best && metrics.bestSchedule.worst) {
    push(
      "Scheduling & Activation",
      "Best vs worst schedule",
      `${metrics.bestSchedule.best.label} bots perform better than ${metrics.bestSchedule.worst.label}.`,
      `Delta ${(metrics.bestSchedule.delta * 100).toFixed(1)} pts`,
      "Shift high-risk intents toward the stronger schedule window.",
      `Productive rates: ${metrics.bestSchedule.best.label} ${(metrics.bestSchedule.best.productiveRate * 100).toFixed(1)}%, ${metrics.bestSchedule.worst.label} ${(metrics.bestSchedule.worst.productiveRate * 100).toFixed(1)}%.`
    );
  }

  push(
    "Top failure modes",
    "Dominant unproductive status",
    `${metrics.topUnproductiveStatus.status} is the largest unproductive failure mode.`,
    `${metrics.topUnproductiveStatus.count} rows (${(metrics.topUnproductiveStatus.share * 100).toFixed(1)}%)`,
    "Prioritize fixes for this status first.",
    "Reducing the largest status bucket gives the fastest absolute gain."
  );

  push(
    "Scheduling & Activation",
    "Schedule mismatch",
    "Bots are being used outside intended activation windows.",
    `Before group mismatch ${(metrics.scheduleMismatch["Before 6pm"].mismatchRate * 100).toFixed(1)}%, After group mismatch ${(metrics.scheduleMismatch["After 6pm"].mismatchRate * 100).toFixed(1)}%`,
    "Enforce routing rules by hour and alert on violations.",
    "Mismatch is computed from created_at hour against schedule mapping."
  );

  const top3Drivers = metrics.drivers.filter((d) => d.unproductive > 0).slice(0, 3);
  top3Drivers.forEach((d, idx) => {
    push(
      "Operational bottlenecks",
      `Top driver #${idx + 1}`,
      `${d.category} / ${d.subCategory} drives heavy unproductive volume.`,
      `${d.unproductive}/${d.volume} unproductive (${(d.unproductiveRate * 100).toFixed(1)}%)`,
      "Add category-specific scripts, retries, and escalation guardrails.",
      `Impact score ${d.impactScore.toFixed(2)} based on unproductive burden and error rate.`
    );
  });

  push(
    "Top failure modes",
    "halfway_call action",
    "Conversations drop mid-flow before resolution.",
    `${metrics.statusChartLabels.includes("halfway_call") ? "Present in top statuses" : "Detected in data"}`,
    "Reduce handoff friction, shorten steps, and improve escalation certainty.",
    "Focus on journey friction and transition quality."
  );

  push(
    "Top failure modes",
    "silence_call action",
    "Silence-related failures indicate voice/noise or timeout issues.",
    `${metrics.statusChartLabels.includes("silence_call") ? "Present in top statuses" : "Detected in data"}`,
    "Tune reprompt strategy, ASR/noise handling, and timeout thresholds.",
    "Introduce dynamic reprompts before terminal silence states."
  );

  push(
    "Top failure modes",
    "unknown action",
    "Unknown statuses reduce diagnosis quality.",
    `${metrics.statusChartLabels.includes("unknown") ? "Present in top statuses" : "Detected in data"}`,
    "Improve status logging and classifier coverage.",
    "Track unknown-rate weekly with ownership."
  );

  push(
    "Top failure modes",
    "non_related action",
    "Non-related intents indicate routing and FAQ gaps.",
    `${metrics.statusChartLabels.includes("non_related") ? "Present in top statuses" : "Detected in data"}`,
    "Improve intent routing, FAQ coverage, and guardrails.",
    "Add richer disambiguation for low-confidence intents."
  );
  const prodMedian = metrics.callbackInterplay.Productive.medianLatencyMinutes;
  const unprodMedian = metrics.callbackInterplay.Unproductive.medianLatencyMinutes;
  push(
    "Customer experience signals",
    "Latency split by productivity",
    "Callback completion speed differs between productive and unproductive outcomes.",
    `Productive ${prodMedian === null ? "-" : `${prodMedian.toFixed(1)}m`} vs Unproductive ${unprodMedian === null ? "-" : `${unprodMedian.toFixed(1)}m`}`,
    "Prioritize fast-lane callback workflows for unproductive cohorts.",
    "Latency is calculated only when both created_at and called_back_at exist."
  );

  push(
    "Operational bottlenecks",
    "Data quality risk",
    "Missing timestamps and transcripts reduce observability.",
    `Invalid created_at ${pct(metrics.dataQuality.invalidCreated, metrics.total)}, Missing transcript ${pct(metrics.dataQuality.missingTranscript, metrics.total)}`,
    "Add ingestion validation and required field checks.",
    "Data quality issues can mask true productivity changes."
  );

  return insights.slice(0, 14);
}

function buildActiveFilterPills() {
  const pills = [];
  const f = AppState.filters;

  const pushArray = (key, values, label) => values.forEach((v) => pills.push({ key, value: v, label: `${label}: ${v}` }));
  pushArray("category", f.category, "Category");
  pushArray("subCategory", f.subCategory, "Sub");
  pushArray("sentiment", f.sentiment, "Sentiment");
  pushArray("botId", f.botId, "Bot");
  pushArray("botLanguage", f.botLanguage, "Language");
  pushArray("botSchedule", f.botSchedule, "Schedule");
  pushArray("status", f.status, "Status");
  pushArray("productivity", f.productivity, "Productivity");

  if (f.startDate) pills.push({ key: "startDate", value: f.startDate, label: `From: ${f.startDate}` });
  if (f.endDate) pills.push({ key: "endDate", value: f.endDate, label: `To: ${f.endDate}` });
  if (f.ticketOnly) pills.push({ key: "ticketOnly", value: "1", label: "Ticket only" });
  if (f.callbackOnly) pills.push({ key: "callbackOnly", value: "1", label: "Callback only" });
  if (f.anomalyOnly) pills.push({ key: "anomalyOnly", value: "1", label: "Anomaly only" });
  if (f.search) pills.push({ key: "search", value: f.search, label: `Search: ${f.search}` });

  return pills;
}

function removeFilterPill(pill) {
  switch (pill.key) {
    case "category":
      AppState.filters.category = AppState.filters.category.filter((x) => x !== pill.value);
      clearSelectValue(DOM.categoryFilter, pill.value);
      break;
    case "subCategory":
      AppState.filters.subCategory = AppState.filters.subCategory.filter((x) => x !== pill.value);
      clearSelectValue(DOM.subCategoryFilter, pill.value);
      break;
    case "sentiment":
      AppState.filters.sentiment = AppState.filters.sentiment.filter((x) => x !== pill.value);
      clearSelectValue(DOM.sentimentFilter, pill.value);
      break;
    case "botId":
      AppState.filters.botId = AppState.filters.botId.filter((x) => x !== pill.value);
      clearSelectValue(DOM.botFilter, pill.value);
      break;
    case "botLanguage":
      AppState.filters.botLanguage = AppState.filters.botLanguage.filter((x) => x !== pill.value);
      clearSelectValue(DOM.botLanguageFilter, pill.value);
      break;
    case "botSchedule":
      AppState.filters.botSchedule = AppState.filters.botSchedule.filter((x) => x !== pill.value);
      clearSelectValue(DOM.botScheduleFilter, pill.value);
      break;
    case "status":
      AppState.filters.status = AppState.filters.status.filter((x) => x !== pill.value);
      clearSelectValue(DOM.statusFilter, pill.value);
      break;
    case "productivity":
      AppState.filters.productivity = AppState.filters.productivity.filter((x) => x !== pill.value);
      clearSelectValue(DOM.productivityFilter, pill.value);
      break;
    case "startDate":
      AppState.filters.startDate = "";
      DOM.startDate.value = "";
      break;
    case "endDate":
      AppState.filters.endDate = "";
      DOM.endDate.value = "";
      break;
    case "ticketOnly":
      AppState.filters.ticketOnly = false;
      if (DOM.ticketOnlyToggle) DOM.ticketOnlyToggle.checked = false;
      break;
    case "callbackOnly":
      AppState.filters.callbackOnly = false;
      if (DOM.callbackOnlyToggle) DOM.callbackOnlyToggle.checked = false;
      break;
    case "anomalyOnly":
      AppState.filters.anomalyOnly = false;
      if (DOM.anomalyOnlyToggle) DOM.anomalyOnlyToggle.checked = false;
      break;
    case "search":
      AppState.filters.search = "";
      DOM.searchInput.value = "";
      break;
    default:
      break;
  }
  runFilteringAndRender(false);
}

function renderFilterPills() {
  const pills = buildActiveFilterPills();
  if (!pills.length) {
    DOM.activeFilterPills.innerHTML = '<span class="filter-pill">No active filters</span>';
    return;
  }

  DOM.activeFilterPills.innerHTML = pills
    .map((pill, idx) => `<span class="filter-pill">${esc(pill.label)} <button data-pill-idx="${idx}" aria-label="Remove filter">x</button></span>`)
    .join("");

  DOM.activeFilterPills.querySelectorAll("button[data-pill-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.pillIdx);
      removeFilterPill(pills[idx]);
    });
  });
}

function setNotice(msg, type = "normal") {
  DOM.loadMessage.textContent = msg;
  DOM.loadMessage.style.color = type === "error" ? "var(--danger)" : type === "warn" ? "var(--warn)" : "var(--muted)";
}

function renderHeaderStatus() {
  const total = AppState.allRows.length;
  const filtered = AppState.filteredRows.length;
  const dateLabel = AppState.metrics?.dateRangeLabel ?? "-";
  if (DOM.dataStatus) DOM.dataStatus.textContent = `Loaded ${total} rows | Filtered ${filtered} rows | Range ${dateLabel}`;
  if (DOM.chipLoaded) DOM.chipLoaded.textContent = `Loaded ${total} rows`;
  if (DOM.chipFiltered) DOM.chipFiltered.textContent = `Filtered ${filtered} rows`;
  if (DOM.chipRange) DOM.chipRange.textContent = `Range ${dateLabel}`;
}

function renderKPICards(m) {
  const cards = [
    ["Total conversations", String(m.total), "Filtered scope"],
    ["Productive", `${m.productiveCount} (${(m.productiveRate * 100).toFixed(1)}%)`, "status = completed"],
    ["Unproductive", `${m.unproductiveCount} (${(m.unproductiveRate * 100).toFixed(1)}%)`, "halfway/silence/unknown/non_related"],
    ["Ticket created", pct(m.ticketCreated, m.total), `Productive ${(m.callbackInterplay.Productive.ticketCreatedRate * 100).toFixed(1)}% | Unproductive ${(m.callbackInterplay.Unproductive.ticketCreatedRate * 100).toFixed(1)}%`]
  ];

  DOM.kpiGrid.innerHTML = cards
    .map(([label, value, sub]) => `<article class="kpi-card"><div class="kpi-label">${esc(label)}</div><div class="kpi-value">${esc(value)}</div><div class="kpi-sub">${esc(sub)}</div></article>`)
    .join("");
}

function renderInsightCards(insights) {
  if (!insights.length) {
    DOM.insightGroups.innerHTML = '<article class="panel-card">No insights yet. Load data.</article>';
    return;
  }

  const grouped = new Map();
  insights.forEach((i, idx) => {
    if (!grouped.has(i.theme)) grouped.set(i.theme, []);
    grouped.get(i.theme).push({ ...i, _idx: idx });
  });

  DOM.insightGroups.innerHTML = Array.from(grouped.entries())
    .map(([theme, cards]) => `
      <section class="insight-group">
        <h3>${esc(theme)}</h3>
        <div class="insight-grid">
          ${cards
            .map(
              (card) => `<article class="insight-card" tabindex="0" data-insight-idx="${card._idx}">
                <div class="insight-title">${esc(card.title)}</div>
                <div class="insight-finding">${esc(card.finding)}</div>
                <div class="insight-metric">${esc(card.metric)}</div>
                <div class="insight-action">${esc(card.action)}</div>
              </article>`
            )
            .join("")}
        </div>
      </section>
    `)
    .join("");

  DOM.insightGroups.querySelectorAll("[data-insight-idx]").forEach((el) => {
    const open = () => {
      const idx = Number(el.dataset.insightIdx);
      const insight = AppState.insights[idx];
      if (insight) openInsightDrawer(insight);
    };
    el.addEventListener("click", open);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open();
      }
    });
  });
}

function renderDriversTable(drivers) {
  if (!drivers.length) {
    DOM.driversBody.innerHTML = '<tr><td colspan="7">No drivers in current filter scope.</td></tr>';
    return;
  }

  DOM.driversBody.innerHTML = drivers
    .slice(0, 40)
    .map(
      (d) => `<tr>
      <td>${esc(d.category)}</td>
      <td>${esc(d.subCategory)}</td>
      <td>${d.volume}</td>
      <td>${(d.productiveRate * 100).toFixed(1)}%</td>
      <td>${(d.unproductiveRate * 100).toFixed(1)}%</td>
      <td>${(d.ticketRate * 100).toFixed(1)}%</td>
      <td>${esc(d.topUnproductiveStatus)}</td>
    </tr>`
    )
    .join("");
}

function renderAnomalyList(rows) {
  const anomalyRows = rows.filter((r) => r.isAnomaly);
  AppState.anomalies = anomalyRows;
  DOM.anomalySummary.textContent = `Anomalies (${anomalyRows.length})`;

  if (!anomalyRows.length) {
    DOM.anomalyList.innerHTML = '<div class="empty-state">No anomalies for this filter.</div>';
    return;
  }

  DOM.anomalyList.innerHTML = anomalyRows
    .slice(0, 180)
    .map((r) => `<div class="anomaly-item" data-row-idx="${r._idx}"><strong>${esc(r.ticket_id || r.conversation_id || r.id || "record")}</strong><br>${esc(r.anomalies.join(" | "))}</div>`)
    .join("");

  DOM.anomalyList.querySelectorAll("[data-row-idx]").forEach((item) => {
    item.addEventListener("click", () => {
      const idx = Number(item.dataset.rowIdx);
      const row = AppState.allRows.find((r) => r._idx === idx);
      if (row) openRecordDrawer(row);
    });
  });
}

function compareValues(a, b, key, dir) {
  const mult = dir === "asc" ? 1 : -1;
  const av = a[key];
  const bv = b[key];
  if (typeof av === "number" && typeof bv === "number") return (av - bv) * mult;
  if (typeof av === "boolean" && typeof bv === "boolean") return (Number(av) - Number(bv)) * mult;
  return String(av ?? "").localeCompare(String(bv ?? "")) * mult;
}

function renderTable(rows) {
  const sorted = [...rows].sort((a, b) => compareValues(a, b, AppState.sort.key, AppState.sort.dir));
  const totalPages = Math.max(1, Math.ceil(sorted.length / AppState.pagination.pageSize));
  if (AppState.pagination.page > totalPages) AppState.pagination.page = totalPages;

  const start = (AppState.pagination.page - 1) * AppState.pagination.pageSize;
  const pageRows = sorted.slice(start, start + AppState.pagination.pageSize);

  DOM.recordsBody.innerHTML = pageRows
    .map(
      (r) => `<tr data-idx="${r._idx}">
        <td>${esc(r.created_at || "-")}</td>
        <td>${esc(r.category)}</td>
        <td>${esc(r.sub_category)}</td>
        <td>${esc(r.sentiment)}</td>
        <td>${esc(r.ticket_id || "-")}</td>
        <td>${r.ticketCreatedBool}</td>
        <td>${esc(r.bot_id)}</td>
        <td>${esc(r.bot_language)}</td>
        <td>${esc(r.bot_schedule)}</td>
        <td>${esc(r.productivity)}</td>
        <td>${esc(r.status)}</td>
      </tr>`
    )
    .join("");

  DOM.recordCount.textContent = `${rows.length} rows`;
  DOM.pageInfo.textContent = `Page ${AppState.pagination.page} / ${totalPages}`;
  DOM.recordsEmpty.style.display = rows.length ? "none" : "block";

  DOM.recordsBody.querySelectorAll("tr[data-idx]").forEach((tr) => {
    tr.addEventListener("click", () => {
      const idx = Number(tr.dataset.idx);
      const row = AppState.allRows.find((x) => x._idx === idx);
      if (row) openRecordDrawer(row);
    });
  });
}

function openDrawer(type, title, bodyHtml) {
  AppState.drawer.open = true;
  AppState.drawer.type = type;
  DOM.drawerType.textContent = type;
  DOM.drawerTitle.textContent = title;
  DOM.drawerBody.innerHTML = bodyHtml;
  DOM.drawerOverlay.classList.remove("hidden");
  DOM.storyDrawer.classList.add("open");
}

function closeDrawer() {
  AppState.drawer.open = false;
  DOM.drawerOverlay.classList.add("hidden");
  DOM.storyDrawer.classList.remove("open");
}

function openRecordDrawer(row) {
  AppState.selectedRow = row;
  const meta = [
    ["phone_number", row.phone_number || "-"],
    ["category", row.category],
    ["sub_category", row.sub_category],
    ["sentiment", row.sentiment],
    ["ticket_created", String(row.ticketCreatedBool)],
    ["called_back", String(row.calledBackBool)],
    ["bot_id", row.bot_id],
    ["bot_language", row.bot_language],
    ["bot_schedule", row.bot_schedule],
    ["productivity", row.productivity],
    ["raw status", row.status],
    ["created_at", fmtDate(row.createdAtDate)],
    ["updated_at", fmtDate(row.updatedAtDate)],
    ["called_back_at", fmtDate(row.calledBackAtDate)]
  ];

  openDrawer(
    "Record",
    `ticket_id: ${row.ticket_id || "-"} | conversation_id: ${row.conversation_id || "-"}`,
    `<div class="meta-grid">${meta.map(([k, v]) => `<div class="meta-item"><strong>${esc(k)}</strong><br>${esc(v)}</div>`).join("")}</div>
     <div class="drawer-block"><h4>Enquiry</h4><pre>${esc(row.enquiry || "-")}</pre></div>
     <div class="drawer-block"><h4>Transcript</h4><pre>${esc(row.transcript || "(empty)")}</pre></div>`
  );
}

function openInsightDrawer(insight) {
  openDrawer(
    "Insight",
    insight.title,
    `<div class="drawer-block"><strong>Theme</strong><br>${esc(insight.theme)}</div>
     <div class="drawer-block"><strong>Finding</strong><br>${esc(insight.finding)}</div>
     <div class="drawer-block"><strong>Supporting metric</strong><br>${esc(insight.metric)}</div>
     <div class="drawer-block"><strong>Recommended action</strong><br>${esc(insight.action)}</div>
     <div class="drawer-block"><strong>Why this matters</strong><br>${esc(insight.details)}</div>`
  );
}
function createChart(name, cfg) {
  if (AppState.charts[name]) AppState.charts[name].destroy();
  AppState.charts[name] = new Chart(cfg.ctx, { type: cfg.type, data: cfg.data, options: cfg.options });
}

function chartCommonOptions() {
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 320 },
    plugins: {
      legend: { labels: { color: getComputedStyle(document.body).getPropertyValue("--text").trim() || "#e6edff" } }
    },
    scales: {
      x: { ticks: { color: getComputedStyle(document.body).getPropertyValue("--muted").trim() || "#9fb1d8" }, grid: { color: "rgba(120,140,180,0.22)" } },
      y: { ticks: { color: getComputedStyle(document.body).getPropertyValue("--muted").trim() || "#9fb1d8" }, grid: { color: "rgba(120,140,180,0.22)" } }
    }
  };
}

function axisScales(common, xTitle, yTitle, stacked = false) {
  return {
    x: {
      ...common.scales.x,
      stacked,
      title: { display: true, text: xTitle, color: common.scales.x.ticks.color }
    },
    y: {
      ...common.scales.y,
      stacked,
      title: { display: true, text: yTitle, color: common.scales.y.ticks.color }
    }
  };
}

function getChartByCanvasId(canvasId) {
  return Object.values(AppState.charts).find((chart) => chart?.canvas?.id === canvasId || chart?.ctx?.canvas?.id === canvasId);
}

function cloneChartConfigForFullscreen(sourceChart) {
  const clonedData = {
    labels: Array.isArray(sourceChart.data.labels) ? [...sourceChart.data.labels] : [],
    datasets: sourceChart.data.datasets.map((d) => ({ ...d, data: Array.isArray(d.data) ? [...d.data] : d.data }))
  };
  const clonedOptions = JSON.parse(JSON.stringify(sourceChart.options || {}));
  clonedOptions.responsive = true;
  clonedOptions.maintainAspectRatio = false;
  return { data: clonedData, options: clonedOptions, type: sourceChart.config.type };
}

function openChartFullscreen(canvasId) {
  const sourceChart = getChartByCanvasId(canvasId);
  if (!sourceChart) return;

  if (AppState.fullscreenChart.chart) {
    AppState.fullscreenChart.chart.destroy();
    AppState.fullscreenChart.chart = null;
  }

  AppState.fullscreenChart.sourceCanvasId = canvasId;
  AppState.fullscreenChart.zoomScale = 1;
  AppState.fullscreenChart.drag = { active: false, startX: 0, startY: 0, dx: 0, dy: 0 };
  DOM.chartFullscreenPanel.style.transform = "translate(0px, 0px)";

  const cfg = cloneChartConfigForFullscreen(sourceChart);
  const panelTitle = sourceChart.canvas?.closest(".panel-card")?.querySelector("h3")?.textContent?.trim() || "Chart Fullscreen";
  DOM.fsTitle.textContent = panelTitle;
  const showFsCategoryBack = canvasId === "categoryChart" && AppState.categoryDrill.mode === "subcategory";
  DOM.fsCategoryBackBtn.classList.toggle("hidden", !showFsCategoryBack);

  AppState.fullscreenChart.chart = new Chart(DOM.fsChartCanvas, {
    type: cfg.type,
    data: cfg.data,
    options: cfg.options
  });

  AppState.fullscreenChart.baseWidth = Math.max(320, DOM.fsBody.clientWidth - 20);
  AppState.fullscreenChart.baseHeight = Math.max(260, DOM.fsBody.clientHeight - 20);
  applyFullscreenZoom();

  DOM.chartFullscreenOverlay.classList.remove("hidden");
  DOM.chartFullscreenOverlay.setAttribute("aria-hidden", "false");
  DOM.body.classList.add("modal-open");
  DOM.fsCloseBtn.focus();
}

function closeChartFullscreen() {
  if (AppState.fullscreenChart.chart) {
    AppState.fullscreenChart.chart.destroy();
    AppState.fullscreenChart.chart = null;
  }
  DOM.chartFullscreenOverlay.classList.add("hidden");
  DOM.chartFullscreenOverlay.setAttribute("aria-hidden", "true");
  DOM.body.classList.remove("modal-open");
  DOM.fsCategoryBackBtn.classList.add("hidden");
  AppState.fullscreenChart.zoomScale = 1;
}

function applyFullscreenZoom() {
  const chart = AppState.fullscreenChart.chart;
  if (!chart) return;
  const scale = AppState.fullscreenChart.zoomScale;
  const width = Math.round(AppState.fullscreenChart.baseWidth * scale);
  const height = Math.round(AppState.fullscreenChart.baseHeight * scale);
  chart.resize(width, height);
  chart.canvas.style.width = `${width}px`;
  chart.canvas.style.height = `${height}px`;
  chart.update("none");
}

function zoomFullscreenChart(factor) {
  const chart = AppState.fullscreenChart.chart;
  if (!chart) return;
  const next = Math.max(1, Math.min(3, AppState.fullscreenChart.zoomScale * factor));
  AppState.fullscreenChart.zoomScale = next;
  applyFullscreenZoom();
}

function resetFullscreenChartZoom() {
  const chart = AppState.fullscreenChart.chart;
  if (!chart) return;
  AppState.fullscreenChart.zoomScale = 1;
  applyFullscreenZoom();
}

function setupChartFullscreenControls() {
  document.querySelectorAll(".panel-card").forEach((card) => {
    if (card.dataset.fullscreenAttached === "1") return;
    card.dataset.fullscreenAttached = "1";

    const tools = document.createElement("div");
    tools.className = "chart-tools";
    tools.innerHTML = `<button class="btn chart-tool-btn" type="button" data-action="fullscreen">Fullscreen</button>`;

    tools.addEventListener("click", async (e) => {
      const btn = e.target.closest("button[data-action='fullscreen']");
      if (!btn) return;
      const canvas = card.querySelector("canvas");
      if (!canvas) return;
      openChartFullscreen(canvas.id);
    });

    const firstCanvas = card.querySelector("canvas");
    if (firstCanvas) card.insertBefore(tools, firstCanvas);
  });
}

function createDailyScheduleVolumeChart(m, common) {
  const canvas = document.getElementById("dailyScheduleVolumeChart");
  const empty = document.getElementById("dailyScheduleVolumeEmpty");

  if (!m.dailyScheduleLabels.length) {
    if (AppState.charts.dailyScheduleVolumeChart) {
      AppState.charts.dailyScheduleVolumeChart.destroy();
      delete AppState.charts.dailyScheduleVolumeChart;
    }
    canvas.classList.add("hidden");
    empty.classList.remove("hidden");
    return;
  }

  const beforeTotal = m.dailyScheduleBefore.reduce((acc, v) => acc + v, 0);
  const afterTotal = m.dailyScheduleAfter.reduce((acc, v) => acc + v, 0);
  const datasets = [];
  if (beforeTotal > 0) {
    datasets.push({ label: "Before 6pm", data: m.dailyScheduleBefore, backgroundColor: "rgba(96,165,250,0.72)" });
  }
  if (afterTotal > 0) {
    datasets.push({ label: "After 6pm", data: m.dailyScheduleAfter, backgroundColor: "rgba(245,158,11,0.72)" });
  }
  if (!datasets.length) {
    datasets.push({ label: "Before 6pm", data: m.dailyScheduleBefore, backgroundColor: "rgba(96,165,250,0.72)" });
  }

  canvas.classList.remove("hidden");
  empty.classList.add("hidden");

  createChart("dailyScheduleVolumeChart", {
    ctx: canvas,
    type: "bar",
    data: {
      labels: m.dailyScheduleLabels,
      datasets
    },
    options: {
      ...common,
      plugins: {
        ...common.plugins,
        tooltip: {
          callbacks: {
            footer(items) {
              const total = items.reduce((acc, item) => acc + (item.parsed?.y ?? 0), 0);
              return `Total: ${total}`;
            }
          }
        }
      },
      scales: axisScales(common, "Date", "Conversations", false)
    }
  });
}

function createCategoryDrilldownChart(m, common) {
  const mode = AppState.categoryDrill.mode;
  const selectedCategory = AppState.categoryDrill.category;
  let labels = [];
  let values = [];
  let title = "Volume by Category";

  if (mode === "subcategory" && selectedCategory) {
    const subMap = m.subCategoryByCategory.get(selectedCategory) || new Map();
    const sorted = Array.from(subMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 20);
    labels = sorted.map((x) => x[0]);
    values = sorted.map((x) => x[1]);
    title = `Sub-categories: ${selectedCategory}`;
    DOM.categoryDrillBackBtn.classList.remove("hidden");
  } else {
    labels = m.topCategories.map((x) => x[0]);
    values = m.topCategories.map((x) => x[1]);
    DOM.categoryDrillBackBtn.classList.add("hidden");
  }

  if (DOM.categoryChartTitle) DOM.categoryChartTitle.textContent = title;
  createChart("categoryChart", {
    ctx: document.getElementById("categoryChart"),
    type: "bar",
    data: { labels, datasets: [{ label: "Volume", data: values, backgroundColor: "#60a5fa" }] },
    options: { ...common, scales: axisScales(common, mode === "subcategory" ? "Sub-category" : "Category", "Conversations") }
  });
}

function handleCategoryChartClick(evt) {
  const chart = AppState.charts.categoryChart;
  if (!chart) return;
  let points = chart.getElementsAtEventForMode(evt, "index", { intersect: false }, false);
  if (!points.length) points = chart.getElementsAtEventForMode(evt, "nearest", { intersect: false }, false);
  if (!points.length) return;
  const idx = points[0].index;
  const label = chart.data.labels[idx];
  if (!label) return;

  if (AppState.categoryDrill.mode === "category") {
    AppState.categoryDrill = { mode: "subcategory", category: String(label) };
    if (AppState.metrics) renderCharts(AppState.metrics);
  }
}

function handleFullscreenCategoryDrillClick(evt) {
  if (AppState.fullscreenChart.sourceCanvasId !== "categoryChart") return;
  const chart = AppState.fullscreenChart.chart;
  if (!chart) return;
  let points = chart.getElementsAtEventForMode(evt, "index", { intersect: false }, false);
  if (!points.length) points = chart.getElementsAtEventForMode(evt, "nearest", { intersect: false }, false);
  if (!points.length) return;
  const idx = points[0].index;
  const label = chart.data.labels[idx];
  if (!label) return;
  if (AppState.categoryDrill.mode !== "category") return;

  AppState.categoryDrill = { mode: "subcategory", category: String(label) };
  if (AppState.metrics) {
    renderCharts(AppState.metrics);
    openChartFullscreen("categoryChart");
  }
}

function renderCharts(m) {
  if (typeof Chart === "undefined") return;
  const common = chartCommonOptions();
  const errors = [];
  const run = (name, fn) => {
    try { fn(); } catch (err) { errors.push(`${name}: ${err.message}`); }
  };

  run("dailyScheduleVolumeChart", () => createDailyScheduleVolumeChart(m, common));

  run("hourVolumeChart", () => createChart("hourVolumeChart", {
    ctx: document.getElementById("hourVolumeChart"),
    type: "bar",
    data: {
      labels: Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, "0")}:00`),
      datasets: [
        { label: "Productive", data: m.hourProductive, backgroundColor: "#34d399" },
        { label: "Unproductive", data: m.hourUnproductive, backgroundColor: "#fb7185" }
      ]
    },
    options: { ...common, scales: axisScales(common, "Hour of Day", "Conversations", false) }
  }));

  run("categoryChart", () => createCategoryDrilldownChart(m, common));

  run("sentimentProductivityChart", () => createChart("sentimentProductivityChart", {
    ctx: document.getElementById("sentimentProductivityChart"),
    type: "bar",
    data: {
      labels: m.sentimentByProductivity.labels,
      datasets: [
        { label: "Productive", data: m.sentimentByProductivity.productive, backgroundColor: "#34d399" },
        { label: "Unproductive", data: m.sentimentByProductivity.unproductive, backgroundColor: "#fb7185" }
      ]
    },
    options: { ...common, scales: axisScales(common, "Sentiment", "Conversations", false) }
  }));

  run("productivitySplitChart", () => createChart("productivitySplitChart", {
    ctx: document.getElementById("productivitySplitChart"),
    type: "doughnut",
    data: {
      labels: ["Productive", "Unproductive", "Other"],
      datasets: [{ data: [m.productiveCount, m.unproductiveCount, m.otherCount], backgroundColor: ["#34d399", "#fb7185", "#94a3b8"] }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: common.plugins }
  }));


  run("productivityScheduleChart", () => createChart("productivityScheduleChart", {
    ctx: document.getElementById("productivityScheduleChart"),
    type: "bar",
    data: {
      labels: ["Before 6pm", "After 6pm"],
      datasets: [
        { label: "Productive", data: [m.scheduleBreakdown["Before 6pm"].productive, m.scheduleBreakdown["After 6pm"].productive], backgroundColor: "#34d399" },
        { label: "Unproductive", data: [m.scheduleBreakdown["Before 6pm"].unproductive, m.scheduleBreakdown["After 6pm"].unproductive], backgroundColor: "#fb7185" }
      ]
    },
    options: {
      ...common,
      plugins: {
        ...common.plugins,
        tooltip: {
          callbacks: {
            afterBody(items) {
              const i = items[0].dataIndex;
              const label = i === 0 ? "Before 6pm" : "After 6pm";
              const d = m.scheduleBreakdown[label];
              return [`Productive rate ${(d.productiveRate * 100).toFixed(1)}%`, `Unproductive rate ${(d.unproductiveRate * 100).toFixed(1)}%`];
            }
          }
        }
      },
      scales: axisScales(common, "Bot Activation Window", "Conversations", false)
    }
  }));

  run("unproductiveReasonChart", () => createChart("unproductiveReasonChart", {
    ctx: document.getElementById("unproductiveReasonChart"),
    type: "bar",
    data: {
      labels: m.unproductiveReasonChart.labels,
      datasets: [{ label: "Volume", data: m.unproductiveReasonChart.values, backgroundColor: ["#f59e0b", "#ef4444", "#a78bfa", "#38bdf8"] }]
    },
    options: { ...common, scales: axisScales(common, "Unproductive Status", "Conversations") }
  }));

  if (errors.length) setNotice(`Some charts failed: ${errors.join(" | ")}`, "warn");
}

function renderAll() {
  const rows = AppState.filteredRows;
  const metrics = computeMetrics(rows, AppState.allRows);
  AppState.metrics = metrics;
  AppState.insights = buildInsights(metrics);

  renderHeaderStatus();
  renderFilterPills();
  renderKPICards(metrics);
  renderDriversTable(metrics.drivers);
  renderTable(rows);
  renderCharts(metrics);
}

function buildRowsForExport(rows) {
  return rows.map((r) => ({
    ...r,
    createdAtDate: r.createdAtDate ? r.createdAtDate.toISOString() : "",
    updatedAtDate: r.updatedAtDate ? r.updatedAtDate.toISOString() : "",
    calledBackAtDate: r.calledBackAtDate ? r.calledBackAtDate.toISOString() : "",
    anomalyObjects: JSON.stringify(r.anomalyObjects),
    anomalies: r.anomalies.join(" | "),
    anomalyTypes: r.anomalyTypes.join("|"),
    searchBlob: undefined
  }));
}

function exportInsights() {
  if (!AppState.metrics) {
    setNotice("Nothing to export yet.", "warn");
    return;
  }

  const payload = {
    generatedAt: new Date().toISOString(),
    filterState: AppState.filters,
    kpis: {
      total: AppState.metrics.total,
      productiveCount: AppState.metrics.productiveCount,
      productiveRate: AppState.metrics.productiveRate,
      unproductiveCount: AppState.metrics.unproductiveCount,
      unproductiveRate: AppState.metrics.unproductiveRate,
      bestLanguage: AppState.metrics.bestLanguage,
      bestSchedule: AppState.metrics.bestSchedule,
      topUnproductiveStatus: AppState.metrics.topUnproductiveStatus,
      dataQuality: AppState.metrics.dataQuality
    },
    insights: AppState.insights,
    opportunities: AppState.metrics.opportunities.slice(0, 10)
  };

  downloadText(`qbuster_insights_${Date.now()}.json`, JSON.stringify(payload, null, 2), "application/json;charset=utf-8");
  setNotice("Insights exported.");
}

function exportFilteredRows() {
  if (!AppState.filteredRows.length) {
    setNotice("No filtered rows to export.", "warn");
    return;
  }

  const exportRows = buildRowsForExport(AppState.filteredRows).map((r) => {
    const out = { ...r };
    delete out.searchBlob;
    return out;
  });
  downloadText(`qbuster_filtered_rows_${Date.now()}.csv`, toCSV(exportRows), "text/csv;charset=utf-8");
  setNotice("Filtered rows exported.");
}

function runFilteringAndRender(resetPage = true) {
  readFiltersFromUI();
  AppState.filteredRows = applyFilters(AppState.allRows, AppState.filters);
  AppState.categoryDrill = { mode: "category", category: "" };
  if (resetPage) AppState.pagination.page = 1;
  renderAll();
}

function resetFilters() {
  const validDates = AppState.allRows
    .map((r) => r.createdAtDate)
    .filter((d) => d instanceof Date && !Number.isNaN(d.getTime()))
    .sort((a, b) => a - b);
  DOM.startDate.value = validDates.length ? toDateInputValue(validDates[0]) : "";
  DOM.endDate.value = validDates.length ? toDateInputValue(validDates[validDates.length - 1]) : "";
  [DOM.categoryFilter, DOM.subCategoryFilter, DOM.sentimentFilter, DOM.botFilter, DOM.botLanguageFilter, DOM.botScheduleFilter, DOM.statusFilter, DOM.productivityFilter].forEach((sel) => {
    Array.from(sel.options).forEach((opt) => { opt.selected = false; });
  });

  if (DOM.ticketOnlyToggle) DOM.ticketOnlyToggle.checked = false;
  if (DOM.callbackOnlyToggle) DOM.callbackOnlyToggle.checked = false;
  if (DOM.anomalyOnlyToggle) DOM.anomalyOnlyToggle.checked = false;
  DOM.searchInput.value = "";
  AppState.sort = { key: "createdAtTs", dir: "desc" };
  AppState.pagination.page = 1;
  AppState.pagination.pageSize = 25;
  if (DOM.pageSize) DOM.pageSize.value = "25";
  AppState.categoryDrill = { mode: "category", category: "" };
  closeDrawer();
  closeChartFullscreen();
  AppState.filters = {
    startDate: DOM.startDate.value, endDate: DOM.endDate.value, category: [], subCategory: [], sentiment: [], botId: [], botLanguage: [], botSchedule: [], status: [], productivity: [],
    ticketOnly: false, callbackOnly: false, anomalyOnly: false, search: ""
  };
  runFilteringAndRender();
}

async function loadFromText(csvText, source) {
  try {
    const parsed = parseCSV(csvText);
    const headerCheck = validateHeaders(parsed);

    if (!parsed.length) {
      setNotice("No rows parsed from CSV.", "error");
      return;
    }

    if (!headerCheck.ok) {
      setNotice(`Missing required headers: ${headerCheck.missing.join(", ")}`, "error");
      return;
    }

    AppState.allRows = parsed.map((row, i) => normalizeRow(row, i));
    precomputeFilterOptions(AppState.allRows);

    const validDates = AppState.allRows.map((r) => r.createdAtDate).filter((d) => d instanceof Date && !Number.isNaN(d.getTime())).sort((a, b) => a - b);
    if (validDates.length) {
      DOM.startDate.value = toDateInputValue(validDates[0]);
      DOM.endDate.value = toDateInputValue(validDates[validDates.length - 1]);
    }

    runFilteringAndRender();
    setNotice(`Loaded ${AppState.allRows.length} rows from ${source}.`);
  } catch (err) {
    setNotice(`Load failed: ${err.message}`, "error");
  }
}
async function loadViaFetch() {
  const candidates = ["/api/callbacks", "http://localhost:8000/api/callbacks", "http://127.0.0.1:8000/api/callbacks"];
  let lastError = "unknown";
  setNotice("Loading live data from database API ...");

  for (const url of candidates) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = await res.json();
      const rows = Array.isArray(payload?.rows) ? payload.rows : [];
      if (!rows.length) {
        setNotice("No rows returned from database.", "warn");
        AppState.allRows = [];
        AppState.filteredRows = [];
        renderAll();
        return;
      }

      const headerCheck = validateHeaders(rows);
      if (!headerCheck.ok) {
        setNotice(`Missing required fields from API: ${headerCheck.missing.join(", ")}`, "error");
        return;
      }

      AppState.allRows = rows.map((row, i) => normalizeRow(row, i));
      precomputeFilterOptions(AppState.allRows);

      const validDates = AppState.allRows
        .map((r) => r.createdAtDate)
        .filter((d) => d instanceof Date && !Number.isNaN(d.getTime()))
        .sort((a, b) => a - b);
      if (validDates.length) {
        DOM.startDate.value = toDateInputValue(validDates[0]);
        DOM.endDate.value = toDateInputValue(validDates[validDates.length - 1]);
      }

      runFilteringAndRender();
      setNotice(`Loaded ${AppState.allRows.length} rows from live database.`);
      return;
    } catch (err) {
      lastError = err && err.message ? err.message : String(err);
    }
  }

  setNotice(`Live data load failed: ${lastError}. Run: python db_server.py`, "warn");
}

function bindEvents() {
  DOM.fetchBtn.addEventListener("click", loadViaFetch);

  if (DOM.fileInput) {
    DOM.fileInput.addEventListener("change", () => {
      const file = DOM.fileInput.files && DOM.fileInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => loadFromText(reader.result, file.name);
      reader.onerror = () => setNotice("Could not read selected file.", "error");
      reader.readAsText(file);
    });
  }

  [
    DOM.startDate,
    DOM.endDate,
    DOM.categoryFilter,
    DOM.subCategoryFilter,
    DOM.sentimentFilter,
    DOM.botFilter,
    DOM.botLanguageFilter,
    DOM.botScheduleFilter,
    DOM.statusFilter,
    DOM.productivityFilter,
    DOM.ticketOnlyToggle,
    DOM.callbackOnlyToggle,
    DOM.anomalyOnlyToggle
  ].filter(Boolean).forEach((el) => el.addEventListener("change", () => runFilteringAndRender()));

  DOM.searchInput.addEventListener("input", debounce(() => runFilteringAndRender(), 250));
  DOM.resetFiltersBtn.addEventListener("click", resetFilters);

  DOM.pageSize.addEventListener("change", () => {
    AppState.pagination.pageSize = Number(DOM.pageSize.value) || 25;
    AppState.pagination.page = 1;
    renderTable(AppState.filteredRows);
  });

  DOM.prevPageBtn.addEventListener("click", () => {
    if (AppState.pagination.page > 1) {
      AppState.pagination.page -= 1;
      renderTable(AppState.filteredRows);
    }
  });

  DOM.nextPageBtn.addEventListener("click", () => {
    const max = Math.max(1, Math.ceil(AppState.filteredRows.length / AppState.pagination.pageSize));
    if (AppState.pagination.page < max) {
      AppState.pagination.page += 1;
      renderTable(AppState.filteredRows);
    }
  });

  document.querySelectorAll("th[data-sort]").forEach((th) => {
    th.addEventListener("click", () => {
      const key = th.dataset.sort;
      if (AppState.sort.key === key) {
        AppState.sort.dir = AppState.sort.dir === "asc" ? "desc" : "asc";
      } else {
        AppState.sort.key = key;
        AppState.sort.dir = key === "createdAtTs" ? "desc" : "asc";
      }
      renderTable(AppState.filteredRows);
    });
  });

  if (DOM.exportInsightsBtn) DOM.exportInsightsBtn.addEventListener("click", exportInsights);
  if (DOM.exportRowsBtn) DOM.exportRowsBtn.addEventListener("click", exportFilteredRows);
  DOM.categoryDrillBackBtn.addEventListener("click", () => {
    AppState.categoryDrill = { mode: "category", category: "" };
    if (AppState.metrics) {
      renderCharts(AppState.metrics);
      if (!DOM.chartFullscreenOverlay.classList.contains("hidden") && AppState.fullscreenChart.sourceCanvasId === "categoryChart") {
        openChartFullscreen("categoryChart");
      }
    }
  });
  DOM.fsCategoryBackBtn.addEventListener("click", () => {
    AppState.categoryDrill = { mode: "category", category: "" };
    if (AppState.metrics) {
      renderCharts(AppState.metrics);
      openChartFullscreen("categoryChart");
    }
  });
  const categoryCanvas = document.getElementById("categoryChart");
  if (categoryCanvas) categoryCanvas.addEventListener("click", handleCategoryChartClick);
  DOM.fsChartCanvas.addEventListener("click", handleFullscreenCategoryDrillClick);

  DOM.themeToggleBtn.addEventListener("click", () => {
    AppState.theme = AppState.theme === "dark" ? "light" : "dark";
    DOM.body.classList.toggle("theme-light", AppState.theme === "light");
    DOM.body.classList.toggle("theme-dark", AppState.theme !== "light");
    if (AppState.metrics) renderCharts(AppState.metrics);
  });

  DOM.closeDrawerBtn.addEventListener("click", closeDrawer);
  DOM.drawerOverlay.addEventListener("click", closeDrawer);
  DOM.fsCloseBtn.addEventListener("click", closeChartFullscreen);
  DOM.fsZoomInBtn.addEventListener("click", () => zoomFullscreenChart(1.25));
  DOM.fsZoomOutBtn.addEventListener("click", () => zoomFullscreenChart(0.8));
  DOM.fsZoomResetBtn.addEventListener("click", resetFullscreenChartZoom);
  DOM.chartFullscreenOverlay.addEventListener("click", (e) => {
    if (e.target === DOM.chartFullscreenOverlay) closeChartFullscreen();
  });

  DOM.chartFullscreenDragHandle.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    AppState.fullscreenChart.drag.active = true;
    AppState.fullscreenChart.drag.startX = e.clientX - AppState.fullscreenChart.drag.dx;
    AppState.fullscreenChart.drag.startY = e.clientY - AppState.fullscreenChart.drag.dy;
    DOM.chartFullscreenDragHandle.setPointerCapture(e.pointerId);
  });
  DOM.chartFullscreenDragHandle.addEventListener("pointermove", (e) => {
    if (!AppState.fullscreenChart.drag.active) return;
    AppState.fullscreenChart.drag.dx = e.clientX - AppState.fullscreenChart.drag.startX;
    AppState.fullscreenChart.drag.dy = e.clientY - AppState.fullscreenChart.drag.startY;
    DOM.chartFullscreenPanel.style.transform = `translate(${AppState.fullscreenChart.drag.dx}px, ${AppState.fullscreenChart.drag.dy}px)`;
  });
  DOM.chartFullscreenDragHandle.addEventListener("pointerup", (e) => {
    AppState.fullscreenChart.drag.active = false;
    DOM.chartFullscreenDragHandle.releasePointerCapture(e.pointerId);
  });
  DOM.chartFullscreenDragHandle.addEventListener("pointercancel", () => {
    AppState.fullscreenChart.drag.active = false;
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !DOM.chartFullscreenOverlay.classList.contains("hidden")) {
      closeChartFullscreen();
      return;
    }
    if (e.key === "Escape" && AppState.drawer.open) closeDrawer();
  });
}

function init() {
  bindEvents();
  setupChartFullscreenControls();
  if (DOM.filterDetails) DOM.filterDetails.open = false;
  DOM.body.classList.add("theme-light");
  DOM.body.classList.remove("theme-dark");
  AppState.filteredRows = [];
  renderHeaderStatus();
  renderFilterPills();
  setNotice("Ready. Load live data to start story analysis.");
}

init();
