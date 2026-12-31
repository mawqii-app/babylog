/* سجل الرضيع — التطبيق */
(function () {
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, '0');
const H = 3600e3, MIN = 60e3, DAY = 864e5;

// ---------- التخزين ----------
const KEY = 'sijil.v1';
let logDays = 3;          // كام يوم من السجل يترسموا أول مرة (الباقي مع التمرير)
const LOG_DAYS_STEP = 3;
let logObserver = null;
const DEFAULT = () => ({
  v: 1,
  baby: { name: '', sex: 'm', dob: '', birthWeight: null, birthLength: null, birthHead: null, gaWeeks: null },
  logs: [],
  caregivers: [{ id: 'me', name: 'أنا' }],
  current: 'me',
  vaccines: {},
  mother: { sleep: [], moods: [], epds: [] },
  milestones: [],
  settings: { theme: 'auto', lastSide: 'left', onboarded: false }
});
let S = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT();
    const d = JSON.parse(raw);
    return Object.assign(DEFAULT(), d, { baby: Object.assign(DEFAULT().baby, d.baby || {}), settings: Object.assign(DEFAULT().settings, d.settings || {}), mother: Object.assign(DEFAULT().mother, d.mother || {}) });
  } catch (e) { return DEFAULT(); }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('المساحة على الجهاز اتملّت'); }
}
function toast(msg) {
  let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2200);
}

// ---------- تواريخ وأرقام ----------
const AR = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
const arNum = s => String(s).replace(/[0-9]/g, d => AR[+d]);
function fmtTime(d) { d = new Date(d); let h = d.getHours(), m = d.getMinutes(); const ap = h < 12 ? 'ص' : 'م'; h = h % 12 || 12; return arNum(h + ':' + pad(m)) + ' ' + ap; }
function fmtDate(d) { d = new Date(d); return arNum(d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear()); }
function dayKey(d) { d = new Date(d); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function startOfDay(d) { d = new Date(d); d.setHours(0, 0, 0, 0); return d.getTime(); }
function fmtDur(ms) {
  if (!ms || ms < 0) ms = 0;
  const m = Math.round(ms / MIN);
  if (m < 60) return arNum(m) + ' دقيقة';
  const h = Math.floor(m / 60), r = m % 60;
  return arNum(h) + ' ساعة' + (r ? ' و' + arNum(r) + ' دقيقة' : '');
}
function fmtDurShort(ms) { const m = Math.round((ms || 0) / MIN); if (m < 60) return arNum(m) + 'د'; const h = Math.floor(m / 60), r = m % 60; return arNum(h) + 'س' + (r ? ' ' + arNum(r) + 'د' : ''); }
function ago(ms) { if (ms == null) return '—'; const d = Date.now() - ms; if (d < MIN) return 'دلوقتي'; if (d < H) return 'من ' + arNum(Math.round(d / MIN)) + ' دقيقة'; if (d < DAY) return 'من ' + arNum(Math.round(d / H)) + ' ساعة'; return 'من ' + arNum(Math.round(d / DAY)) + ' يوم'; }
function ageMonths(dob) { if (!dob) return null; const b = new Date(dob), n = new Date(); return (n - b) / (DAY * 30.4375); }
function ageText(dob) {
  if (!dob) return 'لسه مسجلناش تاريخ الميلاد';
  const b = new Date(dob), n = new Date();
  let days = Math.floor((startOfDay(n) - startOfDay(b)) / DAY);
  if (days < 0) return 'تاريخ الميلاد في المستقبل';
  if (days < 31) return 'عمره ' + arNum(days) + ' يوم';
  const months = Math.floor(days / 30.4375);
  if (months < 24) return 'عمره ' + arNum(months) + ' شهر و' + arNum(Math.floor(days - months * 30.4375)) + ' يوم';
  return 'عمره ' + arNum(Math.floor(months / 12)) + ' سنة و' + arNum(months % 12) + ' شهر';
}
function daysOld(dob) { if (!dob) return null; return Math.floor((startOfDay(new Date()) - startOfDay(new Date(dob))) / DAY); }

// ---------- أيقونات ----------
const ICON = {
  nurse: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-4.6-7-9.6A4.4 4.4 0 0 1 12 8a4.4 4.4 0 0 1 7 3.4C19 16.4 12 21 12 21z"/></svg>',
  bottle: '<svg viewBox="0 0 24 24"><path d="M9 8h6v11a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z"/><path d="M10 8V5h4v3"/><path d="M10 12h4"/></svg>',
  diaper: '<svg viewBox="0 0 24 24"><path d="M4 7h16l-1.4 8.4A3 3 0 0 1 15.6 18H8.4a3 3 0 0 1-3-2.6z"/><path d="M8 7c0 3 1.8 4 4 4s4-1 4-4"/></svg>',
  sleep: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  weight: '<svg viewBox="0 0 24 24"><path d="M5 9h14l-1 10H6z"/><path d="M12 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"/></svg>',
  temp: '<svg viewBox="0 0 24 24"><path d="M12 14V5a2 2 0 1 1 4 0v9a4 4 0 1 1-4 0z"/></svg>',
  med: '<svg viewBox="0 0 24 24"><rect x="4" y="9" width="16" height="6" rx="3" transform="rotate(-45 12 12)"/><path d="M9 9l6 6"/></svg>',
  pump: '<svg viewBox="0 0 24 24"><path d="M8 21h8v-6H8z"/><path d="M10 15V9h4v6"/><circle cx="12" cy="5" r="2"/></svg>',
  tummy: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><path d="M9 11h.01M15 11h.01M9.5 15c1.5 1 3.5 1 5 0"/></svg>',
  note: '<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h5"/></svg>',
  solid: '<svg viewBox="0 0 24 24"><path d="M6 3v8a3 3 0 0 0 6 0V3"/><path d="M9 11v10"/><path d="M17 3c-1.5 2-2 4-2 6a2 2 0 0 0 4 0c0-2-.5-4-2-6z"/></svg>',
  home: '<svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/></svg>',
  list: '<svg viewBox="0 0 24 24"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>',
  chart: '<svg viewBox="0 0 24 24"><path d="M4 19V5M4 19h16"/><path d="M7 15l4-4 3 2 4-5"/></svg>',
  syringe: '<svg viewBox="0 0 24 24"><path d="M14 4l6 6M17 7l-9 9-3 1 1-3 9-9"/><path d="M11 9l4 4"/></svg>',
  mom: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M5 21c0-4 3-6 7-6s7 2 7 6"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H10a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V10a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 14v6h14v-6"/></svg>',
  doc: '<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M9 13h6M9 17h4"/></svg>'
};

// ---------- سجل ----------
function addLog(type, data, t, end) {
  const log = { id: uid(), type, t: t || new Date().toISOString(), end: end || null, data: data || {}, by: S.current, note: (data && data.note) || '' };
  S.logs.push(log); S.logs.sort((a, b) => new Date(a.t) - new Date(b.t)); save(); return log;
}
function delLog(id) { S.logs = S.logs.filter(l => l.id !== id); save(); }
const logsOf = type => S.logs.filter(l => l.type === type);
const byTimeDesc = (a, b) => new Date(b.t) - new Date(a.t);
function lastOf(type) { const a = logsOf(type).slice().sort(byTimeDesc); return a[0] || null; }
function between(type, from, to) { return S.logs.filter(l => l.type === type && new Date(l.t) >= from && new Date(l.t) < to); }
const todayFrom = () => startOfDay(new Date());

function todaySummary() {
  const from = todayFrom(), now = Date.now();
  const feeds = S.logs.filter(l => (l.type === 'nurse' || l.type === 'bottle') && new Date(l.t) >= from);
  const diapers = S.logs.filter(l => l.type === 'diaper' && new Date(l.t) >= from);
  const sleeps = S.logs.filter(l => l.type === 'sleep' && new Date(l.t) >= from);
  const nurseMin = feeds.filter(l => l.type === 'nurse').reduce((s, l) => s + (l.data.total || 0), 0) / 60;
  const bottleMl = feeds.filter(l => l.type === 'bottle').reduce((s, l) => s + (+l.data.ml || 0), 0);
  const wet = diapers.filter(l => l.data.kind === 'wet' || l.data.kind === 'both').length;
  const dirty = diapers.filter(l => l.data.kind === 'dirty' || l.data.kind === 'both').length;
  const sleepMs = sleeps.reduce((s, l) => s + (l.end ? (new Date(l.end) - new Date(l.t)) : 0), 0);
  return { feeds: feeds.length, nurseMin, bottleMl, wet, dirty, diapers: diapers.length, sleepMs, lastFeed: feeds.slice().sort(byTimeDesc)[0] || null };
}
function wetLast24() {
  const from = Date.now() - DAY;
  return S.logs.filter(l => l.type === 'diaper' && new Date(l.t) >= from && (l.data.kind === 'wet' || l.data.kind === 'both')).length;
}
function feedsLast24() {
  const from = Date.now() - DAY;
  return S.logs.filter(l => (l.type === 'nurse' || l.type === 'bottle') && new Date(l.t) >= from).length;
}

// ---------- مؤقتات ----------
function pending() { return S.pending || null; }
function setPending(p) { S.pending = p; save(); }
function startNurse(side) {
  const p = { kind: 'nurse', start: new Date().toISOString(), side: side || S.settings.lastSide || 'left', left: 0, right: 0, segStart: Date.now() };
  setPending(p); render();
}
function nurseTotals(p) {
  if (!p) return { left: 0, right: 0, total: 0 };
  const add = Date.now() - p.segStart;
  return { left: (p.left || 0) + (p.side === 'left' ? add : 0), right: (p.right || 0) + (p.side === 'right' ? add : 0), total: (p.left || 0) + (p.right || 0) + add };
}
function switchSide() {
  const p = pending(); if (!p || p.kind !== 'nurse') return;
  const t = nurseTotals(p);
  p.left = t.left; p.right = t.right; p.side = p.side === 'left' ? 'right' : 'left'; p.segStart = Date.now();
  setPending(p); render();
}
function stopNurse() {
  const p = pending(); if (!p || p.kind !== 'nurse') return;
  const t = nurseTotals(p);
  addLog('nurse', { left: Math.round(t.left / 1000), right: Math.round(t.right / 1000), total: Math.round(t.total / 1000), lastSide: p.side }, p.start, new Date().toISOString());
  S.settings.lastSide = p.side; setPending(null); render();
  toast('اتسجلت رضعة ' + fmtDurShort(t.total));
}
function startSleep() { setPending({ kind: 'sleep', start: new Date().toISOString() }); render(); }
function stopSleep() {
  const p = pending(); if (!p || p.kind !== 'sleep') return;
  addLog('sleep', {}, p.start, new Date().toISOString());
  setPending(null); render(); toast('اتسجل نوم ' + fmtDurShort(Date.now() - new Date(p.start)));
}

// ---------- توقع النوم ----------
function sleepIntervals() {
  const out = [];
  logsOf('sleep').forEach(l => {
    if (!l.end) return;
    const a = new Date(l.t).getTime(), b = new Date(l.end).getTime();
    if (b > a && b - a < 20 * H) out.push([a, b]);
  });
  return out.sort((x, y) => x[0] - y[0]);
}
function wakeWindowSamples() {
  const iv = sleepIntervals(), out = [];
  for (let i = 1; i < iv.length; i++) {
    const ww = iv[i][0] - iv[i - 1][1];
    if (ww > 10 * MIN && ww < 8 * H) out.push({ ww, at: iv[i][0] });
  }
  return out;
}
function median(a) { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
function ageWakeRange() {
  const m = ageMonths(S.baby.dob);
  if (m == null) return { min: 60 * MIN, max: 90 * MIN };
  const row = window.DATA.WAKE.find(r => m <= r.maxMonths) || window.DATA.WAKE[window.DATA.WAKE.length - 1];
  return { min: row.min * MIN, max: row.max * MIN };
}
function predictSleep() {
  const iv = sleepIntervals();
  const last = iv[iv.length - 1];
  const p = pending();
  const asleep = p && p.kind === 'sleep';
  const awakeSince = asleep ? null : (last ? last[1] : null);
  if (asleep) return { state: 'asleep', since: new Date(p.start).getTime() };
  const samples = wakeWindowSamples().filter(s => s.at > Date.now() - 14 * DAY);
  const base = ageWakeRange();
  let ww, why, n = samples.length;
  if (n >= 3) {
    const med = median(samples.map(s => s.ww));
    // نخلط الوسيط مع تقدير العمر: ٧٥٪ من سجل الطفل و٢٥٪ من العمر
    ww = Math.round(med * 0.75 + ((base.min + base.max) / 2) * 0.25);
    why = 'محسوب من ' + arNum(n) + ' فترة يقظة في آخر أسبوعين';
  } else {
    ww = Math.round((base.min + base.max) / 2);
    why = 'تقدير عمري مبدئي — بيتظبط لما تسجل نوم أكتر';
  }
  if (!awakeSince) return { state: 'nodata', why };
  const at = awakeSince + ww;
  const past = at < Date.now();
  return { state: past ? 'due' : 'ok', at, ww, why, range: [at - ww * 0.22, at + ww * 0.22], since: awakeSince, n };
}

// ---------- علامات الأمان ----------
function alerts() {
  const out = [];
  const d = daysOld(S.baby.dob);
  const w24 = wetLast24(), f24 = feedsLast24();
  if (d != null && d >= 5 && S.logs.some(l => l.type === 'diaper')) {
    if (w24 < 6) out.push({ level: 'warn', title: 'حفاضات مبلولة قليلة', body: 'آخر ٢٤ ساعة فيهم ' + arNum(w24) + ' حفاضة مبلولة. من اليوم الخامس المفروض ٦ على الأقل.', src: window.DATA.SOURCES.nhsWet });
  }
  if (d != null && d < 28 && S.logs.some(l => l.type === 'nurse' || l.type === 'bottle') && f24 < 8) {
    out.push({ level: 'warn', title: 'عدد الرضعات قليل', body: 'آخر ٢٤ ساعة فيهم ' + arNum(f24) + ' رضعة. الموصى بيه للرضيع في الشهر الأول ٨ رضعات على الأقل.', src: window.DATA.SOURCES.aapFeed });
  }
  const ws = weightSeries();
  if (S.baby.birthWeight && d != null && d <= 21 && ws.length) {
    const last = ws[ws.length - 1].value;
    const loss = (S.baby.birthWeight - last) / S.baby.birthWeight * 100;
    if (loss > 10) out.push({ level: 'danger', title: 'نزول وزن أكتر من ١٠٪', body: 'الوزن الأخير ' + arNum(last.toFixed(2)) + ' كجم، وده نزول ' + arNum(Math.round(loss)) + '٪ عن وزن الولادة. اتصل بالدكتور.', src: window.DATA.SOURCES.stanford });
  }
  const temps = logsOf('temp').slice().sort(byTimeDesc);
  if (temps.length) {
    const t = temps[0], v = +t.data.c;
    const age = d;
    if (v >= 38 && age != null && age < 90) out.push({ level: 'danger', title: 'حرارة ٣٨ أو أكتر قبل ٣ شهور', body: 'آخر قياس ' + arNum(v) + '°، وده يستدعي الاتصال بالدكتور فورًا في العمر ده.', src: window.DATA.SOURCES.aapFever });
    else if (v >= 38) out.push({ level: 'warn', title: 'حرارة مرتفعة', body: 'آخر قياس ' + arNum(v) + '°. راقب الطفل واتصل بالدكتور لو مستمرة.', src: window.DATA.SOURCES.aapFever });
  }
  return out;
}

// ---------- سلاسل ----------
function weightSeries() { return logsOf('weight').map(l => ({ t: new Date(l.t).getTime(), value: +l.data.kg, months: ageMonths(S.baby.dob) - (Date.now() - new Date(l.t).getTime()) / (DAY * 30.4375) })).filter(p => isFinite(p.value) && p.months >= 0).sort((a, b) => a.t - b.t); }
function lengthSeries() { return logsOf('length').map(l => ({ t: new Date(l.t).getTime(), value: +l.data.cm, months: ageMonths(S.baby.dob) - (Date.now() - new Date(l.t).getTime()) / (DAY * 30.4375) })).filter(p => isFinite(p.value) && p.months >= 0).sort((a, b) => a.t - b.t); }
function headSeries() { return logsOf('head').map(l => ({ t: new Date(l.t).getTime(), value: +l.data.cm, months: ageMonths(S.baby.dob) - (Date.now() - new Date(l.t).getTime()) / (DAY * 30.4375) })).filter(p => isFinite(p.value) && p.months >= 0).sort((a, b) => a.t - b.t); }

// ---------- الرسم ----------
function render() {
  applyTheme();
  const view = S.view || 'home';
  const html = view === 'log' ? viewLog() : view === 'growth' ? viewGrowth() : view === 'vac' ? viewVac() : view === 'mother' ? viewMother() : view === 'settings' ? viewSettings() : viewHome();
  $('#app').innerHTML = headerHTML() + html + timerHTML();
  renderNav(view);
  if (view === 'growth') drawGrowthChart();
  if (view === 'log') armLogMore();
}
/* السجل بيترسم ٣ أيام الأول، وكل ما تقرب من آخر الصفحة يزيد ٣ كمان */
function armLogMore() {
  const el = $('#logMore'); if (!el) return;
  if (logObserver) { logObserver.disconnect(); logObserver = null; }
  if (typeof IntersectionObserver !== 'function') { logDays = 999; render(); return; }
  logObserver = new IntersectionObserver(es => {
    if (!es.some(e => e.isIntersecting)) return;
    logObserver.disconnect(); logObserver = null;
    logDays += LOG_DAYS_STEP;
    render();
  }, { rootMargin: '800px 0px' });
  logObserver.observe(el);
}
function applyTheme() {
  const night = S.settings.theme === 'night';
  const base = (window.__appPolicy && window.__appPolicy.resolved()) || 'light';
  document.documentElement.setAttribute('data-theme', night ? 'night' : base);
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.setAttribute('content', night ? '#080404' : (base === 'dark' ? '#12100e' : '#fbf7f2'));
}
/* لو المستخدم اختار ثيم من لوحة «المظهر والتثبيت»، وضع الليل بيتقفل عشان الثيم يبان */
window.__appThemeHook = function (t) {
  if (S.settings && S.settings.theme === 'night' && t !== 'night') { S.settings.theme = 'auto'; save(); }
};
function headerHTML() {
  const name = S.baby.name || 'الرضيع';
  return `<div class="top">
    <div class="who">
      <div class="name">${esc(name)}</div>
      <div class="age">${ageText(S.baby.dob)}</div>
    </div>
    <button class="iconbtn ${S.settings.theme === 'night' ? 'on' : ''}" data-act="night" aria-label="وضع الليل">${ICON.moon}</button>
    <button class="iconbtn" data-act="nav" data-view="settings" aria-label="الإعدادات">${ICON.gear}</button>
  </div>`;
}
function renderNav(view) {
  const items = [
    { v: 'home', l: 'الرئيسية', i: ICON.home },
    { v: 'log', l: 'السجل', i: ICON.list },
    { v: 'growth', l: 'النمو', i: ICON.chart },
    { v: 'vac', l: 'التطعيمات', i: ICON.syringe },
    { v: 'mother', l: 'الأم', i: ICON.mom }
  ];
  $('#nav').innerHTML = items.map(it => `<button data-act="nav" data-view="${it.v}" class="${view === it.v ? 'active' : ''}">${it.i}<span>${it.l}</span></button>`).join('');
}
function timerHTML() {
  const p = pending(); if (!p) return '';
  if (p.kind === 'nurse') {
    const t = nurseTotals(p);
    return `<div class="timerbar">
      <div class="t" id="liveTimer">${fmtDurShort(t.total)}</div>
      <button data-act="switch">${p.side === 'left' ? 'الشمال ← يمين' : 'اليمين ← شمال'}</button>
      <button class="solid" data-act="stopNurse">خلصت</button>
    </div>`;
  }
  if (p.kind === 'sleep') {
    return `<div class="timerbar"><div class="t" id="liveTimer">${fmtDurShort(Date.now() - new Date(p.start))}</div>
      <button class="solid" data-act="stopSleep">صحى</button></div>`;
  }
  return '';
}
function tick() {
  const p = pending(); const el = $('#liveTimer'); if (!p || !el) return;
  if (p.kind === 'nurse') el.textContent = fmtDurShort(nurseTotals(p).total);
  else el.textContent = fmtDurShort(Date.now() - new Date(p.start));
}
setInterval(tick, 1000);

// ---------- الرئيسية ----------
function viewHome() {
  if (!S.baby.dob) return onboardHTML();
  const s = todaySummary();
  const lastNurse = lastOf('nurse'), lastDiaper = lastOf('diaper'), lastSleep = lastOf('sleep'), lastBottle = lastOf('bottle');
  const lastFeed = [lastNurse, lastBottle].filter(Boolean).sort(byTimeDesc)[0];
  const pred = predictSleep();
  const al = alerts();

  let predHTML = '';
  if (pred.state === 'asleep') {
    predHTML = `<div class="pred"><div class="muted">نايم دلوقتي</div><div class="big">${fmtDurShort(Date.now() - pred.since)}</div>
      <div class="why">من ${fmtTime(pred.since)}</div></div>`;
  } else if (pred.state === 'ok' || pred.state === 'due') {
    predHTML = `<div class="pred"><div class="muted">${pred.state === 'due' ? 'متأخر عن نومه شوية' : 'متوقع ينام حوالي'}</div>
      <div class="big">${fmtTime(pred.at)}</div>
      <div class="why">بين ${fmtTime(pred.range[0])} و${fmtTime(pred.range[1])} · ${pred.why}</div></div>`;
  } else {
    predHTML = `<div class="pred"><div class="muted">توقع النوم</div><div class="big" style="font-size:18px">سجل نومه وهو بيقولك</div>
      <div class="why">${pred.why}</div></div>`;
  }

  return `
  <div class="status">
    <div class="stat"><div class="k">آخر رضعة</div><div class="v">${lastFeed ? fmtTime(lastFeed.t) : '—'}</div><div class="s">${lastFeed ? ago(new Date(lastFeed.t)) : 'لسه'}</div></div>
    <div class="stat"><div class="k">آخر حفاضة</div><div class="v">${lastDiaper ? fmtTime(lastDiaper.t) : '—'}</div><div class="s">${lastDiaper ? ago(new Date(lastDiaper.t)) : 'لسه'}</div></div>
    <div class="stat"><div class="k">آخر نوم</div><div class="v">${lastSleep && lastSleep.end ? fmtTime(lastSleep.end) : (lastSleep ? 'نايم' : '—')}</div><div class="s">${lastSleep ? (lastSleep.end ? ago(new Date(lastSleep.end)) : '') : 'لسه'}</div></div>
  </div>
  ${predHTML}
  ${al.map(a => `<div class="alert ${a.level}"><div class="ic">${a.level === 'danger' ? '⚠️' : '!'}</div><div><b>${a.title}</b>${a.body}<div class="src">المصدر: ${esc(a.src.name)}</div></div></div>`).join('')}
  <div class="card">
    <h3>سجّل بسرعة</h3>
    <div class="quick">
      <button class="qbtn primary" data-act="nurseStart">${ICON.nurse}<span>رضاعة</span></button>
      <button class="qbtn" data-act="log" data-type="bottle">${ICON.bottle}<span>ببرونة</span></button>
      <button class="qbtn" data-act="log" data-type="diaper">${ICON.diaper}<span>حفاضة</span></button>
      <button class="qbtn" data-act="sleepStart">${ICON.sleep}<span>نوم</span></button>
      <button class="qbtn" data-act="log" data-type="weight">${ICON.weight}<span>وزن</span></button>
      <button class="qbtn" data-act="voice">${ICON.mic}<span>بصوتي</span></button>
    </div>
  </div>
  <div class="card">
    <h3>النهارده</h3>
    <div class="kv"><span>الرضعات</span><b>${arNum(s.feeds)}</b></div>
    <div class="kv"><span>وقت الرضاعة</span><b>${s.nurseMin ? arNum(Math.round(s.nurseMin)) + ' دقيقة' : '—'}</b></div>
    <div class="kv"><span>الببرونة</span><b>${s.bottleMl ? arNum(s.bottleMl) + ' مل' : '—'}</b></div>
    <div class="kv"><span>حفاضات مبلولة / وسخة</span><b>${arNum(s.wet)} / ${arNum(s.dirty)}</b></div>
    <div class="kv"><span>نوم النهارده</span><b>${s.sleepMs ? fmtDurShort(s.sleepMs) : '—'}</b></div>
    <button class="btn ghost small" data-act="report">تقرير الدكتور (آخر أسبوع)</button>
  </div>`;
}
function onboardHTML() {
  return `<div class="card">
    <h3>أول حاجة</h3>
    <p class="muted">اكتب اسم الرضيع وتاريخ الميلاد، وباقي التطبيق يظبط نفسه: العمر، التطعيمات، ومنحنيات النمو.</p>
    <div class="field"><label>الاسم</label><input id="obName" placeholder="مثال: يوسف"></div>
    <div class="field"><label>تاريخ الميلاد</label><input id="obDob" type="date" value="${S.baby.dob || ''}"></div>
    <div class="field"><label>النوع</label><div class="seg" id="obSex">
      <button data-sex="m" class="${S.baby.sex === 'm' ? 'on' : ''}">ولد</button>
      <button data-sex="f" class="${S.baby.sex === 'f' ? 'on' : ''}">بنت</button></div></div>
    <div class="field"><label>وزن الولادة (كجم) — اختياري</label><input id="obBw" type="number" step="0.01" inputmode="decimal" value="${S.baby.birthWeight || ''}"></div>
    <button class="btn" data-act="saveBaby">يلا نبدأ</button>
    <p class="tiny" style="margin-top:12px">كل حاجة بتتحفظ على الجهاز ده. مفيش حساب، ومفيش سيرفر، ومفيش إعلانات.</p>
  </div>`;
}

// ---------- السجل ----------
const TYPE_LABEL = { nurse: 'رضاعة', bottle: 'ببرونة', diaper: 'حفاضة', sleep: 'نوم', weight: 'وزن', length: 'طول', head: 'محيط رأس', temp: 'حرارة', med: 'دوا', pump: 'شفط', tummy: 'تمرين بطن', note: 'ملاحظة', solid: 'أكل' };
const TYPE_ICON = { nurse: ICON.nurse, bottle: ICON.bottle, diaper: ICON.diaper, sleep: ICON.sleep, weight: ICON.weight, length: ICON.chart, head: ICON.chart, temp: ICON.temp, med: ICON.med, pump: ICON.pump, tummy: ICON.tummy, note: ICON.note, solid: ICON.solid };
function logDetail(l) {
  const d = l.data || {};
  switch (l.type) {
    case 'nurse': return `شمال ${fmtDurShort((d.left || 0) * 1000)} · يمين ${fmtDurShort((d.right || 0) * 1000)}`;
    case 'bottle': return `${arNum(d.ml || 0)} مل ${d.kind === 'formula' ? 'صناعي' : 'لبن متشطف'}`;
    case 'diaper': return d.kind === 'both' ? 'مبلولة ووسخة' : d.kind === 'wet' ? 'مبلولة' : 'وسخة';
    case 'sleep': return l.end ? (new Date(l.end) - new Date(l.t) < 60000 ? 'مدة غير معروفة' : fmtDurShort(new Date(l.end) - new Date(l.t))) : 'مفتوح';
    case 'weight': return arNum(d.kg) + ' كجم';
    case 'length': return arNum(d.cm) + ' سم';
    case 'head': return arNum(d.cm) + ' سم';
    case 'temp': return arNum(d.c) + '°';
    case 'med': return d.name || '';
    case 'pump': return arNum(d.ml || 0) + ' مل';
    case 'solid': return d.food || '';
    default: return l.note || '';
  }
}
function viewLog() {
  const filter = S.logFilter || 'all';
  const types = ['all', 'nurse', 'bottle', 'diaper', 'sleep', 'weight', 'temp', 'med'];
  let logs = S.logs.slice().sort(byTimeDesc);
  if (filter !== 'all') logs = logs.filter(l => l.type === filter || (filter === 'nurse' && l.type === 'pump'));
  const groups = {};
  logs.slice(0, 300).forEach(l => { const k = dayKey(l.t); (groups[k] = groups[k] || []).push(l); });
  const today = dayKey(new Date()), yest = dayKey(new Date(Date.now() - DAY));
  const allKeys = Object.keys(groups).sort().reverse();
  const keys = allKeys.slice(0, logDays);
  const body = keys.map(k => {
    const label = k === today ? 'النهارده' : k === yest ? 'امبارح' : fmtDate(k);
    const items = groups[k].map(l => `<div class="ev" data-act="openLog" data-id="${l.id}">
        <div class="dot">${TYPE_ICON[l.type] || ''}</div>
        <div class="body"><div class="t1">${TYPE_LABEL[l.type] || l.type}</div><div class="t2">${esc(logDetail(l))}${l.note ? ' · ' + esc(l.note) : ''}</div></div>
        <div class="time">${fmtTime(l.t)}</div></div>`).join('');
    return `<div class="day"><span>${label}</span><span>${arNum(groups[k].length)} حدث</span></div><div class="card" style="padding:6px 16px">${items}</div>`;
  }).join('');
  return `<div class="chips">${types.map(t => `<button class="chip ${filter === t ? 'on' : ''}" data-act="filter" data-type="${t}">${t === 'all' ? 'الكل' : TYPE_LABEL[t]}</button>`).join('')}</div>
    ${keys.length ? body : '<div class="empty">مفيش أحداث لسه.<br>ابدأ بتسجيل رضعة أو حفاضة من الرئيسية.</div>'}
    ${allKeys.length > keys.length ? '<div id="logMore" aria-hidden="true" style="height:1px"></div>' : ''}`;
}

// ---------- النمو ----------
function viewGrowth() {
  const metric = S.growthMetric || 'wfa';
  const series = metric === 'wfa' ? weightSeries() : metric === 'lhfa' ? lengthSeries() : headSeries();
  const last = series[series.length - 1];
  const months = ageMonths(S.baby.dob) || 0;
  const maxMonths = Math.max(12, Math.min(60, Math.ceil(Math.max(months, last ? last.months : 0) / 6) * 6 + 6));
  let pct = null;
  if (last) pct = window.CHART.percentile(metric, S.baby.sex, last.months, last.value);
  const meta = { wfa: 'الوزن', lhfa: 'الطول', hcfa: 'محيط الرأس' };
  const unit = metric === 'wfa' ? 'كجم' : 'سم';
  return `<div class="chips">${['wfa', 'lhfa', 'hcfa'].map(m => `<button class="chip ${metric === m ? 'on' : ''}" data-act="metric" data-metric="${m}">${meta[m]}</button>`).join('')}</div>
    <div class="card">
      <h3>${meta[metric]} على منحنيات منظمة الصحة العالمية</h3>
      <div class="chartwrap"><canvas id="growthCanvas"></canvas></div>
      <div class="legend"><span><i style="background:var(--accent)"></i>المتوسط (P50)</span><span><i style="background:var(--ink2);opacity:.5"></i>P3 · P15 · P85 · P97</span></div>
      ${last ? `<div class="kv"><span>آخر قياس</span><b>${arNum(last.value)} ${unit} — ${fmtDate(last.t)}</b></div>
        <div class="kv"><span>المئين</span><b>${pct ? 'P' + arNum(Math.round(pct)) : '—'}</b></div>` : '<div class="empty">مفيش قياسات لسه. سجل وزن أو طول.</div>'}
      <button class="btn" data-act="log" data-type="${metric === 'wfa' ? 'weight' : metric === 'lhfa' ? 'length' : 'head'}">أضف قياس</button>
      ${(S.milestones || []).length ? `<hr><h3>مراحل مسجلة</h3>${S.milestones.slice().sort((a, b) => String(a.date).localeCompare(String(b.date))).map(m => `<div class="kv"><span>${esc(m.title || 'مرحلة')}</span><b>${esc(m.date || '')}</b></div>`).join('')}` : ''}
      <p class="tiny" style="margin-top:10px">المئين معناه: من كل ١٠٠ طفل في نفس العمر والنوع، كام واحد أقل منه. مش حكم على صحته، والاتجاه على مدى شهور أهم من رقم واحد. المصدر: ${esc(window.DATA.SOURCES.who.name)}</p>
    </div>`;
}
function drawGrowthChart() {
  const c = $('#growthCanvas'); if (!c) return;
  const metric = S.growthMetric || 'wfa';
  const series = metric === 'wfa' ? weightSeries() : metric === 'lhfa' ? lengthSeries() : headSeries();
  const months = ageMonths(S.baby.dob) || 0;
  const maxMonths = Math.max(12, Math.min(60, Math.ceil(Math.max(months, series.length ? series[series.length - 1].months : 0) / 6) * 6 + 6));
  requestAnimationFrame(() => window.CHART.drawGrowth(c, { sex: S.baby.sex, metric, points: series, maxMonths }));
}

// ---------- التطعيمات ----------
function viewVac() {
  const dob = S.baby.dob;
  if (!dob) return '<div class="empty">سجل تاريخ الميلاد الأول عشان نحسب المواعيد.</div>';
  const rows = window.DATA.VACCINES.map(v => {
    const due = startOfDay(new Date(new Date(dob).getTime() + v.ageDays * DAY));
    const done = S.vaccines[v.id];
    const late = !done && due < startOfDay(new Date());
    const soon = !done && !late && due - startOfDay(new Date()) <= 14 * DAY;
    return { v, due, done, late, soon };
  });
  const next = rows.find(r => !r.done);
  const body = rows.map(r => `<div class="vac ${r.done ? 'done' : ''} ${r.late ? 'late' : ''} ${next && next.v.id === r.v.id ? 'next' : ''}">
      <button class="box" data-act="toggleVac" data-id="${r.v.id}" aria-label="تم"></button>
      <div style="flex:1">
        <div class="nm">${esc(r.v.name)}</div>
        <div class="due">${r.done ? 'تم في ' + fmtDate(r.done) : (r.late ? 'متأخر — كان المفروض ' + fmtDate(r.due) : 'الميعاد ' + fmtDate(r.due))}${r.v.note ? ' · ' + esc(r.v.note) : ''}</div>
      </div>
    </div>`).join('');
  return `<div class="card">
      <h3>تطعيمات وزارة الصحة</h3>
      <p class="muted">المواعيد محسوبة من تاريخ الميلاد على الجدول القومي المنشور عند يونيسف مصر. المركز الصحي هو اللي بيحدد اليوم بالظبط.</p>
      ${body}
      <p class="tiny" style="margin-top:12px">المصدر: ${esc(window.DATA.SOURCES.unicefVac.name)}</p>
    </div>`;
}

// ---------- الأم ----------
function viewMother() {
  const sleeps = S.mother.sleep || [], moods = S.mother.moods || [], epds = S.mother.epds || [];
  const today = startOfDay(new Date());
  const sleepToday = sleeps.filter(s => new Date(s.start) >= today).reduce((a, s) => a + (s.end ? new Date(s.end) - new Date(s.start) : 0), 0);
  const lastMood = moods.slice().sort((a, b) => new Date(b.t) - new Date(a.t))[0];
  const lastEpds = epds.slice().sort((a, b) => new Date(b.date) - new Date(a.date))[0];
  return `<div class="card">
      <h3>نومك</h3>
      <div class="kv"><span>نمت النهارده</span><b>${sleepToday ? fmtDurShort(sleepToday) : '—'}</b></div>
      <div class="seg" style="margin-top:10px">
        <button data-act="momSleepStart">سجلت نوم</button>
        <button data-act="momSleepStop">صحيت</button>
      </div>
      <p class="tiny" style="margin-top:8px">${S.mother.sleepOpen ? 'سجلنا بداية نومك ' + fmtTime(S.mother.sleepOpen) : 'اضغط «سجلت نوم» قبل ما تنامي.'}</p>
    </div>
    <div class="card">
      <h3>مودك</h3>
      ${lastMood ? `<div class="kv"><span>آخر تسجيل</span><b>${esc(lastMood.mood)} · ${fmtDate(lastMood.t)}</b></div>` : '<p class="muted">مفيش تسجيل لسه.</p>'}
      <div class="seg" style="margin-top:10px;flex-wrap:wrap">
        ${window.DATA.MOOD_TAGS.slice(0, 6).map(t => `<button data-act="mood" data-mood="${t}" style="flex:1 1 30%">${t}</button>`).join('')}
      </div>
    </div>
    <div class="card">
      <h3>مقياس إدنبرة (اكتئاب ما بعد الولادة)</h3>
      ${lastEpds ? `<div class="kv"><span>آخر مرة</span><b>${arNum(lastEpds.score)} من ٣٠ · ${fmtDate(lastEpds.date)}</b></div>
        <p class="tiny">${esc(epdsText(lastEpds.score))}</p>` : '<p class="muted">١٠ أسئلة، دقيقتين. مش تشخيص، بس بيساعدك تعرفي لو محتاجة حد تكلميه.</p>'}
      <button class="btn ghost" data-act="epds">${lastEpds ? 'اعمليه تاني' : 'ابدأي الأسئلة'}</button>
      <p class="tiny" style="margin-top:10px">المصدر: مقياس إدنبرة (Cox وآخرين، ١٩٨٧). النتيجة مش تشخيص، ولو عندك أفكار إيذاء لنفسك اطلبي مساعدة فورًا.</p>
    </div>
    <div class="card">
      <h3>مين بياخد باله منك؟</h3>
      <p class="muted">اكتئاب ما بعد الولادة شائع، ومش ضعف. لو حاسة بحزن مستمر أو قلق أو إنك مش قادرة، الكلام مع دكتورة أو أخصائية نفسية أول خطوة، والكلام مبكرًا بيفرق.</p>
      <p class="tiny">مفيش هنا تشخيص ولا دوا. الأرقام والمقياس للتنبيه بس.</p>
    </div>`;
}
function epdsText(score) {
  if (score >= 13) return 'النتيجة في المدى اللي بيستدعي استشارة متخصصة. اتكلمي مع دكتورة أو أخصائية نفسية قريب.';
  if (score >= 10) return 'النتيجة متوسطة: ممكن يكون فيه اكتئاب بسيط. الأفضل تتكلمي مع متخصصة.';
  return 'النتيجة منخفضة. كمّلي متابعة، ولو حسّيتي بتغيير اعملي المقياس تاني.';
}

// ---------- الإعدادات ----------
function viewSettings() {
  const b = S.baby;
  return `<div class="card">
      <h3>بيانات الرضيع</h3>
      <div class="field"><label>الاسم</label><input id="stName" value="${esc(b.name || '')}"></div>
      <div class="field"><label>تاريخ الميلاد</label><input id="stDob" type="date" value="${b.dob || ''}"></div>
      <div class="field"><label>النوع</label><div class="seg" id="stSex">
        <button data-sex="m" class="${b.sex === 'm' ? 'on' : ''}">ولد</button>
        <button data-sex="f" class="${b.sex === 'f' ? 'on' : ''}">بنت</button></div></div>
      <div class="field"><label>وزن الولادة (كجم)</label><input id="stBw" type="number" step="0.01" inputmode="decimal" value="${b.birthWeight || ''}"></div>
      <button class="btn" data-act="saveBaby">حفظ</button>
    </div>
    <div class="card">
      <h3>مين بيسجل</h3>
      <p class="muted">السجل واحد على الجهاز. كل واحد يختار اسمه عشان تعرفوا مين سجل إيه.</p>
      ${(S.caregivers || []).map(c => `<div class="kv"><span>${esc(c.name)}</span><button class="chip ${S.current === c.id ? 'on' : ''}" data-act="pickCaregiver" data-id="${c.id}">${S.current === c.id ? 'الحالي' : 'اختار'}</button></div>`).join('')}
      <button class="btn ghost small" data-act="addCaregiver">أضف شخص</button>
    </div>
    <div class="card">
      <h3>الوضع</h3>
      <div class="kv"><span>وضع الليل (أحمر خافت)</span><button class="switch ${S.settings.theme === 'night' ? 'on' : ''}" data-act="night" aria-label="وضع الليل"></button></div>
      <div class="kv"><span>تثبيت على الشاشة</span><button class="chip" data-act="install">تثبيت</button></div>
    </div>
    <div class="card">
      <h3>السجل والداتا</h3>
      <button class="btn ghost small" data-act="report">تقرير الدكتور PDF</button>
      <button class="btn ghost small" data-act="exportData">نزّل نسخة من السجل</button>
      <button class="btn ghost small" data-act="importData">رجّع نسخة (كود أو ملف)</button>
      <button class="btn ghost small" data-act="oldImport">استيراد من تطبيق قديم (Nara، Huckleberry…)</button>
      <button class="btn ghost small" data-act="mqData">بيانات ماوقعي (تبادل مع تطبيقاتك)</button>
      <p class="tiny">النسخة بتفتح على أي جهاز بنفس التطبيق. مفيش حساب ولا سيرفر: اللي معاه الكود معاه السجل.</p>
    </div>
    <div class="card">
      <h3>مصادر الأرقام</h3>
      ${Object.values(window.DATA.SOURCES).filter(s => s.url && s.name).map(s => `<div class="kv"><span class="tiny">${esc(s.name)}</span><a class="link tiny" href="${s.url}" target="_blank" rel="noopener">المصدر</a></div>`).join('')}
    </div>
    <div class="card">
      <h3>عن التطبيق</h3>
      <p class="muted">تطبيق مجاني، من غير إعلانات ولا حساب. كل حاجة بتتحفظ على جهازك، وبيشتغل بدون إنترنت بعد أول فتح. مفيش تشخيص ولا بديل عن الدكتور: العلامات بتنبّه بس، وكل رقم جنبه مصدره.</p>
      <p class="tiny">الصوت: التسجيل بالكلام بيستخدم محرك الكلام في متصفح الموبايل، واللي ممكن يحتاج إنترنت وممكن يبعت الصوت لخدمة الشركة المصنعة للموبايل. باقي التطبيق أوفلاين بالكامل.</p>
      <button class="btn danger small" data-act="reset">مسح كل الداتا</button>
    </div>`;
}

// ---------- شيت ----------
function openSheet(title, body, onMount) {
  const root = $('#sheet-root');
  root.innerHTML = `<div class="sheet-back" data-act="closeSheet"></div>
    <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="handle"></div><h2>${esc(title)}</h2>${body}</div>`;
  requestAnimationFrame(() => { root.querySelector('.sheet-back').classList.add('show'); root.querySelector('.sheet').classList.add('show'); });
  if (onMount) onMount(root);
}
function closeSheet() { const root = $('#sheet-root'); root.innerHTML = ''; }

function logForm(type) {
  const now = new Date();
  const t = `<div class="field"><label>الوقت</label><input id="fTime" type="time" value="${pad(now.getHours())}:${pad(now.getMinutes())}"></div>`;
  const note = `<div class="field"><label>ملاحظة (اختياري)</label><input id="fNote" placeholder=""></div>`;
  const forms = {
    bottle: `<div class="field"><label>الكمية (مل)</label><input id="fMl" type="number" inputmode="numeric" value="90"></div>
      <div class="field"><label>النوع</label><div class="seg" id="fKind"><button data-v="breast" class="on">لبن متشطف</button><button data-v="formula">صناعي</button></div></div>`,
    diaper: `<div class="field"><label>النوع</label><div class="seg" id="fDiaper"><button data-v="wet" class="on">مبلولة</button><button data-v="dirty">وسخة</button><button data-v="both">الاتنين</button></div></div>`,
    weight: `<div class="field"><label>الوزن (كجم)</label><input id="fKg" type="number" step="0.01" inputmode="decimal" placeholder="4.20"></div>`,
    length: `<div class="field"><label>الطول (سم)</label><input id="fCm" type="number" step="0.1" inputmode="decimal" placeholder="54"></div>`,
    head: `<div class="field"><label>محيط الرأس (سم)</label><input id="fCm" type="number" step="0.1" inputmode="decimal" placeholder="37"></div>`,
    temp: `<div class="field"><label>الحرارة (°مئوية)</label><input id="fC" type="number" step="0.1" inputmode="decimal" placeholder="37.2"></div>`,
    med: `<div class="field"><label>اسم الدوا</label><input id="fName" placeholder=""></div><div class="field"><label>الجرعة</label><input id="fDose" placeholder="مثال: ٢٫٥ مل"></div>`,
    solid: `<div class="field"><label>الأكل</label><input id="fFood" placeholder="مثال: بطاطا مهروسة"></div>`,
    pump: `<div class="field"><label>الكمية (مل)</label><input id="fMl" type="number" inputmode="numeric"></div><div class="field"><label>الناحية</label><div class="seg" id="fSide"><button data-v="left" class="on">شمال</button><button data-v="right">يمين</button><button data-v="both">الاتنين</button></div></div>`,
    tummy: `<div class="field"><label>المدة (دقيقة)</label><input id="fMin" type="number" inputmode="numeric" value="5"></div>`,
    note: `<div class="field"><label>الملاحظة</label><textarea id="fNote2" rows="3"></textarea></div>`
  };
  return (forms[type] || '') + t + (type === 'note' ? '' : note) + `<button class="btn" data-act="saveLog" data-type="${type}">حفظ</button>`;
}

// ---------- الصوت ----------
function voiceSheet() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  openSheet('سجّل بصوتك', `
    <p class="muted">قول مثلاً: «رضعت ١٥ دقيقة شمال» أو «حفاضة مبلولة» أو «نام».</p>
    <div class="field"><input id="vText" placeholder="أو اكتبها هنا"></div>
    <button class="btn" data-act="parseVoice">افهمها</button>
    ${SR ? `<button class="btn ghost" data-act="listen">${'اسمّع'} 🎤</button>` : `<p class="tiny">المتصفح ده مش بيدعم التسجيل بالكلام. اكتب في الخانة فوق.</p>`}
    <div id="vOut"></div>
    <p class="tiny" style="margin-top:12px">التسجيل بالكلام بيستخدم محرك المتصفح، وممكن يحتاج إنترنت.</p>`, root => {
    if (SR) {
      const btn = root.querySelector('[data-act=listen]');
      btn.addEventListener('click', () => {
        const rec = new SR(); rec.lang = 'ar-EG'; rec.interimResults = false; rec.maxAlternatives = 1;
        btn.textContent = 'بسمع...';
        rec.onresult = e => { $('#vText').value = e.results[0][0].transcript; btn.textContent = 'اسمّع تاني'; parseVoice(); };
        rec.onerror = () => { btn.textContent = 'مش سامع — اكتب'; };
        rec.onend = () => { if (btn.textContent === 'بسمع...') btn.textContent = 'اسمّع'; };
        rec.start();
      });
    }
  });
}
function normalizeAr(s) {
  return (s || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[\u064B-\u0652]/g, '').trim();
}
function arWordsToNum(s) {
  const map = { 'نص': .5, 'نصف': .5, 'واحد': 1, 'اثنين': 2, 'اتنين': 2, 'ثلاثه': 3, 'تلاته': 3, 'اربعه': 4, 'خمسه': 5, 'سته': 6, 'سبعه': 7, 'تمانيه': 8, 'تسعه': 9, 'عشره': 10, 'عشرين': 20, 'خمستاشر': 15, 'خمسه عشر': 15, 'تلاتين': 30, 'اربعين': 40 };
  let out = s;
  Object.keys(map).forEach(k => { out = out.replace(new RegExp('\\b' + k + '\\b', 'g'), String(map[k])); });
  return out;
}
function parseVoice() {
  const raw = ($('#vText') || {}).value || '';
  const s = arWordsToNum(normalizeAr(raw));
  const out = $('#vOut');
  const num = (re) => { const m = s.match(re); return m ? parseFloat(m[1].replace(',', '.')) : null; };
  const res = [];
  const side = /شمال/.test(s) ? 'left' : /يمين/.test(s) ? 'right' : null;
  if (/رضع|رضاعه|رضاع/.test(s)) {
    let min = num(/(\d+(?:[.,]\d+)?)\s*(?:دقيق|دق|دقيقه)/);
    if (min == null && /نص ساعه|نصف ساعه/.test(s)) min = 30;
    if (min == null && /ساعه/.test(s)) min = 60;
    if (min == null) min = 15;
    res.push({ type: 'nurse', label: 'رضاعة ' + arNum(min) + ' دقيقة ' + (side === 'right' ? 'يمين' : 'شمال'), data: { left: side === 'right' ? 0 : min * 60, right: side === 'right' ? min * 60 : 0, total: min * 60, lastSide: side || 'left' } });
  }
  if (/حفاض|حفاظ|بامبرز/.test(s)) {
    const kind = /مبلول|بول|مبلله/.test(s) && /وسخ|براز|خرا/.test(s) ? 'both' : /وسخ|براز|خرا/.test(s) ? 'dirty' : 'wet';
    res.push({ type: 'diaper', label: kind === 'both' ? 'حفاضة مبلولة ووسخة' : kind === 'wet' ? 'حفاضة مبلولة' : 'حفاضة وسخة', data: { kind } });
  }
  if (/نام|نوم|نعس/.test(s) && !/صح[يى]/.test(s)) {
    let min = num(/(\d+(?:[.,]\d+)?)\s*(?:دقيق|دق)/);
    res.push({ type: 'sleep', label: min ? 'نوم ' + arNum(min) + ' دقيقة' : 'بدأ نوم', data: min ? { minutes: min } : {} });
  }
  if (/ببرون|زجاج|صناعي|مل/.test(s)) {
    const ml = num(/(\d+)\s*مل/);
    if (ml) res.push({ type: 'bottle', label: 'ببرونة ' + arNum(ml) + ' مل', data: { ml, kind: /صناعي/.test(s) ? 'formula' : 'breast' } });
  }
  if (/وزن/.test(s)) {
    const kg = num(/(\d+(?:[.,]\d+)?)\s*(?:كيلو|كجم|كج)/);
    if (kg) res.push({ type: 'weight', label: 'وزن ' + arNum(kg) + ' كجم', data: { kg } });
  }
  if (/حرار/.test(s)) {
    const c = num(/(\d+(?:[.,]\d+)?)/);
    if (c) res.push({ type: 'temp', label: 'حرارة ' + arNum(c) + '°', data: { c } });
  }
  if (!res.length) { out.innerHTML = `<div class="voice-out">مش فاهم الجملة. جرّب: «رضعت ١٥ دقيقة شمال» أو «حفاضة مبلولة».</div>`; return; }
  out.innerHTML = `<div class="voice-out"><div class="tiny">اللي فهمته:</div>${res.map(r => `<div class="ok">${esc(r.label)}</div>`).join('')}
    <button class="btn small" data-act="confirmVoice" data-payload='${esc(JSON.stringify(res))}'>سجّل</button></div>`;
}

// ---------- وضع الليل ----------
function nightOverlay(show) {
  let el = $('#night');
  if (!el) { el = document.createElement('div'); el.id = 'night'; document.body.appendChild(el); }
  if (!show) { el.classList.remove('show'); el.innerHTML = ''; document.body.classList.remove('night-on'); return; }
  const p = pending();
  const lastFeed = [lastOf('nurse'), lastOf('bottle')].filter(Boolean).sort(byTimeDesc)[0];
  el.innerHTML = `<button class="exit" data-act="nightOff">اقفل</button>
    <div class="hint">${lastFeed ? 'آخر رضعة ' + fmtTime(lastFeed.t) : 'لسه مفيش رضعة'}</div>
    <button class="mega" data-act="${p && p.kind === 'nurse' ? 'stopNurse' : 'nurseStart'}">
      ${p && p.kind === 'nurse' ? fmtDurShort(nurseTotals(p).total) : 'رضعة'}
      <small>${p && p.kind === 'nurse' ? 'دوس خلصت' : 'دوسة واحدة'}</small>
    </button>
    <div class="side">
      <button data-act="nurseSide" data-side="left" class="${p && p.side === 'left' ? 'on' : ''}">شمال</button>
      <button data-act="nurseSide" data-side="right" class="${p && p.side === 'right' ? 'on' : ''}">يمين</button>
    </div>
    <div class="side"><button data-act="nightDiaper" style="width:230px">حفاضة</button></div>`;
  el.classList.add('show'); document.body.classList.add('night-on');
}

// ---------- إدنبرة ----------
function epdsSheet() {
  const answers = new Array(10).fill(null);
  const body = `<p class="muted">آخر أسبوع، مش النهارده بس. اختاري أقرب إجابة لحالتك.</p>
    ${window.DATA.EPDS.map((item, i) => `<div class="field"><label>${arNum(i + 1)}. ${esc(item.q)}</label>
      <div class="seg" style="flex-direction:column">${item.a.map((a, j) => `<button data-epds="${i}" data-v="${j}" style="text-align:start">${esc(a)}</button>`).join('')}</div></div>`).join('')}
    <button class="btn" data-act="epdsSubmit">احسبي النتيجة</button>
    <p class="tiny">مقياس إدنبرة مش تشخيص. لو خطر في بالك إيذاء نفسك، ده مش وقت انتظار: اتكلمي مع حد فورًا أو اطلبي مساعدة طبية.</p>`;
  openSheet('مقياس إدنبرة', body, root => {
    root.querySelectorAll('[data-epds]').forEach(btn => btn.addEventListener('click', () => {
      const i = +btn.dataset.epds, v = +btn.dataset.v;
      answers[i] = v;
      btn.parentElement.querySelectorAll('button').forEach(b => b.classList.remove('on'));
      btn.classList.add('on');
    }));
    root.querySelector('[data-act=epdsSubmit]').addEventListener('click', () => {
      if (answers.some(a => a === null)) { toast('جاوبي على العشرة'); return; }
      const score = answers.reduce((a, b) => a + b, 0);
      S.mother.epds.push({ id: uid(), date: new Date().toISOString(), answers, score });
      save(); closeSheet(); render();
      if (answers[9] > 0) {
        openSheet('مهم', `<div class="alert danger"><div><b>في إجابة على سؤال إيذاء النفس</b>ده مش تشخيص، لكنه علامة إنك محتاجة حد دلوقتي. اتكلمي مع شخص تثقي فيه أو دكتورة أو خط نجدة فورًا، ومتسيبيش نفسك لوحدك.</div></div>
          <button class="btn ghost" data-act="closeSheet">تمام</button>`);
      } else {
        toast('النتيجة: ' + arNum(score) + ' من ٣٠');
      }
    });
  });
}

// ---------- التصدير ----------
function exportData() {
  const data = JSON.stringify(S);
  const blob = new Blob([data], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'sijil-' + dayKey(new Date()) + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  const code = btoa(unescape(encodeURIComponent(data)));
  openSheet('نسخة من السجل', `<p class="muted">الملف اتنزّل. وده كود لو حبيت تفتح السجل على جهاز تاني: الصقه في «رجّع نسخة».</p>
    <textarea rows="6" readonly>${code}</textarea>
    <button class="btn ghost" data-act="copyCode" data-code="${code.slice(0, 20)}">انسخ الكود</button>`,
    root => { const btn = root.querySelector('[data-act=copyCode]'); btn.addEventListener('click', () => { const ta = root.querySelector('textarea'); ta.select(); document.execCommand('copy'); toast('اتنسخ'); }); });
}
function importSheet() {
  openSheet('رجّع نسخة', `<div class="field"><label>الصق الكود</label><textarea id="imCode" rows="5"></textarea></div>
    <button class="btn" data-act="doImport">رجّع</button>
    <div class="field"><label>أو اختار ملف النسخة</label><input id="imFile" type="file" accept="application/json"></div>`,
    root => { root.querySelector('#imFile').addEventListener('change', e => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader(); r.onload = () => { try { applyImport(r.result); } catch (err) { toast('الملف مش مقروء'); } }; r.readAsText(f);
    }); });
}
function applyImport(text) {
  let d;
  try { d = JSON.parse(text); } catch (e) { d = JSON.parse(decodeURIComponent(escape(atob(text.trim())))); }
  if (!d || !d.baby) throw new Error('bad');
  S = Object.assign(DEFAULT(), d); save(); closeSheet(); render(); toast('السجل رجع');
}

// ---------- أحداث ----------
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const act = el.dataset.act;
  switch (act) {
    case 'nav': S.view = el.dataset.view; if (S.view === 'log') logDays = 3; render(); window.scrollTo(0, 0); break;
    case 'night': {
      const on = S.settings.theme !== 'night';
      S.settings.theme = on ? 'night' : 'auto'; save(); applyTheme(); render(); nightOverlay(on); break;
    }
    case 'nightOff': S.settings.theme = 'auto'; save(); applyTheme(); nightOverlay(false); render(); break;
    case 'nightDiaper': addLog('diaper', { kind: 'wet' }); toast('حفاضة مبلولة اتسجلت'); nightOverlay(true); break;
    case 'nurseSide': S.settings.lastSide = el.dataset.side; save(); if (pending() && pending().kind === 'nurse') { const p = pending(); if (p.side !== el.dataset.side) switchSide(); } else startNurse(el.dataset.side); nightOverlay(true); break;
    case 'nurseStart': if (pending() && pending().kind === 'nurse') { stopNurse(); } else { startNurse(S.settings.lastSide); } break;
    case 'sleepStart': if (pending() && pending().kind === 'sleep') stopSleep(); else startSleep(); break;
    case 'switch': switchSide(); break;
    case 'stopNurse': stopNurse(); if ($('#night') && $('#night').classList.contains('show')) nightOverlay(true); break;
    case 'stopSleep': stopSleep(); break;
    case 'log': openSheet('تسجيل ' + (TYPE_LABEL[el.dataset.type] || ''), logForm(el.dataset.type), root => {
      root.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => { b.parentElement.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); }));
    }); break;
    case 'saveLog': saveLog(el.dataset.type); break;
    case 'openLog': openLogSheet(el.dataset.id); break;
    case 'delLog': delLog(el.dataset.id); closeSheet(); render(); toast('اتمسح'); break;
    case 'filter': S.logFilter = el.dataset.type; logDays = 3; render(); break;
    case 'metric': S.growthMetric = el.dataset.metric; render(); break;
    case 'toggleVac': { const id = el.dataset.id; if (S.vaccines[id]) delete S.vaccines[id]; else S.vaccines[id] = new Date().toISOString(); save(); render(); break; }
    case 'voice': voiceSheet(); break;
    case 'listen': break;
    case 'parseVoice': parseVoice(); break;
    case 'confirmVoice': { JSON.parse(el.dataset.payload).forEach(r => { if (r.type === 'sleep' && r.data.minutes) { const end = new Date(); const start = new Date(end.getTime() - r.data.minutes * MIN); addLog('sleep', {}, start.toISOString(), end.toISOString()); } else addLog(r.type, r.data); }); closeSheet(); render(); toast('اتسجل'); break; }
    case 'saveBaby': saveBaby(); break;
    case 'pickCaregiver': S.current = el.dataset.id; save(); render(); break;
    case 'addCaregiver': addCaregiverSheet(); break;
    case 'report': doReport(); break;
    case 'exportData': exportData(); break;
    case 'oldImport': if (window.BRIDGE) window.BRIDGE.openOldImport(); else toast('الاستيراد مش متاح'); break;
    case 'mqData': toast('الزرار العائم «البيانات» تحت'); break;
    case 'importData': importSheet(); break;
    case 'doImport': { try { applyImport($('#imCode').value); } catch (err) { toast('الكود مش مقروء'); } break; }
    case 'install': installApp(); break;
    case 'reset': if (confirm('هل تمسح كل السجل من الجهاز؟ مش هيبقى فيه نسخة تانية.')) { localStorage.removeItem(KEY); S = DEFAULT(); save(); render(); } break;
    case 'epds': epdsSheet(); break;
    case 'mood': S.mother.moods.push({ id: uid(), t: new Date().toISOString(), mood: el.dataset.mood }); save(); render(); toast('اتسجل'); break;
    case 'momSleepStart': S.mother.sleepOpen = new Date().toISOString(); save(); render(); break;
    case 'momSleepStop': if (S.mother.sleepOpen) { S.mother.sleep.push({ id: uid(), start: S.mother.sleepOpen, end: new Date().toISOString() }); S.mother.sleepOpen = null; save(); render(); toast('اتسجل نومك'); } break;
    case 'closeSheet': closeSheet(); break;
  }
});
document.addEventListener('click', e => { const b = e.target.closest('[data-sex]'); if (b) { b.parentElement.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); } });

function saveLog(type) {
  const now = new Date();
  const timeVal = ($('#fTime') || {}).value;
  let t = new Date();
  if (timeVal) { const [h, m] = timeVal.split(':').map(Number); t.setHours(h, m, 0, 0); }
  if (t > new Date(Date.now() + MIN)) t.setDate(t.getDate() - 1);
  const note = ($('#fNote') || {}).value || '';
  const g = id => { const el = $(id); return el ? el.value : null; };
  const segVal = sel => { const el = $(sel); const on = el && el.querySelector('button.on'); return on ? on.dataset.v : null; };
  let data = { note };
  switch (type) {
    case 'bottle': data = Object.assign(data, { ml: +g('#fMl') || 0, kind: segVal('#fKind') || 'breast' }); break;
    case 'diaper': data = Object.assign(data, { kind: segVal('#fDiaper') || 'wet' }); break;
    case 'weight': if (!g('#fKg')) { toast('اكتب الوزن'); return; } data = Object.assign(data, { kg: +g('#fKg') }); break;
    case 'length': case 'head': if (!g('#fCm')) { toast('اكتب القياس'); return; } data = Object.assign(data, { cm: +g('#fCm') }); break;
    case 'temp': if (!g('#fC')) { toast('اكتب الحرارة'); return; } data = Object.assign(data, { c: +g('#fC') }); break;
    case 'med': data = Object.assign(data, { name: g('#fName') || '', dose: g('#fDose') || '' }); break;
    case 'solid': data = Object.assign(data, { food: g('#fFood') || '' }); break;
    case 'pump': data = Object.assign(data, { ml: +g('#fMl') || 0, side: segVal('#fSide') || 'both' }); break;
    case 'tummy': data = Object.assign(data, { min: +g('#fMin') || 0 }); break;
    case 'note': data = { note: ($('#fNote2') || {}).value || '' }; break;
  }
  addLog(type, data, t.toISOString());
  if (type === 'weight' && !S.baby.birthWeight && logsOf('weight').length === 1) { S.baby.birthWeight = +data.kg; save(); }
  closeSheet(); render(); toast('اتسجل');
}
function openLogSheet(id) {
  const l = S.logs.find(x => x.id === id); if (!l) return;
  openSheet(TYPE_LABEL[l.type] || 'حدث', `<div class="kv"><span>الوقت</span><b>${fmtDate(l.t)} · ${fmtTime(l.t)}</b></div>
    <div class="kv"><span>التفاصيل</span><b>${esc(logDetail(l))}</b></div>
    ${l.end ? `<div class="kv"><span>النهاية</span><b>${fmtTime(l.end)}</b></div>` : ''}
    ${l.note ? `<div class="kv"><span>ملاحظة</span><b>${esc(l.note)}</b></div>` : ''}
    <div class="kv"><span>سجله</span><b>${esc((S.caregivers.find(c => c.id === l.by) || {}).name || '—')}</b></div>
    <button class="btn danger small" data-act="delLog" data-id="${l.id}">امسح الحدث</button>`);
}
function addCaregiverSheet() {
  openSheet('أضف شخص', `<div class="field"><label>الاسم</label><input id="cgName" placeholder="مثال: بابا / تيتا"></div>
    <button class="btn" data-act="saveCaregiver">حفظ</button>`);
  document.querySelector('[data-act=saveCaregiver]')?.addEventListener('click', () => {
    const n = ($('#cgName') || {}).value; if (!n) return;
    const c = { id: uid(), name: n }; S.caregivers.push(c); S.current = c.id; save(); closeSheet(); render(); toast('اتضاف');
  });
}
function saveBaby() {
  const name = ($('#stName') || $('#obName') || {}).value || '';
  const dob = ($('#stDob') || $('#obDob') || {}).value || '';
  const bw = ($('#stBw') || $('#obBw') || {}).value;
  const sexEl = document.querySelector('#stSex button.on, #obSex button.on');
  if (!dob) { toast('تاريخ الميلاد مطلوب'); return; }
  S.baby.name = name.trim(); S.baby.dob = dob; S.baby.sex = sexEl ? sexEl.dataset.sex : 'm';
  if (bw) S.baby.birthWeight = +bw;
  save(); render(); toast('اتحفظ');
}
function doReport() {
  if (!S.baby.dob) { toast('سجل تاريخ الميلاد الأول'); return; }
  try { toast('بيتجهز التقرير...'); Promise.resolve(window.REPORT.generate(S)).catch(function (e) { toast('مش عارف أعمل التقرير: ' + e.message); }); } catch (e) { toast('مش عارف أعمل التقرير: ' + e.message); }
}
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; });
function installApp() {
  if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt = null; return; }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  openSheet('تثبيت التطبيق', ios
    ? `<p class="muted">من سفاري: زرار المشاركة (المربع اللي فيه سهم) ← «إضافة إلى الشاشة الرئيسية» ← إضافة.</p>`
    : `<p class="muted">من كروم: القائمة (٣ نقط) ← «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».</p>
       <p class="tiny">لو الزرار مش ظاهر، افتح التطبيق من اللينك في كروم على الأندرويد وجرب تاني.</p>`);
}
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

// ---------- بدء ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
render();
window.APP = { S: () => S, render, addLog, savePublic: save };
if (window.BRIDGE) { try { window.BRIDGE.init(); } catch (e) { console.warn('bridge', e); } }
})();
