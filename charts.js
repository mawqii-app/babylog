/* رسم منحنيات النمو على معايير منظمة الصحة العالمية */
window.CHART = (function () {
  const P = [3, 15, 50, 85, 97];
  const Z = { 3: -1.88079, 15: -1.03643, 50: 0, 85: 1.03643, 97: 1.88079 };

  function lms(metric, sex, m) {
    const t = window.WHO[metric][sex === 'f' ? 'g' : 'b'];
    const key = String(Math.max(0, Math.min(60, Math.round(m))));
    return t[key];
  }
  // قيمة القياس عند مئين معين
  function valueAt(metric, sex, months, pct) {
    const p = lms(metric, sex, months); if (!p) return null;
    const [L, M, S] = p, z = Z[pct];
    return L === 0 ? M * Math.exp(S * z) : M * Math.pow(1 + L * S * z, 1 / L);
  }
  function zScore(metric, sex, months, value) {
    const p = lms(metric, sex, months); if (!p) return null;
    const [L, M, S] = p;
    return L === 0 ? Math.log(value / M) / S : (Math.pow(value / M, L) - 1) / (L * S);
  }
  function normCdf(z) { // تقريب دقيق بدرجة كافية
    const t = 1 / (1 + 0.2316419 * Math.abs(z));
    const d = 0.3989423 * Math.exp(-z * z / 2);
    let p = 1 - d * t * (1.330274 * Math.pow(t, 4) - 1.821256 * Math.pow(t, 3) + 1.781478 * t * t - 0.356538 * t + 0.319382);
    if (z < 0) p = 1 - p;
    return p;
  }
  function percentile(metric, sex, months, value) {
    const z = zScore(metric, sex, months, value);
    if (z === null || !isFinite(z)) return null;
    return Math.max(0.1, Math.min(99.9, normCdf(z) * 100));
  }

  const META = {
    wfa: { title: 'الوزن للعمر', unit: 'كجم', y: [2, 20] },
    lhfa: { title: 'الطول للعمر', unit: 'سم', y: [44, 112] },
    hcfa: { title: 'محيط الرأس للعمر', unit: 'سم', y: [32, 54] }
  };

  function drawGrowth(canvas, opts) {
    const { sex, metric, points, maxMonths } = opts;
    const meta = META[metric];
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const W = Math.max(280, rect.width), H = Math.max(240, rect.height);
    canvas.width = W * dpr; canvas.height = H * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const css = getComputedStyle(document.documentElement);
    const ink = css.getPropertyValue('--ink').trim() || '#241d1b';
    const ink2 = css.getPropertyValue('--ink2').trim() || '#6f625c';
    const line = css.getPropertyValue('--line').trim() || '#ece3db';
    const accent = css.getPropertyValue('--accent').trim() || '#1f6f5c';

    const padR = 8, padL = 40, padT = 14, padB = 30;
    const x0 = padL, x1 = W - padR, y0 = padT, y1 = H - padB;
    const maxM = maxMonths || 24;
    const yMin = meta.y[0], yMax = meta.y[1];

    const X = m => x0 + (m / maxM) * (x1 - x0);
    const Y = v => y1 - ((v - yMin) / (yMax - yMin)) * (y1 - y0);

    // شبكة
    ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = ink2; ctx.textAlign = 'center'; ctx.direction = 'ltr';
    const stepM = maxM <= 12 ? 2 : maxM <= 24 ? 3 : 6;
    for (let m = 0; m <= maxM; m += stepM) {
      ctx.beginPath(); ctx.moveTo(X(m), y0); ctx.lineTo(X(m), y1); ctx.stroke();
      ctx.fillText(String(m), X(m), y1 + 16);
    }
    ctx.textAlign = 'right';
    const stepV = (yMax - yMin) / 4;
    for (let i = 0; i <= 4; i++) {
      const v = yMin + i * stepV;
      ctx.beginPath(); ctx.moveTo(x0, Y(v)); ctx.lineTo(x1, Y(v)); ctx.stroke();
      ctx.fillText(String(Math.round(v)), x0 - 6, Y(v) + 4);
    }

    // منحنيات المئينات
    const styles = { 3: [1, .35], 15: [1, .5], 50: [2, 1], 85: [1, .5], 97: [1, .35] };
    P.forEach(pct => {
      ctx.beginPath();
      let started = false;
      for (let m = 0; m <= maxM; m += 0.5) {
        const v = valueAt(metric, sex, m, pct);
        if (v === null) continue;
        if (!started) { ctx.moveTo(X(m), Y(v)); started = true; } else ctx.lineTo(X(m), Y(v));
      }
      const [w, a] = styles[pct];
      ctx.strokeStyle = pct === 50 ? accent : ink2;
      ctx.globalAlpha = a; ctx.lineWidth = w; ctx.stroke(); ctx.globalAlpha = 1;
      // تسمية المئين عند آخر نقطة
      const vEnd = valueAt(metric, sex, maxM, pct);
      if (vEnd !== null) {
        ctx.fillStyle = ink2; ctx.font = '9px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.direction = 'ltr';
        ctx.fillText('P' + pct, x1 - 6, Y(vEnd) - 4);
      }
    });

    // نقاط الطفل
    const pts = (points || []).filter(p => p.months <= maxM + 0.5);
    if (pts.length) {
      ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.beginPath();
      pts.forEach((p, i) => { const x = X(p.months), y = Y(p.value); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      ctx.stroke();
      pts.forEach(p => {
        ctx.beginPath(); ctx.arc(X(p.months), Y(p.value), 4.5, 0, Math.PI * 2);
        ctx.fillStyle = ink; ctx.fill();
        ctx.strokeStyle = css.getPropertyValue('--surface').trim() || '#fff'; ctx.lineWidth = 2; ctx.stroke();
      });
    }

    // محاور العنوان
    ctx.fillStyle = ink2; ctx.font = '11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.direction = 'rtl';
    ctx.fillText('العمر (شهر)', (x0 + x1) / 2, H - 4);
    ctx.save(); ctx.translate(12, (y0 + y1) / 2); ctx.rotate(-Math.PI / 2);
    ctx.fillText(meta.unit, 0, 0); ctx.restore();
  }

  return { drawGrowth, percentile, zScore, valueAt };
})();
