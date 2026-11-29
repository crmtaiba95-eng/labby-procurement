function getNextRequestRFQ() {
  const year = new Date().getFullYear();
  const prefix = `RFQ-${year}-`;
  const pattern = new RegExp(`^RFQ-${year}-(\\d+)$`);
  const relatedRecords = [
    ...(globalThis.db.requests || []),
    ...(globalThis.db.quotes || []),
    ...(globalThis.db.purchaseOrders || [])
  ];
  const used = new Set(relatedRecords.map(record => String(record.rfq || '')));
  let sequence = relatedRecords.reduce((max, record) => {
    const match = String(record.rfq || '').match(pattern);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0) + 1;
  let rfq = prefix + String(sequence).padStart(3, '0');
  while (used.has(rfq)) {
    sequence += 1;
    rfq = prefix + String(sequence).padStart(3, '0');
  }
  return rfq;
}

function openRequestModal(id = null) {
  globalThis.editingRequest = id;
  const r = globalThis.db.requests.find(x => x.id === id) || {};
  globalThis.$('requestModalTitle').textContent = id ? 'تعديل طلب الشراء' : 'تسجيل طلب شراء جديد (PR)';
  globalThis.$('rRfq').value = r.rfq || globalThis.getNextRequestRFQ();
  globalThis.$('rDept').value = r.dept || 'إدارة المستودعات والإمداد';
  globalThis.$('rTitle').value = r.title || '';
  globalThis.$('rPriority').value = r.priority || 'متوسط';
  globalThis.$('rDueDate').value = r.dueDate || globalThis.getLocalDateStr();
  globalThis.$('rStatus').value = r.status || 'مفتوح';
  globalThis.$('rItemsText').value = (r.items || []).map(it => `${it.desc} | ${it.qty} | ${it.unit}`).join('\n');
  globalThis.$('requestModal').classList.remove('hidden');
}

function closeRequestModal() { globalThis.$('requestModal').classList.add('hidden'); }

function saveRequest() {
  const rfq = globalThis.$('rRfq').value.trim();
  const title = globalThis.$('rTitle').value.trim();
  if (!rfq || !title) { globalThis.toast('يرجى إدخال مرجع RFQ وعنوان طلب الشراء'); return; }
  if (globalThis.db.requests.some(x => x.rfq === rfq && x.id !== globalThis.editingRequest)) {
    globalThis.toast('مرجع RFQ مستخدم في طلب شراء آخر؛ اختر مرجعاً مختلفاً');
    return;
  }

  const lines = globalThis.$('rItemsText').value.split('\n').map(l => l.trim()).filter(Boolean);
  const items = lines.map(line => {
    const parts = line.split('|').map(p => p.trim());
    return {
      desc: parts[0] || line,
      qty: parts[1] === undefined || parts[1] === '' ? 1 : Number(parts[1]),
      unit: parts[2] || 'قطعة'
    };
  });
  if (items.some(item => !item.desc || !Number.isFinite(item.qty) || item.qty <= 0 || !item.unit)) {
    globalThis.toast('تحقق من بنود الطلب: الصيغة وصف | كمية | وحدة، والكمية يجب أن تكون أكبر من صفر');
    return;
  }

  const reqObj = {
    id: globalThis.editingRequest || globalThis.uid('PR'),
    rfq,
    dept: globalThis.$('rDept').value.trim(),
    title,
    priority: globalThis.$('rPriority').value,
    dueDate: globalThis.$('rDueDate').value,
    status: globalThis.$('rStatus').value,
    items
  };

  if (globalThis.editingRequest) {
    const idx = globalThis.db.requests.findIndex(x => x.id === globalThis.editingRequest);
    const previousRfq = idx >= 0 ? globalThis.db.requests[idx].rfq : rfq;
    if (previousRfq !== rfq) globalThis.cascadeRFQRename(previousRfq, rfq);
    globalThis.db.requests[idx] = reqObj;
  } else {
    globalThis.db.requests.unshift(reqObj);
  }
  globalThis.closeRequestModal();
  globalThis.persist();
  globalThis.toast('تم حفظ طلب الشراء بنجاح');
}

function renderRequests() {
  const st = globalThis.$('reqStatusFilter')?.value || '';
  const q = (globalThis.$('reqSearch')?.value || '').toLowerCase();
  const arr = globalThis.db.requests.filter(r => {
    const matchSt = !st || r.status === st;
    const matchQ = [r.rfq, r.title, r.dept].join(' ').toLowerCase().includes(q);
    return matchSt && matchQ;
  });

  globalThis.$('requestList').innerHTML = arr.length ? arr.map(r => {
    const quotesCount = globalThis.db.quotes.filter(qt => qt.rfq === r.rfq).length;
    const stClass = r.status === 'تمت الترسية' ? 'pill-green' : r.status === 'قيد التسعير' ? 'pill-amber' : 'pill';
    return `
      <div class="item">
        <div style="flex:1;min-width:250px">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <span class="pill">${globalThis.esc(r.rfq)}</span>
            <strong>${globalThis.esc(r.title)}</strong>
            <span class="pill ${stClass}">${globalThis.esc(r.status)}</span>
            <span class="pill pill-gray">العروض المستلمة: ${quotesCount}</span>
          </div>
          <small>القسم: ${globalThis.esc(r.dept)} · الأولوية: ${globalThis.esc(r.priority)} · تاريخ التسليم المطلوب: ${globalThis.esc(r.dueDate || '—')}</small>
          ${r.items?.length ? `<small style="color:var(--navy)">الأصناف (${r.items.length}): ${r.items.map(i => `${globalThis.esc(i.desc)} (${i.qty} ${globalThis.esc(i.unit)})`).join(' ، ')}</small>` : ''}
        </div>
        <div class="item-actions">
          <button class="btn-primary btn-sm" data-action="create-quote-pr" data-id="${globalThis.jsArg(r.id)}">＋ إنشاء عرض سعر</button>
          ${quotesCount >= 1 ? `<button class="btn-green btn-sm" data-action="compare-rfq" data-id="${globalThis.jsArg(r.rfq)}">مقارنة العروض (${quotesCount})</button>` : ''}
          <button class="btn-light btn-sm" data-action="open-request-edit" data-id="${globalThis.jsArg(r.id)}">تعديل</button>
          <button class="btn-red btn-sm" data-action="delete-request" data-id="${globalThis.jsArg(r.id)}">حذف</button>
        </div>
      </div>
    `;
  }).join('') : '<div class="empty">لا توجد طلبات شراء مسجلة حالياً.</div>';
}

function createQuoteFromPR(prId) {
  const r = globalThis.db.requests.find(x => x.id === prId);
  if (!r) return;
  globalThis.go('quote');
  globalThis.resetQuote(true);
  globalThis.$('qReqSelect').value = r.id;
  globalThis.selectRequestForQuote();
}

function goCompareRFQ(rfq) {
  globalThis.go('compare');
  globalThis.$('compareRFQ').value = rfq;
  globalThis.onCompareRFQChange();
}

function deleteRequest(id) {
  const r = globalThis.db.requests.find(x => x.id === id);
  if (!r) return;
  const poCount = (globalThis.db.purchaseOrders || []).filter(p => p.rfq === r.rfq).length;
  if (poCount) {
    globalThis.toast(`لا يمكن حذف الطلب: مرتبط بـ ${poCount} أمر شراء صادر.`);
    return;
  }
  const quoteCount = globalThis.db.quotes.filter(q => q.rfq === r.rfq).length;
  const message = quoteCount
    ? `هذا الطلب مرتبط بـ ${quoteCount} عرض سعر. ستبقى العروض في الأرشيف دون طلب مرتبط. متابعة الحذف؟`
    : 'حذف طلب الشراء؟';
  if (!confirm(message)) return;
  globalThis.db.requests = globalThis.db.requests.filter(x => x.id !== id);
  globalThis.persist();
  globalThis.toast('تم حذف طلب الشراء');
}

// ==================== QUOTATION BUILDER & A4 PRINT ====================

export { getNextRequestRFQ, openRequestModal, closeRequestModal, saveRequest, renderRequests, createQuoteFromPR, goCompareRFQ, deleteRequest };
