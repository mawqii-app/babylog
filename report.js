/* تقرير الدكتور: صفحات مرسومة على canvas ثم PDF */
window.REPORT = (function () {
  const AR = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
  const ar = s => String(s).replace(/[0-9]/g, d => AR[+d]);
  const pad = n => String(n).padStart(2, '0');
  const DAY = 864e5;

  function fmtD(d) { d = new Date(d); return ar(d.getDate() + '/' + (d.getMonth() + 1)); }
  function fmtT(d) { d = new Date(d); let h = d.getHours(); const ap = h < 12 ? 'ص' : 'م'; h = h % 12 || 12; return ar(h + ':' + pad(d.getMinutes())) + ' ' + ap; }

  function page(W, H) {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H);
    x.direction = 'rtl'; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
    return { c, x, W, H };
  }
  function text(x, str, px, py, size, color, weight, align) {
    x.font = (weight || 400) + ' ' + size + 'px "SF Arabic","Noto Kufi Arabic","Cairo",system-ui,sans-serif';
    x.fillStyle = color || '#241d1b';
    x.textAlign = align || 'right';
    x.fillText(str, px, py);
  }
  function line(x, x1, y1, x2, y2, color, w) {
    x.strokeStyle = color || '#ece3db'; x.lineWidth = w || 1;
    x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke();
  }

  function weekData(S) {
    const now = new Date(); const out = [];
    for (let i = 6; i >= 0; i--) {
      const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i).getTime();
      const to = from + DAY;
      const inDay = t => { const v = new Date(t).getTime(); return v >= from && v < to; };
      const feeds = S.logs.filter(l => (l.type === 'nurse' || l.type === 'bottle') && inDay(l.t));
      const nurseSec = feeds.filter(l => l.type === 'nurse').reduce((a, l) => a + (l.data.total || 0), 0);
      const ml = feeds.filter(l => l.type === 'bottle').reduce((a, l) => a + (+l.data.ml || 0), 0);
      const dia = S.logs.filter(l => l.type === 'diaper' && inDay(l.t));
      const wet = dia.filter(l => l.data.kind === 'wet' || l.data.kind === 'both').length;
      const dirty = dia.filter(l => l.data.kind === 'dirty' || l.data.kind === 'both').length;
      const sleeps = S.logs.filter(l => l.type === 'sleep' && l.end && inDay(l.t));
      const sleepMs = sleeps.reduce((a, l) => a + (new Date(l.end) - new Date(l.t)), 0);
      const temps = S.logs.filter(l => l.type === 'temp' && inDay(l.t)).map(l => +l.data.c);
      out.push({ date: from, feeds: feeds.length, nurseMin: Math.round(nurseSec / 60), ml, wet, dirty, sleepH: +(sleepMs / 36e5).toFixed(1), maxT: temps.length ? Math.max.apply(null, temps) : null });
    }
    return out;
  }

  function drawPage1(S, rows) {
    const { c, x, W, H } = page(1240, 1754);
    const M = 80;
    text(x, 'تقرير متابعة الرضيع', W - M, 110, 44, '#241d1b', 700);
    text(x, 'آخر ٧ أيام', W - M, 158, 24, '#6f625c');
    text(x, 'اتولد في ' + (S.baby.dob || '—') + ' · ' + (S.baby.sex === 'f' ? 'بنت' : 'ولد'), W - M, 196, 22, '#6f625c');
    text(x, (S.baby.name || ''), W - M, 240, 34, '#1f6f5c', 700);
    line(x, M, 268, W - M, 268, '#ece3db', 2);
    text(x, 'اتعمل في ' + new Date().toLocaleDateString('ar-EG') + ' من تطبيق سجل الرضيع', M, 300, 18, '#9c8f88', 400, 'left');

    // جدول
    const cols = ['اليوم', 'رضعات', 'دقايق رضاعة', 'ببرونة (مل)', 'مبلولة', 'وسخة', 'نوم (ساعة)', 'أعلى حرارة'];
    const cw = [180, 120, 170, 170, 130, 120, 160, 180];
    let y = 360;
    let cx = W - M;
    x.font = '600 20px "SF Arabic",system-ui,sans-serif';
    cols.forEach((col, i) => { text(x, col, cx, y, 20, '#6f625c', 600); cx -= cw[i]; });
    y += 16; line(x, M, y, W - M, y, '#241d1b', 2); y += 40;
    rows.forEach(r => {
      const vals = [fmtD(r.date), ar(r.feeds), ar(r.nurseMin), r.ml ? ar(r.ml) : '—', ar(r.wet), ar(r.dirty), ar(r.sleepH), r.maxT != null ? ar(r.maxT) + '°' : '—'];
      cx = W - M;
      vals.forEach((v, i) => { text(x, v, cx, y, 21, i === 0 ? '#241d1b' : '#241d1b', i === 0 ? 600 : 400); cx -= cw[i]; });
      y += 14; line(x, M, y, W - M, y, '#ece3db', 1); y += 38;
    });

    // متوسطات
    const n = rows.length || 1;
    const avg = k => (rows.reduce((a, r) => a + r[k], 0) / n);
    y += 10;
    text(x, 'المتوسط اليومي', W - M, y, 24, '#1f6f5c', 700); y += 40;
    const avgs = [
      ['الرضعات', ar(Math.round(avg('feeds')))],
      ['وقت الرضاعة', ar(Math.round(avg('nurseMin'))) + ' دقيقة'],
      ['الببرونة', ar(Math.round(avg('ml'))) + ' مل'],
      ['حفاضات مبلولة', ar(Math.round(avg('wet')))],
      ['حفاضات وسخة', ar(Math.round(avg('dirty')))],
      ['النوم', ar(avg('sleepH').toFixed(1)) + ' ساعة']
    ];
    avgs.forEach((p, i) => {
      const col = i % 3, row = Math.floor(i / 3);
      const px = W - M - col * 360, py = y + row * 44;
      text(x, p[0] + ': ' + p[1], px, py, 21, '#241d1b', 400);
    });
    y += 120;

    // النمو
    text(x, 'النمو', W - M, y, 26, '#241d1b', 700); y += 36;
    const w = S.logs.filter(l => l.type === 'weight').sort((a, b) => new Date(a.t) - new Date(b.t));
    const ln = S.logs.filter(l => l.type === 'length').sort((a, b) => new Date(a.t) - new Date(b.t));
    const hc = S.logs.filter(l => l.type === 'head').sort((a, b) => new Date(a.t) - new Date(b.t));
    const lastW = w[w.length - 1], lastL = ln[ln.length - 1], lastH = hc[hc.length - 1];
    const months = (S.baby.dob ? (Date.now() - new Date(S.baby.dob)) / (DAY * 30.4375) : null);
    const pct = lastW && months != null ? window.CHART.percentile('wfa', S.baby.sex, months, +lastW.data.kg) : null;
    const lines = [
      'وزن الولادة: ' + (S.baby.birthWeight ? ar(S.baby.birthWeight) + ' كجم' : 'غير مسجل'),
      'آخر وزن: ' + (lastW ? ar(lastW.data.kg) + ' كجم (' + fmtD(lastW.t) + ')' + (pct ? ' — المئين ' + ar(Math.round(pct)) : '') : 'غير مسجل'),
      'آخر طول: ' + (lastL ? ar(lastL.data.cm) + ' سم (' + fmtD(lastL.t) + ')' : 'غير مسجل'),
      'آخر محيط رأس: ' + (lastH ? ar(lastH.data.cm) + ' سم (' + fmtD(lastH.t) + ')' : 'غير مسجل')
    ];
    lines.forEach(l => { text(x, l, W - M, y, 21, '#241d1b', 400); y += 36; });
    y += 16;

    // التطعيمات
    text(x, 'التطعيمات', W - M, y, 26, '#241d1b', 700); y += 36;
    const vacs = window.DATA.VACCINES.map(v => ({ v, due: new Date(new Date(S.baby.dob).getTime() + v.ageDays * DAY), done: S.vaccines[v.id] }));
    const next = vacs.filter(v => !v.done)[0];
    text(x, 'تم: ' + ar(vacs.filter(v => v.done).length) + ' من ' + ar(vacs.length), W - M, y, 21, '#241d1b'); y += 34;
    if (next) { text(x, 'الجاي: ' + next.v.name + ' — ' + fmtD(next.due), W - M, y, 21, '#241d1b'); y += 34; }

    // ملاحظات
    y += 10;
    text(x, 'ملاحظات الأسبوع', W - M, y, 26, '#241d1b', 700); y += 36;
    const notes = S.logs.filter(l => l.note && new Date(l.t) > Date.now() - 7 * DAY).slice(-8);
    if (!notes.length) { text(x, 'مفيش ملاحظات مسجلة', W - M, y, 20, '#9c8f88'); y += 32; }
    notes.forEach(l => { text(x, '• ' + fmtD(l.t) + ' — ' + l.note.slice(0, 70), W - M, y, 19, '#241d1b'); y += 32; });

    text(x, 'التقرير ده سجل، مش تشخيص. القرارات الطبية للدكتور.', M, H - 60, 17, '#9c8f88', 400, 'left');
    return c;
  }

  function drawPage2(S) {
    const { c, x, W, H } = page(1240, 1754);
    const M = 80;
    text(x, 'منحنى الوزن على معايير منظمة الصحة العالمية', W - M, 100, 34, '#241d1b', 700);
    text(x, 'P3 · P15 · P50 · P85 · P97 — النقط السودة قياسات الطفل', W - M, 140, 20, '#6f625c');
    const box = { x: M, y: 200, w: W - 2 * M, h: 700 };
    const chart = document.createElement('canvas');
    chart.width = box.w; chart.height = box.h;
    chart.style.width = box.w + 'px'; chart.style.height = box.h + 'px';
    document.body.appendChild(chart); chart.style.position = 'fixed'; chart.style.left = '-9999px';
    const pts = S.logs.filter(l => l.type === 'weight').map(l => ({ t: new Date(l.t).getTime(), value: +l.data.kg, months: (new Date(l.t) - new Date(S.baby.dob)) / (DAY * 30.4375) })).filter(p => isFinite(p.value) && p.months >= 0).sort((a, b) => a.t - b.t);
    const maxM = Math.max(12, Math.min(60, Math.ceil(((Date.now() - new Date(S.baby.dob)) / (DAY * 30.4375)) / 6) * 6 + 6));
    try { window.CHART.drawGrowth(chart, { sex: S.baby.sex, metric: 'wfa', points: pts, maxMonths: maxM }); } catch (e) { }
    x.drawImage(chart, box.x, box.y);
    chart.remove();
    text(x, 'المصدر: معايير نمو الطفل — منظمة الصحة العالمية', M, H - 110, 18, '#9c8f88', 400, 'left');
    text(x, 'أرقام علامات الأمان: NHS (الحفاضات المبلولة)، الأكاديمية الأمريكية لطب الأطفال (عدد الرضعات والحرارة)، ستانفورد (نزول الوزن ١٠٪).', M, H - 78, 16, '#9c8f88', 400, 'left');
    return c;
  }

  let pdfLoading = null;
  function loadPdf() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
    if (!pdfLoading) {
      pdfLoading = new Promise(function (res, rej) {
        var s = document.createElement('script');
        s.src = 'vendor/jspdf.umd.min.js';
        s.onload = function () {
          if (window.jspdf && window.jspdf.jsPDF) res(window.jspdf.jsPDF);
          else rej(new Error('PDF غير متاح'));
        };
        s.onerror = function () { pdfLoading = null; rej(new Error('مش عارف يحمّل ملف الـPDF — اتأكد إن فيه نت')); };
        document.head.appendChild(s);
      });
    }
    return pdfLoading;
  }

  async function generate(S) {
    const jsPDF = await loadPdf();
    const rows = weekData(S);
    const p1 = drawPage1(S, rows), p2 = drawPage2(S);
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    doc.addImage(p1.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
    doc.addPage();
    doc.addImage(p2.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
    const name = 'baby-report-' + new Date().toISOString().slice(0, 10) + '.pdf';
    doc.save(name);
    return name;
  }
  return { generate, weekData, loadPdf: loadPdf };
})();
