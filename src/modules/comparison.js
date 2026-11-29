function fillRFQ() {
  const sel = globalThis.$('compareRFQ');
  const old = sel.value;
  const vals = [...new Set(globalThis.db.quotes.map(q => q.rfq).filter(Boolean))];
  sel.innerHTML = '<option value="">اختر مرجعاً</option>' + vals.map(v => `<option value="${globalThis.esc(v)}">${globalThis.esc(v)}</option>`).join('');
  if (vals.includes(old)) sel.value = old;
  else if (vals.length && !old) sel.value = vals[0];
}

function onCompareRFQChange() {
  const rfq = globalThis.$('compareRFQ').value;
  const picker = globalThis.$('compareQuoteSelector');
  if (!rfq) {
    globalThis.selectedCompareQuoteIds = [];
    picker.innerHTML = '<span class="muted">اختر مرجع طلب الشراء أولاً لعرض عروض الموردين المرتبطة به...</span>';
    globalThis.renderCompare();
    return;
  }

  const matching = globalThis.db.quotes.filter(q => q.rfq === rfq);
  globalThis.selectedCompareQuoteIds = matching.slice(0, 5).map(q => q.id);

  picker.innerHTML = matching.map(q => {
    const checked = globalThis.selectedCompareQuoteIds.includes(q.id);
    return `
      <label class="quote-chip ${checked ? 'checked' : ''}">
        <input type="checkbox" value="${globalThis.esc(q.id)}" ${checked ? 'checked' : ''} onchange="globalThis.toggleCompareQuote(${globalThis.jsArg(q.id)}, this)">
        <span>${globalThis.esc(q.supplier)} (${globalThis.esc(q.no)}) - ${globalThis.fmt(q.totals?.total)} ${globalThis.esc(globalThis.currencyLabel(q.currency))}</span>
      </label>
    `;
  }).join('');

  globalThis.renderCompare();
}

function toggleCompareQuote(qId, checkbox) {
  if (checkbox.checked) {
    if (globalThis.selectedCompareQuoteIds.length >= 5) {
      checkbox.checked = false;
      globalThis.toast('الحد الأقصى للمقارنة هو 5 عروض موردين');
      return;
    }
    if (!globalThis.selectedCompareQuoteIds.includes(qId)) globalThis.selectedCompareQuoteIds.push(qId);
  } else {
    globalThis.selectedCompareQuoteIds = globalThis.selectedCompareQuoteIds.filter(id => id !== qId);
  }
  checkbox.closest('.quote-chip').classList.toggle('checked', checkbox.checked);
  globalThis.renderCompare();
}

function renderCompare() {
  const rfq = globalThis.$('compareRFQ').value;
  const out = globalThis.$('compareOutput');
  const arr = globalThis.db.quotes.filter(q => q.rfq === rfq && globalThis.selectedCompareQuoteIds.includes(q.id));
  const fx = globalThis.getFxConfig();
  const baseCur = fx.base || 'USD';

  if (!rfq || !arr.length) {
    globalThis.renderFxCalculator([]);
    out.innerHTML = '<div class="empty">اختر مرجع طلب شراء وحدد عرضاً واحداً على الأقل (حتى 5 عروض) لعرض المقارنة.</div>';
    return;
  }

  const currencies = [...new Set(arr.map(q => globalThis.currency(q.currency)))];
  const sameCurrency = currencies.length === 1;
  globalThis.renderFxCalculator(currencies);

  const money = (n, c) => `${globalThis.fmt(n)} ${globalThis.esc(globalThis.currencyLabel(c))}`;
  const company = globalThis.db.settings || {};

  const getQTotal = q => q.totals?.total ?? globalThis.totals(q.items || [], q.discount, q.tax).total;
  const getQUnified = q => globalThis.convertCurrency(getQTotal(q), q.currency, baseCur);

  const unifiedTotals = arr.map(getQUnified);
  const minUnified = arr.length > 1 ? Math.min(...unifiedTotals) : unifiedTotals[0];
  const maxUnified = arr.length > 1 ? Math.max(...unifiedTotals) : unifiedTotals[0];
  const potentialUnifiedSavings = Math.max(0, maxUnified - minUnified);

  const supplierCards = arr.map((q, idx) => {
    const items = (q.items || []).filter(it => it.desc || it.qty || it.price);
    const qTotal = getQTotal(q);
    const qUnified = getQUnified(q);
    const isLowestUnified = arr.length > 1 && Math.abs(qUnified - minUnified) < 0.0001;
    const isDifferentFromBase = globalThis.currency(q.currency) !== baseCur;

    const lines = items.map(it => {
      const lineOrig = globalThis.r2((+it.qty || 0) * (+it.price || 0));
      const lineUnified = globalThis.convertCurrency(lineOrig, q.currency, baseCur);
      return `
      <article class="cmp-product">
        <div class="cmp-product-image">
          ${globalThis.safeImg(it.image) ? `<img src="${globalThis.esc(globalThis.safeImg(it.image))}" alt="صورة ${globalThis.esc(it.desc || 'المنتج')}">` : '<div class="cmp-no-image">لا توجد صورة</div>'}
        </div>
        <div>
          <div class="cmp-product-title">${globalThis.esc(it.desc || 'بند دون وصف')}</div>
          <div class="cmp-product-meta">
            <span>الكمية: <b>${globalThis.fmt(it.qty)}</b></span>
            <span>الوحدة: <b>${globalThis.esc(it.unit || '—')}</b></span>
          </div>
          <div class="cmp-product-prices">
            <span>سعر الوحدة: <b>${money(it.price, q.currency)}</b></span>
            <strong>الإجمالي: ${money(lineOrig, q.currency)}</strong>
            ${isDifferentFromBase ? `<span style="color:var(--blue)">الموحّد (${globalThis.esc(globalThis.currencyLabel(baseCur))}): <b>${money(lineUnified, baseCur)}</b></span>` : ''}
          </div>
        </div>
      </article>
    `;
    }).join('');

    return `
      <section class="cmp-supplier ${isLowestUnified ? 'is-lowest' : ''} ${q.awarded ? 'is-awarded' : ''}">
        <header class="cmp-supplier-head">
          <div class="cmp-rank">
            <span>العرض #${idx + 1}</span>
            ${q.awarded ? '<span class="pill pill-green">🏆 فائز ومعتمد</span>' : (isLowestUnified ? '<span class="pill pill-green">أقل سعر موحّد</span>' : '')}
          </div>
          <div class="cmp-supplier-name">${globalThis.esc(q.supplier || 'مورد غير محدد')}</div>
          <div class="cmp-quote-meta">رقم العرض: ${globalThis.esc(q.no || '—')} · ${globalThis.esc(q.date || '—')}</div>
          <div class="cmp-grand">
            <small>الإجمالي النهائي (العملة الأصلية)</small>
            <strong>${money(qTotal, q.currency)}</strong>
            <div style="font-size:10.5px;color:var(--navy2);margin-top:2px">المعادل الموحّد: <b>${money(qUnified, baseCur)}</b></div>
          </div>
        </header>

        <div class="cmp-section">
          <h3>تفاصيل البنود (${items.length})</h3>
          ${lines || '<div class="cmp-empty">لا توجد بنود مسجلة</div>'}
        </div>

        <div class="cmp-section">
          <h3>الشروط التجارية والتوريد</h3>
          <div class="cmp-terms">
            <div><small>مدة التوريد</small><b>${globalThis.esc(q.delivery || 'غير محددة')}</b></div>
            <div><small>شروط الدفع</small><b>${globalThis.esc(q.payment || 'غير محددة')}</b></div>
            <div><small>صلاحية العرض</small><b>${globalThis.esc(q.validity || 'غير محددة')}</b></div>
            <div><small>بلد المنشأ</small><b>${globalThis.esc(q.origin || 'غير محدد')}</b></div>
            <div><small>الخصم</small><b>${money(q.discount || 0, q.currency)}</b></div>
            <div><small>الضريبة</small><b>${globalThis.fmt(q.tax || 0)}%</b></div>
          </div>
          ${q.notes ? `<div class="cmp-notes"><small>ملاحظات المورد</small><p>${globalThis.esc(q.notes)}</p></div>` : ''}
        </div>

        <footer class="cmp-card-footer">
          <span>المجموع قبل الخصم: ${money(q.totals?.sub ?? 0, q.currency)}</span>
          <button class="${q.awarded ? 'btn-green-solid' : 'btn-primary'} btn-sm no-print" style="width:100%;margin-top:4px" data-action="award-quote" data-id="${globalThis.jsArg(q.id)}">
            ${q.awarded ? '✓ إلغاء اعتماد هذا العرض' : '🏆 ترسية واعتماد هذا العرض'}
          </button>
          <button class="btn-navy btn-sm no-print" style="width:100%" data-action="issue-po-quote" data-id="${globalThis.jsArg(q.id)}">
            🧾 إصدار أمر شراء رسمي (PO)
          </button>
        </footer>
      </section>
    `;
  }).join('');

  const html = `
    <div class="cmp-print-head">
      ${globalThis.safeImg(company.logo) ? `<img src="${globalThis.esc(globalThis.safeImg(company.logo))}" alt="شعار">` : ''}
      <div>
        <b>${globalThis.esc(company.companyName || 'LABBY')}</b>
        <span>تقرير مقارنة عروض الموردين (${arr.length} عروض) · العملة المرجعية: ${globalThis.esc(globalThis.currencyLabel(baseCur))}</span>
      </div>
    </div>

    <div class="cmp-overview">
      <div><small>مرجع طلب الشراء</small><strong>${globalThis.esc(rfq)}</strong></div>
      <div><small>العروض المقارنة</small><strong>${arr.length} من 5 كحد أقصى</strong></div>
      <div><small>العملات المستخدمة</small><strong>${currencies.map(c => globalThis.esc(globalThis.currencyLabel(c))).join(' / ')}</strong></div>
      <div>
        <small>التوفير الموحّد (${globalThis.esc(globalThis.currencyLabel(baseCur))})</small>
        <strong style="color:var(--green)">${money(potentialUnifiedSavings, baseCur)}</strong>
      </div>
    </div>

    ${!sameCurrency ? `
      <div class="cmp-currency-warning">
        <b>💱 تم توحيد العملات بحاسبة سعر الصرف (${globalThis.esc(globalThis.currencyLabel(baseCur))})</b>
        <p>العروض تستخدم عملات مختلفة (${currencies.map(c => globalThis.esc(globalThis.currencyLabel(c))).join(' و ')})؛ تم حساب المعادل الموحّد وفق أسعار الصرف بتاريخ ${globalThis.esc(fx.updatedAt || '—')}.</p>
      </div>
    ` : ''}

    <div class="cmp-decision-note">
      تقييم قرار الترسية: راجع مطابقة المواصفات، السعر الموحّد، ومدة التوريد والضمان. اضغط على <b>«ترسية واعتماد هذا العرض»</b> ثم <b>«إصدار أمر شراء رسمي (PO)»</b> لإنشاء وثيقة PO قابلة للطباعة كـ PDF.
    </div>

    <div class="cmp-suppliers-grid" style="--cols:${Math.min(Math.max(arr.length, 1), 5)}">
      ${supplierCards}
    </div>

    <div class="cmp-report-foot">
      تم إنشاء التقرير من العروض المحفوظة في أرشيف ${globalThis.esc(company.companyName || 'LABBY')} · سعر الصرف المعتمد بتاريخ ${globalThis.esc(fx.updatedAt || '—')}.
    </div>
  `;

  out.innerHTML = html;
}

function printCompare() {
  const rfq = globalThis.$('compareRFQ')?.value;
  const selected = globalThis.db.quotes.filter(q => q.rfq === rfq && globalThis.selectedCompareQuoteIds.includes(q.id));
  if (!rfq) { globalThis.toast('اختر مرجع طلب الشراء أولاً'); return; }
  if (!selected.length) { globalThis.toast('حدد عرضاً واحداً على الأقل للمقارنة'); return; }

  globalThis.renderCompare();
  const cleanup = () => {
    document.body.classList.remove('comparison-print');
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup, { once: true });
  document.body.classList.add('comparison-print');
  setTimeout(() => window.print(), 180);
}

function awardQuote(quoteId) {
  const target = globalThis.db.quotes.find(q => q.id === quoteId);
  if (!target) return;
  const willAward = !target.awarded;
  const rfqOrders = (globalThis.db.purchaseOrders || []).filter(p => p.rfq === target.rfq);

  if (willAward) {
    const other = rfqOrders.find(p => p.quoteId !== target.id);
    if (other) {
      globalThis.toast(`لا يمكن تغيير الترسية: صدر أمر الشراء ${other.poNumber} من عرض آخر لهذا الطلب.`);
      return;
    }
  } else {
    const own = rfqOrders.find(p => p.quoteId === target.id);
    if (own) {
      globalThis.toast(`لا يمكن إلغاء الترسية: صدر أمر الشراء ${own.poNumber}. احذف الأمر أولاً.`);
      return;
    }
  }

  globalThis.applyAward(target, willAward);
  globalThis.persist();
  globalThis.renderCompare();
  globalThis.toast(willAward ? `تمت ترسية الطلب (${target.rfq}) على المورد: ${target.supplier}` : `تم إلغاء ترسية الطلب (${target.rfq})`);
}

// ==================== 6. OFFICIAL PURCHASE ORDERS (PO) ====================

export { fillRFQ, onCompareRFQChange, toggleCompareQuote, renderCompare, printCompare, awardQuote };
