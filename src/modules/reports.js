function computeSavingsAnalytics() {
  const rfqs = [...new Set(globalThis.db.quotes.map(q => q.rfq).filter(Boolean))];
  const fx = globalThis.getFxConfig();
  const baseCur = fx.base || 'USD';
  const rows = [];
  let totalSavings = 0;
  let totalSpend = 0;
  let skipped = 0;
  const vendorWins = {};

  rfqs.forEach(rfq => {
    const group = globalThis.db.quotes.filter(q => q.rfq === rfq);
    const winner = group.find(q => q.awarded);
    if (!winner) return;

    // أسعار الصرف المثبّتة وقت الترسية؛ تُستخدم لجميع عروض الطلب كي تبقى المقارنة متسقة
    const rates = winner.fxSnapshot?.ratesToUSD;
    const getQTotal = q => q.totals?.total ?? globalThis.totals(q.items || [], q.discount, q.tax).total;
    const unifiedTotals = group.map(q => globalThis.convertCurrency(getQTotal(q), q.currency, baseCur, rates));
    const winUnified = globalThis.convertCurrency(getQTotal(winner), winner.currency, baseCur, rates);
    if (!Number.isFinite(winUnified) || unifiedTotals.some(v => !Number.isFinite(v))) { skipped++; return; }

    const maxUnified = Math.max(...unifiedTotals);
    const savedUnified = Math.max(0, maxUnified - winUnified);
    const pct = maxUnified > 0 ? ((savedUnified / maxUnified) * 100).toFixed(1) : '0.0';

    totalSavings += savedUnified;
    totalSpend += winUnified;
    vendorWins[winner.supplier] = (vendorWins[winner.supplier] || 0) + 1;

    rows.push({
      rfq,
      winner: winner.supplier,
      bidders: group.length,
      maxPrice: maxUnified,
      winPrice: winUnified,
      saved: savedUnified,
      pct,
      currency: baseCur,
      legacy: !!winner.fxSnapshot?.legacy
    });
  });

  return { rows, totalSavings, totalSpend, vendorWins, baseCur, skipped };
}

function renderReports() {
  globalThis.renderOperationalReports();
  const { rows, totalSavings, totalSpend, vendorWins, baseCur, skipped } = globalThis.computeSavingsAnalytics();

  globalThis.$('repAwardedDeals').textContent = rows.length;
  globalThis.$('repTotalSpend').textContent = globalThis.fmt(totalSpend) + ' ' + globalThis.currencyLabel(baseCur);
  globalThis.$('repTotalSavings').textContent = globalThis.fmt(totalSavings) + ' ' + globalThis.currencyLabel(baseCur);
  globalThis.$('repSpendSub').textContent = `موحّد بالـ ${globalThis.currencyLabel(baseCur)}`;
  globalThis.$('repSavingsSub').textContent = `موحّد بالـ ${globalThis.currencyLabel(baseCur)}`;

  const topEntry = Object.entries(vendorWins).sort((a, b) => b[1] - a[1])[0];
  globalThis.$('repTopVendor').textContent = topEntry ? topEntry[0] : '—';
  globalThis.$('repTopVendorCount').textContent = topEntry ? `${topEntry[1]} ترسيات معتمدة` : 'لا توجد ترسيات بعد';

  const notes = [];
  if (rows.some(r => r.legacy)) notes.push('* ترسيات قديمة ثُبّتت بسعر الصرف المسجل وقت ترقية البرنامج إلى v3.3؛ الترسيات الجديدة تُثبّت سعر الصرف لحظة الاعتماد.');
  if (skipped) notes.push(`⚠ تعذر احتساب ${skipped} ترسية بسبب سعر صرف غير صالح لإحدى العملات.`);
  if (globalThis.$('repFxNote')) globalThis.$('repFxNote').textContent = notes.join(' ');

  globalThis.$('reportsTableBody').innerHTML = rows.length ? rows.map(r => `
    <tr>
      <td><b>${globalThis.esc(r.rfq)}</b>${r.legacy ? ' *' : ''}</td>
      <td>${globalThis.esc(r.winner)}</td>
      <td>${r.bidders} عروض</td>
      <td style="color:var(--red)">${globalThis.fmt(r.maxPrice)}</td>
      <td style="font-weight:bold;color:var(--navy)">${globalThis.fmt(r.winPrice)}</td>
      <td style="font-weight:bold;color:var(--green)">+ ${globalThis.fmt(r.saved)}</td>
      <td><span class="pill pill-green">${r.pct}%</span></td>
      <td>${globalThis.esc(globalThis.currencyLabel(r.currency))}</td>
    </tr>
  `).join('') : '<tr><td colspan="8" class="empty">لم يتم اعتماد أي ترسية بعد. انتقل إلى «مقارنة الأسعار» واضغط على «ترسية واعتماد هذا العرض».</td></tr>';
}

function exportReportsCSV() {
  const { rows, baseCur } = globalThis.computeSavingsAnalytics();
  if (!rows.length) { globalThis.toast('لا توجد بيانات ترسيات لتصديرها'); return; }
  
  const headers = ['مرجع RFQ', 'المورد الفائز', 'عدد العروض', `أعلى سعر مقدم (${baseCur})`, `السعر المعتمد (${baseCur})`, `قيمة التوفير (${baseCur})`, 'نسبة التوفير %'];
  
  const cleanCsvField = str => {
    let s = String(str ?? '').replace(/"/g, '""');
    if (/^[=+@\-]/.test(s)) s = "'" + s;
    return `"${s}"`;
  };

  const csvLines = [
    headers.join(','),
    ...rows.map(r => [
      cleanCsvField(r.rfq),
      cleanCsvField(r.winner),
      r.bidders,
      r.maxPrice.toFixed(2),
      r.winPrice.toFixed(2),
      r.saved.toFixed(2),
      r.pct
    ].join(','))
  ];

  const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `labby-savings-report-${globalThis.getLocalDateStr()}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
  globalThis.toast('تم تصدير تقرير التوفير بصيغة CSV المتوافقة مع Excel');
}

// ==================== 10. SETTINGS & ACCURATE STORAGE METER ====================

export { computeSavingsAnalytics, renderReports, exportReportsCSV };
