/* ربط التطبيق بأساس ماوقعي: تصدير/استيراد بصيغة واحدة، واستيراد من التطبيقات القديمة */
window.BRIDGE = (function () {
  'use strict';
  const APP_ID = 'babytracker';

  function S() { return window.APP.S(); }
  function commit() { window.APP.savePublic && window.APP.savePublic(); }
  function childId() { return 'child-1'; }

  function read() {
    const s = S();
    const children = (s.baby && (s.baby.dob || s.baby.name)) ? [{ id: childId(), name: s.baby.name || 'الرضيع', birthDate: s.baby.dob || '', sex: s.baby.sex || '' }] : [];
    const byDate = {};
    s.logs.forEach(l => {
      const d = new Date(l.t); const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (!['weight', 'length', 'head'].includes(l.type)) return;
      byDate[key] = byDate[key] || { id: 'g-' + key, childId: childId(), date: key };
      if (l.type === 'weight') byDate[key].weight = +l.data.kg;
      if (l.type === 'length') byDate[key].height = +l.data.cm;
      if (l.type === 'head') byDate[key].head = +l.data.cm;
    });
    const vaccines = Object.keys(s.vaccines || {}).map(k => ({
      id: k, childId: childId(), date: String(s.vaccines[k]).slice(0, 10), name: (window.DATA.VACCINES.find(v => v.id === k) || {}).name || k, done: true
    }));
    return {
      sections: {
        children: children,
        growth: Object.values(byDate),
        milestones: s.milestones || [],
        vaccines: vaccines,
        babylogs: s.logs.map(l => Object.assign({ childId: childId() }, l)),
        motherlog: [{ id: 'mother-1', childId: childId(), sleep: s.mother.sleep || [], moods: s.mother.moods || [], epds: s.mother.epds || [] }]
      },
      settings: { lastSide: s.settings.lastSide, theme: s.settings.theme },
      images: []
    };
  }

  function stamp(l) { return new Date(l.t).toISOString(); }
  function mergeById(list, incoming, key) {
    const map = {};
    list.forEach(x => { if (x && x.id) map[x.id] = x; });
    (incoming || []).forEach(x => {
      if (!x || !x.id) return;
      const cur = map[x.id];
      if (!cur || stamp(x) >= stamp(cur)) map[x.id] = x;
    });
    return Object.keys(map).map(k => map[k]);
  }

  async function write(payload) {
    const s = S();
    const sec = (payload && payload.sections) || {};
    let n = 0;

    // الأطفال
    if (Array.isArray(sec.children) && sec.children.length) {
      const c = sec.children[0];
      if (!s.baby.name && c.name) s.baby.name = c.name;
      if (!s.baby.dob && c.birthDate) s.baby.dob = String(c.birthDate).slice(0, 10);
      if (c.sex && !s.baby.sex) s.baby.sex = /f|بنت|أنثى/i.test(c.sex) ? 'f' : 'm';
      n += sec.children.length;
    }
    // قياسات
    (sec.growth || []).forEach(g => {
      const date = String(g.date || '').slice(0, 10);
      const t = date ? new Date(date + 'T09:00:00').toISOString() : new Date().toISOString();
      const add = (type, val, key) => {
        if (val == null || val === '' || !isFinite(+val)) return;
        const id = 'g-' + (g.id || date) + '-' + key;
        if (s.logs.some(l => l.id === id)) return;
        s.logs.push({ id, type, t, end: null, data: { [key === 'w' ? 'kg' : 'cm']: +val }, by: s.current, note: 'من تطبيق تاني' });
        n++;
      };
      add('weight', g.weight, 'w'); add('length', g.height, 'l'); add('head', g.head, 'h');
    });
    // مراحل
    if (Array.isArray(sec.milestones)) {
      s.milestones = mergeById(s.milestones || [], sec.milestones, 'id');
      n += sec.milestones.length;
    }
    // تطعيمات
    (sec.vaccines || []).forEach(v => {
      if (!v || !v.id) return;
      if (v.done === false) return;
      s.vaccines[v.id] = v.date || new Date().toISOString().slice(0, 10);
      n++;
    });
    // أحداث التطبيق نفسه (نسخة كاملة)
    if (Array.isArray(sec.babylogs)) {
      const have = {}; s.logs.forEach(l => have[l.id] = true);
      sec.babylogs.forEach(l => { if (l && l.id && !have[l.id]) { s.logs.push(l); have[l.id] = true; n++; } });
      s.logs.sort((a, b) => new Date(a.t) - new Date(b.t));
    }
    if (Array.isArray(sec.motherlog) && sec.motherlog.length) {
      const m = sec.motherlog[0];
      s.mother.sleep = mergeById(s.mother.sleep || [], m.sleep || [], 'id');
      s.mother.moods = mergeById(s.mother.moods || [], m.moods || [], 'id');
      s.mother.epds = mergeById(s.mother.epds || [], m.epds || [], 'id');
      n += (m.sleep || []).length + (m.moods || []).length;
    }
    window.APP.savePublic();
    window.APP.render();
    return n;
  }

  function adapter() {
    return window.MawqiiData.adapters.custom(read, write);
  }

  // ---------- استيراد من تطبيق قديم ----------
  const TYPES = [
    { re: /breast|nurs|feed|رضاع|رضع/i, type: 'nurse' },
    { re: /bottle|formula|ببرون|صناع|زجاج/i, type: 'bottle' },
    { re: /sleep|nap|نوم|نام/i, type: 'sleep' },
    { re: /diaper|nappy|حفاض|حفاظ/i, type: 'diaper' },
    { re: /weight|وزن/i, type: 'weight' },
    { re: /height|length|طول/i, type: 'length' },
    { re: /head|رأس|راس/i, type: 'head' },
    { re: /pump|شفط/i, type: 'pump' },
    { re: /solid|food|أكل|اكل/i, type: 'solid' }
  ];
  function mapType(v, note) {
    const s = String(v || '') + ' ' + String(note || '');
    for (const t of TYPES) if (t.re.test(s)) return t.type;
    return 'note';
  }
  function mlOf(amount, unit) {
    if (amount == null || amount === '') return null;
    const a = +amount; if (!isFinite(a)) return null;
    const u = String(unit || '').toLowerCase();
    if (/oz|أونص|اونص/.test(u)) return Math.round(a * 29.5735);
    if (/ml|مل|مليلتر/.test(u)) return Math.round(a);
    return Math.round(a);
  }
  function kgOf(amount, unit) {
    const a = +amount; if (!isFinite(a)) return null;
    const u = String(unit || '').toLowerCase();
    if (/lb|رطل|باوند/.test(u)) return +(a * 0.453592).toFixed(3);
    if (/^g$|جرام|جم/.test(u)) return +(a / 1000).toFixed(3);
    return +a.toFixed(3);
  }
  function hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return 'imp' + Math.abs(h).toString(36); }

  function parseWhen(raw, epoch) {
    if (epoch && isFinite(+epoch) && +epoch > 1e9) {
      const n = +epoch;
      const d = new Date(n > 1e12 ? n : n * 1000);
      if (!isNaN(d.getTime())) return d;
    }
    const s = String(raw || '').trim();
    if (!s) return null;
    let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})(?:[ T](\d{1,2}):(\d{2}))?/);
    if (m) { let y = +m[3]; if (y < 100) y += 2000; return new Date(y, +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)); }
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }

  async function saveRows(rows) {
    const s = S();
    const have = {}; s.logs.forEach(l => have[l.id] = true);
    let added = 0, skipped = 0;
    rows.forEach(r => {
      const type = mapType(r.type, r.note);
      const when = parseWhen(r.date, r.epoch) || new Date(NaN);
      if (isNaN(when.getTime())) { skipped++; return; }
      const id = hash([r.child, when.toISOString(), r.type, r.amount, r.unit, r.note].join('|'));
      if (have[id]) { skipped++; return; }
      let data = { note: r.note || '' };
      let end = null;
      if (type === 'bottle') data.ml = mlOf(r.amount, r.unit) || 0;
      else if (type === 'weight') data.kg = kgOf(r.amount, r.unit);
      else if (type === 'length' || type === 'head') data.cm = r.amount != null ? +r.amount : null;
      else if (type === 'pump') data.ml = mlOf(r.amount, r.unit) || 0;
      else if (type === 'diaper') {
        const txt = String(r.type || '') + ' ' + String(r.note || '');
        data.kind = /both|اتنين|مبلول.*وسخ|wet.*dirty/i.test(txt) ? 'both' : /dirty|وسخ|براز/i.test(txt) ? 'dirty' : 'wet';
      } else if (type === 'sleep') {
        const mins = r.amount != null && /min|دقيق|د/i.test(String(r.unit || '')) ? +r.amount : (r.amount != null && !r.unit ? +r.amount : null);
        if (mins && mins > 0 && mins < 24 * 60) end = new Date(when.getTime() + mins * 60000).toISOString();
        else { end = when.toISOString(); data.note = (data.note ? data.note + ' · ' : '') + 'المدة مش موجودة في الملف'; }
      } else if (type === 'nurse') {
        const mins = r.amount != null ? +r.amount : 0;
        data = Object.assign(data, { left: 0, right: 0, total: mins > 0 ? Math.round(mins * 60) : 0, lastSide: 'left' });
        if (!mins) data.note = (data.note ? data.note + ' · ' : '') + 'المدة مش موجودة في الملف';
      } else if (type === 'note') { /* ملاحظة */ }
      s.logs.push({ id, type, t: when.toISOString(), end, data, by: s.current, note: data.note || '' });
      have[id] = true; added++;
    });
    // تاريخ الميلاد لو الملف فيه
    const bd = rows.find(r => r.birthDate && r.birthDate);
    if (bd && !s.baby.dob) { const d = new Date(bd.birthDate); if (!isNaN(d.getTime())) s.baby.dob = d.toISOString().slice(0, 10); }
    const nm = rows.find(r => r.child && r.child.trim());
    if (nm && !s.baby.name) s.baby.name = nm.child.trim();
    s.logs.sort((a, b) => new Date(a.t) - new Date(b.t));
    window.APP.savePublic(); window.APP.render();
    return { message: 'اتحفظ ' + added + ' صف' + (skipped ? ' · اتشال ' + skipped + ' (مكرر أو تاريخه مش مقروء)' : '') };
  }

  function openOldImport() {
    window.MawqiiImport.open({
      app: APP_ID,
      title: 'استيراد من التطبيق القديم',
      presets: window.MawqiiPresets.forApp(APP_ID),
      targets: [
        { key: 'child', label: 'الطفل', type: 'text', aliases: ['child', 'baby', 'profile', 'name', 'الطفل', 'الاسم'] },
        { key: 'date', label: 'التاريخ والوقت', type: 'text', required: true, aliases: ['date', 'start', 'start date/time', 'time', 'التاريخ', 'الوقت'] },
        { key: 'epoch', label: 'التاريخ بالثواني (لو موجود)', type: 'number', aliases: ['start date/time (epoch)', 'epoch', 'timestamp'] },
        { key: 'type', label: 'النوع', type: 'text', required: true, aliases: ['type', 'activity', 'event', 'النوع', 'النشاط'] },
        { key: 'amount', label: 'الكمية أو المدة', type: 'number', aliases: ['amount', 'quantity', 'volume', 'value', 'الكمية', 'المدة'] },
        { key: 'unit', label: 'الوحدة', type: 'text', aliases: ['unit', 'units', 'الوحدة'] },
        { key: 'note', label: 'ملاحظة', type: 'text', aliases: ['note', 'notes', 'comment', 'ملاحظة', 'ملاحظات'] },
        { key: 'birthDate', label: 'تاريخ ميلاد الطفل', type: 'date', aliases: ['birth date', 'birthday', 'dob', 'تاريخ الميلاد'] }
      ],
      onSave: saveRows
    });
  }

  function init() {
    if (!window.MawqiiData) return;
    window.MawqiiData.mount({
      app: APP_ID,
      adapter: adapter(),
      onImported: () => window.APP.render(),
      extra: [{
        title: 'استيراد من تطبيق قديم',
        text: 'ملف CSV أو Excel من التطبيق اللي كنت بتستخدمه (Nara، Huckleberry، Baby Tracker، Baby Daybook، Talli). بتظبط الأعمدة مرة واحدة، وبتشوف المعاينة قبل الحفظ.',
        label: 'اختار ملف',
        run: openOldImport
      }, {
        title: 'رجّع نسخة كاملة من التطبيق',
        text: 'ملف صدّرته من التطبيق ده قبل كده: بيرجّع الأحداث كلها والأم والقياسات.',
        label: 'اختار ملف النسخة',
        run: () => {
          const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
          inp.onchange = () => {
            const f = inp.files[0]; if (!f) return;
            const r = new FileReader();
            r.onload = async () => {
              try {
                const env = window.MawqiiData.parse(r.result);
                await write(env.payload);
                alert('رجعت النسخة');
              } catch (e) { alert('الملف مش مقروء'); }
            };
            r.readAsText(f);
          };
          inp.click();
        }
      }]
    });
  }
  if (typeof window !== 'undefined' && window.APP) { try { init(); } catch (e) { console.warn('mount', e); } }
  return { init, openOldImport, read, write };
})();
