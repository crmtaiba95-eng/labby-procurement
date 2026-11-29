function requestSelectFill() {
  const sel = globalThis.$('qReqSelect');
  if (!sel) return;
  const val = sel.value;
  sel.innerHTML = '<option value="">-- إدخال مرجع RFQ يدوياً --</option>' +
    globalThis.db.requests.map(r => `<option value="${globalThis.esc(r.id)}">${globalThis.esc(r.rfq)} - ${globalThis.esc(r.title)}</option>`).join('');
  sel.value = val;
}

function selectRequestForQuote() {
  const r = globalThis.db.requests.find(x => x.id === globalThis.$('qReqSelect').value);
  if (!r) return;
  globalThis.$('qRfq').value = r.rfq;
  if (r.items && r.items.length) {
    globalThis.$('qItems').innerHTML = '';
    r.items.forEach(it => globalThis.addQuoteRow({ desc: it.desc, qty: it.qty, unit: it.unit, price: 0 }));
  }
  globalThis.toast(`تم ربط طلب الشراء ${r.rfq} وتعبئة بنوده`);
}

function addQuoteRow(item = {}) {
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td class="product-image-cell">
      <input class="productImage no-print" type="file" accept="image/*" aria-label="إضافة صورة المنتج">
      <img class="productPreview" alt="صورة المنتج" style="display:none">
    </td>
    <td class="description-cell"><textarea class="desc" rows="2" placeholder="وصف المادة أو الخدمة"></textarea></td>
    <td><input class="qty" type="number" min="0" step=".01" value="1"></td>
    <td><input class="unit" placeholder="قطعة"></td>
    <td><input class="price" type="number" min="0" step=".01" value="0"></td>
    <td class="lineTotal">0.00</td>
    <td class="no-print"><button class="btn-red btn-sm" type="button">×</button></td>
  `;
  tr.querySelector('.desc').value = item.desc || '';
  tr.querySelector('.qty').value = item.qty ?? 1;
  tr.querySelector('.unit').value = item.unit || 'قطعة';
  tr.querySelector('.price').value = item.price ?? 0;

  const preview = tr.querySelector('.productPreview');
  if (globalThis.safeImg(item.image)) {
    preview.src = globalThis.safeImg(item.image);
    preview.style.display = 'block';
  }

  tr.querySelector('.productImage').addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      globalThis.toast('يرجى اختيار ملف صورة صالح');
      e.target.value = '';
      return;
    }
    try {
      const compressed = await globalThis.compressImage(file, 360, 0.75);
      preview.src = compressed;
      preview.style.display = 'block';
      globalThis.calcQuote();
    } catch (err) {
      globalThis.toast('تعذر معالجة الصورة');
    }
  });

  const debouncedCalcQuote = globalThis.debounce(globalThis.calcQuote, 120);
  tr.querySelectorAll('input:not([type=file])').forEach(x => x.addEventListener('input', debouncedCalcQuote));
  tr.querySelector('button').addEventListener('click', () => { tr.remove(); globalThis.calcQuote(); });
  globalThis.$('qItems').append(tr);
  globalThis.calcQuote();
}

function getItems() {
  return [...globalThis.$('qItems').querySelectorAll('tr')].map(tr => ({
    desc: tr.querySelector('.desc').value,
    qty: +tr.querySelector('.qty').value || 0,
    unit: tr.querySelector('.unit').value,
    price: +tr.querySelector('.price').value || 0,
    image: tr.querySelector('.productPreview').style.display !== 'none' ? (tr.querySelector('.productPreview').src || '') : ''
  }));
}

function totals(items, discount, tax) {
  const sub = globalThis.r2((items || []).reduce((a, x) => a + globalThis.r2((+x.qty || 0) * (+x.price || 0)), 0));
  const disc = Math.min(globalThis.r2(Math.max(0, +discount || 0)), sub);
  const taxv = globalThis.r2((sub - disc) * Math.max(0, +tax || 0) / 100);
  return { sub, disc, taxv, total: globalThis.r2(sub - disc + taxv) };
}

function calcQuote() {
  const items = globalThis.getItems();
  const t = globalThis.totals(items, +globalThis.$('qDiscount').value, +globalThis.$('qTax').value);
  const c = globalThis.currency(globalThis.$('qCurrency').value);
  globalThis.$('qItems').querySelectorAll('tr').forEach((tr, i) => {
    tr.querySelector('.lineTotal').textContent = globalThis.fmt(globalThis.r2(items[i].qty * items[i].price)) + ' ' + globalThis.currencyLabel(c);
  });
  globalThis.$('qSub').textContent = globalThis.fmt(t.sub) + ' ' + globalThis.currencyLabel(c);
  globalThis.$('qDiscVal').textContent = globalThis.fmt(t.disc) + ' ' + globalThis.currencyLabel(c);
  globalThis.$('qTaxVal').textContent = globalThis.fmt(t.taxv) + ' ' + globalThis.currencyLabel(c);
  globalThis.$('qGrand').textContent = globalThis.fmt(t.total) + ' ' + globalThis.currencyLabel(c);
  return t;
}

function quoteData(forceNew = false) {
  const items = globalThis.getItems();
  const t = globalThis.totals(items, +globalThis.$('qDiscount').value, +globalThis.$('qTax').value);
  const existing = (!forceNew && globalThis.editingQuote) ? globalThis.db.quotes.find(x => x.id === globalThis.editingQuote) : null;
  let qNo = globalThis.$('qNo').value.trim();
  const sourceQuote = globalThis.editingQuote ? globalThis.db.quotes.find(x => x.id === globalThis.editingQuote) : null;
  if (forceNew && sourceQuote && qNo === sourceQuote.no) {
    qNo = globalThis.nextCopyQuoteNo(qNo);
    globalThis.$('qNo').value = qNo;
  }
  const result = {
    id: (!forceNew && globalThis.editingQuote) ? globalThis.editingQuote : globalThis.uid('Q'),
    rfq: globalThis.$('qRfq').value.trim(),
    no: qNo,
    date: globalThis.$('qDate').value,
    supplierId: globalThis.$('qSupplier').value,
    supplier: globalThis.$('qSupplierName').value.trim(),
    contact: globalThis.$('qContact').value,
    phone: globalThis.$('qPhone').value,
    email: globalThis.$('qEmail').value,
    currency: globalThis.$('qCurrency').value,
    validity: globalThis.$('qValidity').value,
    delivery: globalThis.$('qDelivery').value,
    payment: globalThis.$('qPayment').value,
    items,
    discount: +globalThis.$('qDiscount').value || 0,
    tax: +globalThis.$('qTax').value || 0,
    origin: globalThis.$('qOrigin').value,
    notes: globalThis.$('qNotes').value,
    totals: t,
    awarded: existing ? !!existing.awarded : false,
    updated: new Date().toISOString()
  };
  // لا تفقد الترسية سعر الصرف الذي ثُبّت عند اعتماد العرض عند تعديل بياناته.
  if (existing?.fxSnapshot) result.fxSnapshot = existing.fxSnapshot;
  return result;
}

function updateQuoteEditorUI() {
  if (globalThis.editingQuote) {
    globalThis.$('quoteModeBadge').textContent = 'وضع التعديل: عرض محفوظ';
    globalThis.$('quoteModeBadge').className = 'pill pill-amber';
    globalThis.$('btnUpdateQuote').textContent = 'تحديث العرض الحالي';
    globalThis.$('btnSaveAsNewQuote').classList.remove('hidden');
  } else {
    globalThis.$('quoteModeBadge').textContent = 'وضع الإدخال: عرض جديد';
    globalThis.$('quoteModeBadge').className = 'pill';
    globalThis.$('btnUpdateQuote').textContent = 'حفظ العرض في الأرشيف';
    globalThis.$('btnSaveAsNewQuote').classList.add('hidden');
  }
}

function saveQuote(asNewCopy = false) {
  const q = globalThis.quoteData(asNewCopy);
  if (!q.rfq || !q.no || !q.supplier) {
    globalThis.toast('أدخل مرجع الطلب ورقم العرض واسم المورد');
    return;
  }
  if (!q.items.length || q.items.some(x => !String(x.desc || '').trim())) {
    globalThis.toast('أضف بنداً واحداً على الأقل، وتأكد من وصف جميع البنود');
    return;
  }

  const invalidItem = q.items.find(x => !Number.isFinite(Number(x.qty)) || Number(x.qty) <= 0 ||
    !Number.isFinite(Number(x.price)) || Number(x.price) < 0 || !String(x.unit || '').trim());
  if (invalidItem) {
    globalThis.toast('تحقق من الكمية والسعر والوحدة في جميع البنود؛ الكمية يجب أن تكون أكبر من صفر');
    return;
  }
  const discount = Number(globalThis.$('qDiscount').value);
  const tax = Number(globalThis.$('qTax').value);
  if (!Number.isFinite(discount) || discount < 0 || !Number.isFinite(tax) || tax < 0) {
    globalThis.toast('أدخل خصماً وضريبة صحيحين وغير سالبين');
    return;
  }

  if ((+globalThis.$('qDiscount').value || 0) > q.totals.sub + 1e-9) {
    globalThis.toast('قيمة الخصم أكبر من المجموع الفرعي للبنود');
    return;
  }
  const normName = s => String(s || '').trim().toLowerCase();
  const dupQuote = globalThis.db.quotes.find(x => x.id !== q.id && x.no === q.no && normName(x.supplier) === normName(q.supplier));
  if (dupQuote) {
    globalThis.toast(`رقم العرض ${q.no} مسجل مسبقاً لهذا المورد`);
    return;
  }

  const linkedPR = globalThis.db.requests.find(r => r.rfq === q.rfq);
  if (linkedPR && linkedPR.status === 'مفتوح') {
    linkedPR.status = 'قيد التسعير';
  }

  const i = globalThis.db.quotes.findIndex(x => x.id === q.id);
  if (i >= 0) {
    globalThis.db.quotes[i] = q;
    globalThis.toast('تم تحديث بيانات العرض في الأرشيف');
  } else {
    globalThis.db.quotes.unshift(q);
    globalThis.toast(asNewCopy ? 'تم حفظ نسخة جديدة برقم: ' + q.no : 'تم حفظ العرض في الأرشيف');
  }
  globalThis.editingQuote = q.id;
  globalThis.updateQuoteEditorUI();
  globalThis.persist();
}

function resetQuote(skipConfirm = false) {
  if (!skipConfirm && !confirm('تفريغ النموذج لبدء عرض سعر جديد؟')) return;
  globalThis.editingQuote = null;
  globalThis.updateQuoteEditorUI();
  globalThis.$('qReqSelect').value = '';
  ['qRfq', 'qSupplierName', 'qContact', 'qPhone', 'qEmail', 'qValidity', 'qDelivery', 'qPayment', 'qOrigin', 'qNotes'].forEach(id => globalThis.$(id).value = '');
  globalThis.$('qSupplier').value = '';
  globalThis.$('qNo').value = globalThis.nextQuoteNo();
  globalThis.$('qDate').value = globalThis.getLocalDateStr();
  globalThis.$('qCurrency').value = 'USD';
  globalThis.$('qDiscount').value = 0;
  globalThis.$('qTax').value = 0;
  globalThis.$('qItems').innerHTML = '';
  globalThis.addQuoteRow();
}

function loadQuote(id) {
  const q = globalThis.db.quotes.find(x => x.id === id);
  if (!q) return;
  globalThis.go('quote');
  globalThis.editingQuote = q.id;
  globalThis.updateQuoteEditorUI();
  globalThis.$('qRfq').value = q.rfq;
  globalThis.$('qNo').value = q.no;
  globalThis.$('qDate').value = q.date || '';
  globalThis.$('qSupplier').value = q.supplierId || '';
  ['SupplierName:supplier', 'Contact:contact', 'Phone:phone', 'Email:email', 'Validity:validity', 'Delivery:delivery', 'Payment:payment', 'Origin:origin', 'Notes:notes']
    .forEach(x => { const [a, b] = x.split(':'); globalThis.$('q' + a).value = q[b] || ''; });
  globalThis.$('qCurrency').value = q.currency || 'USD';
  globalThis.$('qDiscount').value = q.discount || 0;
  globalThis.$('qTax').value = q.tax || 0;
  globalThis.$('qItems').innerHTML = '';
  (q.items || []).forEach(addQuoteRow);
  globalThis.calcQuote();
}

function printQuote() {
  const q = globalThis.quoteData(false);
  if (!q.supplier || !q.no) { globalThis.toast('أدخل بيانات المورد ورقم العرض أولاً'); return; }
  if (!q.items.length || q.items.some(x => !String(x.desc || '').trim())) { globalThis.toast('أضف بنداً واحداً على الأقل، وتأكد من وصف جميع البنود'); return; }

  const money = n => globalThis.fmt(n) + ' ' + globalThis.esc(globalThis.currencyLabel(q.currency));
  const field = (label, value) => `<div class="qp-field"><b>${label}</b><span>${globalThis.esc(value || '—')}</span></div>`;
  const company = globalThis.db.settings || {};

  const rows = q.items.map((it, i) => `
    <tr>
      <td class="qp-imgcell">${globalThis.safeImg(it.image) ? `<img class="qp-product-img" src="${globalThis.esc(globalThis.safeImg(it.image))}" alt="صورة ${i + 1}">` : '<div class="qp-noimg">لا توجد صورة</div>'}</td>
      <td class="qp-desc">${globalThis.esc(it.desc || '—')}</td>
      <td>${globalThis.fmt(it.qty)}</td>
      <td>${globalThis.esc(it.unit || '—')}</td>
      <td>${money(it.price)}</td>
      <td><b>${money(globalThis.r2(it.qty * it.price))}</b></td>
    </tr>
  `).join('');

  const logo = globalThis.safeImg(company.logo) ? `<img class="qp-logo" src="${globalThis.esc(globalThis.safeImg(company.logo))}" alt="شعار">` : '';
  let stage = document.getElementById('quotePrintStage');
  if (stage) stage.remove();

  stage = document.createElement('div');
  stage.id = 'quotePrintStage';
  stage.innerHTML = `
    <header class="qp-header">
      <div class="qp-brand">
        ${logo}
        <div>
          <p class="qp-company">${globalThis.esc(company.companyName || 'LABBY')}</p>
          <div class="qp-company-meta">${globalThis.esc(company.companyWeb || '')}${company.companyContact ? '<br>' + globalThis.esc(company.companyContact) : ''}</div>
        </div>
      </div>
      <div class="qp-title">
        <small>QUOTATION / عرض سعر</small>
        <h1>عرض سعر مورد</h1>
      </div>
    </header>
    <section class="qp-meta">
      <div class="qp-panel">
        <h2>بيانات العرض</h2>
        <div class="qp-fields">
          ${field('مرجع RFQ', q.rfq)}
          ${field('رقم عرض المورد', q.no)}
          ${field('تاريخ العرض', q.date)}
          ${field('العملة', globalThis.currencyLabel(q.currency))}
          ${field('صلاحية العرض', q.validity)}
          ${field('مدة التوريد', q.delivery)}
        </div>
      </div>
      <div class="qp-panel">
        <h2>بيانات المورد</h2>
        <div class="qp-fields">
          ${field('اسم المورد', q.supplier)}
          ${field('الشخص المسؤول', q.contact)}
          ${field('الهاتف', q.phone)}
          ${field('البريد الإلكتروني', q.email)}
          ${field('شروط الدفع', q.payment)}
          ${field('بلد المنشأ', q.origin)}
        </div>
      </div>
    </section>
    <h2 class="qp-section-title">تفاصيل المنتجات والأسعار</h2>
    <table>
      <thead>
        <tr>
          <th class="qp-imgcell">صورة المنتج</th>
          <th>وصف المنتج / المواصفات</th>
          <th style="width:15mm">الكمية</th>
          <th style="width:19mm">الوحدة</th>
          <th style="width:27mm">سعر الوحدة</th>
          <th style="width:29mm">الإجمالي</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <section class="qp-bottom">
      <div class="qp-notes">
        <h3>ملاحظات وشروط إضافية</h3>
        <p>${globalThis.esc(q.notes || 'لا توجد ملاحظات إضافية')}</p>
      </div>
      <div class="qp-totals">
        <div class="qp-totalrow"><span>المجموع الفرعي</span><b>${money(q.totals.sub)}</b></div>
        <div class="qp-totalrow"><span>الخصم</span><b>${money(q.totals.disc)}</b></div>
        <div class="qp-totalrow"><span>الضريبة (${globalThis.fmt(q.tax)}%)</span><b>${money(q.totals.taxv)}</b></div>
        <div class="qp-totalrow qp-grand"><span>الإجمالي النهائي</span><b>${money(q.totals.total)}</b></div>
      </div>
    </section>
    <section class="qp-approvals">
      <div class="qp-sign"><b>إعداد مسؤول المشتريات</b><span>الاسم والتوقيع</span></div>
      <div class="qp-sign"><b>مراجعة الإدارة</b><span>الاسم والتوقيع</span></div>
      <div class="qp-sign"><b>اعتماد / ختم الشركة</b><span>التوقيع والختم</span></div>
    </section>
    <footer class="qp-footer">
      <span>${globalThis.esc(company.companyName || 'LABBY')} · Procurement Management</span>
      <span>مرجع الطلب: ${globalThis.esc(q.rfq)} · رقم العرض: ${globalThis.esc(q.no)}</span>
    </footer>
  `;

  document.body.appendChild(stage);
  document.body.classList.add('printing');
  const cleanup = () => {
    document.body.classList.remove('printing');
    if (stage && stage.parentNode) stage.remove();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);

  const imgs = [...stage.querySelectorAll('img')];
  Promise.all(imgs.map(img => img.complete ? Promise.resolve() : new Promise(res => { img.onload = res; img.onerror = res; })))
    .then(() => setTimeout(() => window.print(), 120));
}

// ==================== 5. BID COMPARISON MODULE ====================

export { requestSelectFill, selectRequestForQuote, addQuoteRow, getItems, totals, calcQuote, quoteData, updateQuoteEditorUI, saveQuote, resetQuote, loadQuote, printQuote };
