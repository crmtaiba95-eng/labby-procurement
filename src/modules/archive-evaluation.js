function renderArchive() {
  const q = (globalThis.$('archiveSearch')?.value || '').toLowerCase();
  const st = globalThis.$('archiveStatusFilter')?.value || '';

  const arr = globalThis.db.quotes.filter(x => {
    const matchSt = !st || (st === 'awarded' ? x.awarded : !x.awarded);
    const matchQ = [x.rfq, x.no, x.supplier, x.currency].join(' ').toLowerCase().includes(q);
    return matchSt && matchQ;
  });

  globalThis.$('archiveList').innerHTML = arr.length ? arr.map(x => `
    <div class="item ${x.awarded ? 'winner-card' : ''}">
      <div>
        <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap">
          <strong>${globalThis.esc(x.supplier)}</strong>
          <span class="pill">${globalThis.esc(globalThis.currencyLabel(x.currency))}</span>
          ${x.awarded ? '<span class="pill pill-green">🏆 فائز ومعتمد</span>' : '<span class="pill pill-gray">قيد الدراسة</span>'}
        </div>
        <small>RFQ: ${globalThis.esc(x.rfq)} · رقم العرض: ${globalThis.esc(x.no)} · التاريخ: ${globalThis.esc(x.date || '—')} · البنود: ${(x.items || []).length}</small>
        <small style="color:var(--navy);font-weight:bold">الإجمالي النهائي: ${globalThis.fmt(x.totals?.total)} ${globalThis.esc(globalThis.currencyLabel(x.currency))}</small>
      </div>
      <div class="item-actions">
        <button class="btn-navy btn-sm" data-action="issue-po-quote" data-id="${globalThis.jsArg(x.id)}">🧾 إصدار أمر شراء PO</button>
        <button class="btn-light btn-sm" data-action="load-quote" data-id="${globalThis.jsArg(x.id)}">فتح / تعديل</button>
        <button class="btn-green btn-sm" data-action="print-archived" data-id="${globalThis.jsArg(x.id)}">طباعة PDF</button>
        <button class="btn-red btn-sm" data-action="delete-quote" data-id="${globalThis.jsArg(x.id)}">حذف</button>
      </div>
    </div>
  `).join('') : '<div class="empty">لا توجد عروض محفوظة تطابق البحث في الأرشيف.</div>';
}

function printArchived(id) {
  globalThis.loadQuote(id);
  setTimeout(printQuote, 120);
}

function deleteQuote(id) {
  const q = globalThis.db.quotes.find(x => x.id === id);
  if (!q) return;
  const po = (globalThis.db.purchaseOrders || []).find(p => p.quoteId === id);
  if (po) {
    globalThis.toast(`لا يمكن حذف العرض: صدر عنه أمر الشراء ${po.poNumber}. احذف أمر الشراء أولاً.`);
    return;
  }
  const message = q.awarded
    ? 'هذا هو العرض الفائز لطلبه. سيُحذف وتُلغى الترسية. متابعة؟'
    : 'حذف عرض السعر من الأرشيف؟';
  if (!confirm(message)) return;
  globalThis.db.quotes = globalThis.db.quotes.filter(x => x.id !== id);
  if (q.awarded) {
    const pr = globalThis.db.requests.find(r => r.rfq === q.rfq);
    if (pr) pr.status = globalThis.db.quotes.some(x => x.rfq === q.rfq) ? 'قيد التسعير' : 'مفتوح';
  }
  if (globalThis.editingQuote === id) { globalThis.editingQuote = null; globalThis.updateQuoteEditorUI(); }
  globalThis.persist();
  globalThis.toast('تم حذف العرض من الأرشيف');
}

// ==================== 8. VENDOR EVALUATION ====================
function fillEvalSuppliers() {
  const sel = globalThis.$('evalSupplierSelect');
  if (!sel) return;
  const old = sel.value;
  sel.innerHTML = globalThis.db.suppliers.map(s => `<option value="${globalThis.esc(s.id)}">${globalThis.esc(s.name)}</option>`).join('');
  if (old && globalThis.db.suppliers.some(s => s.id === old)) sel.value = old;
  globalThis.loadSupplierEvalForm();
}

function loadSupplierEvalForm() {
  const s = globalThis.db.suppliers.find(x => x.id === globalThis.$('evalSupplierSelect').value);
  if (!s) return;
  const ev = s.eval || { quality: 4, price: 4, delivery: 4, notes: '' };
  globalThis.$('evalQuality').value = ev.quality;
  globalThis.$('evalPrice').value = ev.price;
  globalThis.$('evalDelivery').value = ev.delivery;
  globalThis.$('evalNotes').value = ev.notes || '';
  globalThis.previewEvalScore();
}

function previewEvalScore() {
  const q = Number(globalThis.$('evalQuality').value) || 4;
  const p = Number(globalThis.$('evalPrice').value) || 4;
  const d = Number(globalThis.$('evalDelivery').value) || 4;
  const pct = Math.round(((q / 5) * 40) + ((p / 5) * 35) + ((d / 5) * 25));
  const label = pct >= 90 ? 'ممتاز ومعتمد' : pct >= 75 ? 'جيد جداً' : pct >= 60 ? 'مقبول' : 'بحاجة لمراجعة';
  globalThis.$('evalScorePreview').textContent = `${pct}% (${label})`;
}

function saveSupplierEvaluation() {
  const s = globalThis.db.suppliers.find(x => x.id === globalThis.$('evalSupplierSelect').value);
  if (!s) { globalThis.toast('يرجى اختيار مورد أولاً'); return; }
  s.eval = {
    quality: Number(globalThis.$('evalQuality').value),
    price: Number(globalThis.$('evalPrice').value),
    delivery: Number(globalThis.$('evalDelivery').value),
    notes: globalThis.$('evalNotes').value.trim()
  };
  globalThis.persist();
  globalThis.renderEvaluationLeaderboard();
  globalThis.toast(`تم تحديث تقييم المورد (${s.name}) بنجاح`);
}

function renderEvaluationLeaderboard() {
  const ranked = [...db.suppliers]
    .map(s => ({ ...s, score: globalThis.calcSupplierScore(s) }))
    .sort((a, b) => b.score - a.score);

  globalThis.$('evalLeaderboard').innerHTML = ranked.length ? ranked.map((s, idx) => {
    const ev = s.eval || { quality: 4, price: 4, delivery: 4 };
    const colorClass = s.score >= 85 ? 'green' : s.score >= 70 ? '' : 'amber';
    return `
      <div class="item" style="display:block">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
          <div>
            <strong>#${idx + 1} · ${globalThis.esc(s.name)}</strong>
            <small>${globalThis.esc(s.category || 'توريد عام')} · الجودة: ${ev.quality}/5 · السعر: ${ev.price}/5 · الالتزام: ${ev.delivery}/5</small>
          </div>
          <span class="pill ${s.score >= 85 ? 'pill-green' : 'pill-amber'}" style="font-size:12px">${s.score}%</span>
        </div>
        <div class="bar-bg"><div class="bar-fill ${colorClass}" style="width:${s.score}%"></div></div>
        ${ev.notes ? `<small style="margin-top:6px;color:var(--navy2)">ملاحظة: ${globalThis.esc(ev.notes)}</small>` : ''}
      </div>
    `;
  }).join('') : '<div class="empty">لا يوجد موردون لتقييمهم حالياً.</div>';
}

function setReportPanel(panelName) {
  const activePanel = globalThis.$('reportPanel-' + panelName);
  if (!activePanel) return;
  document.querySelectorAll('#page-reports .report-panel').forEach(panel =>
    panel.classList.toggle('hidden', panel !== activePanel)
  );
  document.querySelectorAll('#page-reports button[data-report-panel]').forEach(button => {
    const active = button.dataset.reportPanel === panelName;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', String(active));
  });
}

function getOperationalReportData() {
  const fromDate = globalThis.$('operationalReportFrom')?.value || '';
  const toDate = globalThis.$('operationalReportTo')?.value || '';
  const invalidDateRange = Boolean(fromDate && toDate && fromDate > toDate);
  const matchesDateRange = date =>
    !invalidDateRange &&
    (!fromDate || (date && date >= fromDate)) &&
    (!toDate || (date && date <= toDate));
  const baseCur = globalThis.getFxConfig().base || 'USD';
  const purchaseOrders = (globalThis.db.purchaseOrders || []).filter(order =>
    matchesDateRange(String(order.date || '').slice(0, 10))
  );
  let currencyErrors = 0;
  const purchases = purchaseOrders.map(order => {
    const total = Number(order.totals?.total ?? globalThis.totals(order.items || [], order.discount, order.tax).total);
    const convertedTotal = Number.isFinite(total)
      ? globalThis.convertCurrency(total, order.currency || baseCur, baseCur, order.fxSnapshot?.ratesToUSD)
      : Number.NaN;
    if (!Number.isFinite(convertedTotal)) currencyErrors++;
    return {
      order,
      month: String(order.date || '').slice(0, 7) || 'غير محدد',
      amount: Number.isFinite(convertedTotal) ? convertedTotal : 0
    };
  });

  const spendGroups = new Map();
  purchases.forEach(({ order, month, amount }) => {
    const vendor = String(order.supplier || 'مورد غير محدد');
    const key = `${month}\u0000${vendor}`;
    const group = spendGroups.get(key) || { month, vendor, count: 0, total: 0 };
    group.count++;
    group.total += amount;
    spendGroups.set(key, group);
  });
  const spendByVendorMonth = [...spendGroups.values()].sort((a, b) =>
    b.month.localeCompare(a.month) || a.vendor.localeCompare(b.vendor, 'ar')
  );

  const pendingLines = [];
  purchases.forEach(({ order }) => {
    (order.items || []).forEach((line, lineIndex) => {
      const ordered = Number(line.qty) || 0;
      const received = globalThis.getReceivedQuantity(order, lineIndex);
      const remaining = Math.max(0, ordered - received);
      if (remaining > 1e-9) {
        pendingLines.push({ order, line, ordered, received, remaining });
      }
    });
  });

  const inventoryItems = [...(globalThis.db.inventoryItems || [])].sort((a, b) =>
    Number(globalThis.isInventoryLowStock(b)) - Number(globalThis.isInventoryLowStock(a)) ||
    String(a.name || '').localeCompare(String(b.name || ''), 'ar')
  );
  const issueGroups = new Map();
  if (!invalidDateRange) {
    (globalThis.db.inventoryMovements || []).filter(movement =>
      movement.type === 'issue' && matchesDateRange(String(movement.date || '').slice(0, 10))
    ).forEach(movement => {
      const department = String(movement.department || 'قسم غير محدد');
      const itemName = String(movement.itemName || 'صنف غير محدد');
      const unit = String(movement.unit || '');
      const key = `${department}\u0000${itemName}\u0000${unit}`;
      const group = issueGroups.get(key) || { department, itemName, unit, quantity: 0, count: 0 };
      group.quantity += Math.abs(Number(movement.quantity) || 0);
      group.count++;
      issueGroups.set(key, group);
    });
  }
  const issuesByDepartment = [...issueGroups.values()].sort((a, b) =>
    a.department.localeCompare(b.department, 'ar') ||
    a.itemName.localeCompare(b.itemName, 'ar')
  );

  return {
    fromDate,
    toDate,
    invalidDateRange,
    baseCur,
    currencyErrors,
    purchases,
    spendByVendorMonth,
    pendingLines,
    inventoryItems,
    issuesByDepartment
  };
}

function operationalReportDateLabel(report) {
  return `${report.fromDate || 'من البداية'} — ${report.toDate || 'حتى الآن'}`;
}

function renderOperationalReports() {
  const report = globalThis.getOperationalReportData();
  globalThis.$('reportDateNotice').classList.toggle('hidden', !report.invalidDateRange);
  globalThis.$('reportDataWarning').classList.toggle('hidden', !report.currencyErrors);
  if (report.currencyErrors) {
    globalThis.$('reportDataWarning').textContent = `تعذر تحويل مبلغ ${report.currencyErrors} من أوامر الشراء؛ تحقق من عملتها أو إعداد سعر الصرف.`;
  }
  globalThis.$('reportExportButton').disabled = report.invalidDateRange;
  globalThis.$('reportPrintButton').disabled = report.invalidDateRange;
  const totalSpend = report.purchases.reduce((sum, purchase) => sum + purchase.amount, 0);
  globalThis.$('operationalSpend').textContent = globalThis.fmt(totalSpend);
  globalThis.$('operationalSpendCurrency').textContent = globalThis.currencyLabel(report.baseCur);
  globalThis.$('operationalOrderCount').textContent = report.purchases.length;
  globalThis.$('operationalPendingCount').textContent = report.pendingLines.length;
  globalThis.$('operationalLowStockCount').textContent = report.inventoryItems.filter(isInventoryLowStock).length;

  globalThis.$('reportSpendTable').innerHTML = report.spendByVendorMonth.map(group => `
    <tr><td>${globalThis.esc(group.month)}</td><td>${globalThis.esc(group.vendor)}</td><td>${group.count}</td><td>${globalThis.fmt(group.total)}</td><td>${globalThis.esc(globalThis.currencyLabel(report.baseCur))}</td></tr>
  `).join('') || '<tr><td colspan="5"><div class="empty">لا توجد أوامر شراء ضمن الفترة المحددة.</div></td></tr>';

  globalThis.$('reportPendingTable').innerHTML = report.pendingLines.map(({ order, line, ordered, received, remaining }) => `
    <tr><td>${globalThis.esc(order.poNumber || '—')}</td><td>${globalThis.esc(order.date || '—')}</td><td>${globalThis.esc(order.supplier || '—')}</td><td>${globalThis.esc(line.desc || '—')}</td><td>${globalThis.fmt(ordered)}</td><td>${globalThis.fmt(received)}</td><td><b>${globalThis.fmt(remaining)}</b></td><td>${globalThis.esc(line.unit || '—')}</td></tr>
  `).join('') || '<tr><td colspan="8"><div class="empty">لا توجد بنود متبقية للاستلام ضمن الفترة المحددة.</div></td></tr>';

  globalThis.$('reportInventoryTable').innerHTML = report.inventoryItems.map(item => {
    const lowStock = globalThis.isInventoryLowStock(item);
    return `<tr><td>${globalThis.esc(item.name || '—')}</td><td>${globalThis.esc(item.unit || '—')}</td><td>${globalThis.fmt(Number(item.stock) || 0)}</td><td>${Number(item.minStock) > 0 ? globalThis.fmt(item.minStock) : 'غير محدد'}</td><td><span class="pill ${lowStock ? 'pill-red' : 'pill-green'}">${lowStock ? 'منخفض' : 'متوفر'}</span></td></tr>`;
  }).join('') || '<tr><td colspan="5"><div class="empty">لا توجد أصناف مخزون مسجلة.</div></td></tr>';

  globalThis.$('reportDepartmentTable').innerHTML = report.issuesByDepartment.map(group => `
    <tr><td>${globalThis.esc(group.department)}</td><td>${globalThis.esc(group.itemName)}</td><td>${globalThis.esc(group.unit || '—')}</td><td>${globalThis.fmt(group.quantity)}</td><td>${group.count}</td></tr>
  `).join('') || '<tr><td colspan="5"><div class="empty">لا توجد حركات صرف ضمن الفترة المحددة.</div></td></tr>';
}

function resetOperationalReportDates() {
  globalThis.$('operationalReportFrom').value = '';
  globalThis.$('operationalReportTo').value = '';
  globalThis.renderOperationalReports();
}

function exportActiveReportCSV() {
  const report = globalThis.getOperationalReportData();
  if (report.invalidDateRange) {
    globalThis.toast('تحقق من ترتيب تاريخ البداية والنهاية قبل التصدير.');
    return;
  }
  const activePanel = document.querySelector('#page-reports .report-panel:not(.hidden)')?.dataset.reportPanel || 'purchases';
  if (activePanel === 'savings') {
    globalThis.exportReportsCSV();
    return;
  }

  let title;
  let headers;
  let rows;
  if (activePanel === 'pending') {
    title = 'pending-purchase-orders';
    headers = ['رقم أمر الشراء', 'التاريخ', 'المورد', 'الصنف', 'المطلوب', 'المستلم', 'المتبقي', 'الوحدة'];
    rows = report.pendingLines.map(({ order, line, ordered, received, remaining }) =>
      [order.poNumber, order.date, order.supplier, line.desc, ordered, received, remaining, line.unit]
    );
  } else if (activePanel === 'inventory') {
    title = 'inventory-balances';
    headers = ['الصنف', 'الوحدة', 'الرصيد', 'حد التنبيه', 'الحالة'];
    rows = report.inventoryItems.map(item => [
      item.name, item.unit, Number(item.stock) || 0,
      Number(item.minStock) > 0 ? Number(item.minStock) : 'غير محدد',
      globalThis.isInventoryLowStock(item) ? 'منخفض' : 'متوفر'
    ]);
  } else if (activePanel === 'issues') {
    title = 'department-issues';
    headers = ['القسم', 'الصنف', 'الوحدة', 'إجمالي الكمية', 'عدد الحركات'];
    rows = report.issuesByDepartment.map(group =>
      [group.department, group.itemName, group.unit, group.quantity, group.count]
    );
  } else {
    title = 'purchases-by-month-vendor';
    headers = ['الشهر', 'المورد', 'عدد أوامر الشراء', `إجمالي القيمة (${report.baseCur})`];
    rows = report.spendByVendorMonth.map(group =>
      [group.month, group.vendor, group.count, group.total.toFixed(2)]
    );
  }

  if (!rows.length) {
    globalThis.toast('لا توجد بيانات في هذا التقرير لتصديرها.');
    return;
  }
  const csvCell = value => {
    let text = String(value ?? '').replace(/"/g, '""');
    if (/^[\s\u0000-\u001f]*[=+\-@]/.test(text)) text = "'" + text;
    return `"${text}"`;
  };
  const csv = ['\uFEFF' + [headers, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n')];
  const blob = new Blob(csv, { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `labby-${title}-${globalThis.getLocalDateStr()}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  globalThis.toast('تم تصدير التقرير الحالي بصيغة CSV المتوافقة مع Excel.');
}

function printActiveOperationalReport() {
  const report = globalThis.getOperationalReportData();
  if (report.invalidDateRange) {
    globalThis.toast('تحقق من ترتيب تاريخ البداية والنهاية قبل الطباعة.');
    return;
  }
  const activePanel = document.querySelector('#page-reports .report-panel:not(.hidden)');
  if (!activePanel) return;
  const labels = {
    purchases: 'المشتريات حسب الشهر والمورد',
    pending: 'أوامر الشراء بانتظار الاستلام',
    inventory: 'أرصدة المخزون',
    issues: 'الصرف حسب القسم',
    savings: 'التوفير والترسيات'
  };
  const stage = document.createElement('div');
  stage.id = 'operationalReportPrintStage';
  stage.innerHTML = `
    <header class="opr-header">
      <div><h1>${globalThis.esc((globalThis.db.settings || {}).companyName || 'LABBY PROCUREMENT')}</h1><div class="opr-meta">التقرير: ${globalThis.esc(labels[activePanel.dataset.reportPanel] || 'تقرير المشتريات')} · الفترة: ${globalThis.esc(globalThis.operationalReportDateLabel(report))}</div></div>
      <div class="opr-meta">تاريخ الطباعة: ${globalThis.esc(globalThis.getLocalDateStr())}</div>
    </header>
  `;
  const panel = activePanel.cloneNode(true);
  panel.classList.remove('hidden');
  panel.querySelectorAll('button,.no-print').forEach(element => element.remove());
  stage.appendChild(panel);
  const footer = document.createElement('footer');
  footer.className = 'opr-footer';
  footer.textContent = `${(globalThis.db.settings || {}).companyName || 'LABBY PROCUREMENT'} · تقرير داخلي`;
  stage.appendChild(footer);
  document.body.appendChild(stage);
  document.body.classList.add('printing-operational-report');
  const cleanup = () => {
    document.body.classList.remove('printing-operational-report');
    stage.remove();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup, { once: true });
  window.print();
}

// ==================== 9. REPORTS & SAVINGS ====================

export { renderArchive, printArchived, deleteQuote, fillEvalSuppliers, loadSupplierEvalForm, previewEvalScore, saveSupplierEvaluation, renderEvaluationLeaderboard, setReportPanel, getOperationalReportData, operationalReportDateLabel, renderOperationalReports, resetOperationalReportDates, exportActiveReportCSV, printActiveOperationalReport };
