function issuePurchaseOrderFromQuote(quoteId) {
  const q = globalThis.db.quotes.find(x => x.id === quoteId);
  if (!q) { globalThis.toast('لم يتم العثور على عرض السعر'); return; }

  const conflictingPO = (globalThis.db.purchaseOrders || []).find(p => p.rfq === q.rfq && p.quoteId !== q.id);
  if (conflictingPO) {
    globalThis.toast(`صدر أمر الشراء ${conflictingPO.poNumber} من عرض آخر لهذا الطلب؛ احذفه أولاً قبل الإصدار من هذا العرض.`);
    return;
  }
  if (!q.awarded) globalThis.applyAward(q, true);

  if (!Array.isArray(globalThis.db.purchaseOrders)) globalThis.db.purchaseOrders = [];

  let po = globalThis.db.purchaseOrders.find(p => p.quoteId === q.id);
  if (!po) {
    po = {
      id: globalThis.uid('PO'),
      poNumber: globalThis.nextPONumber(),
      date: globalThis.getLocalDateStr(),
      quoteId: q.id,
      quoteNo: q.no,
      rfq: q.rfq,
      supplierId: q.supplierId || '',
      supplier: q.supplier,
      contact: q.contact || '',
      phone: q.phone || '',
      email: q.email || '',
      currency: q.currency || 'USD',
      validity: q.validity || '',
      delivery: q.delivery || 'حسب الاتفاق',
      payment: q.payment || 'نقداً عند الاستلام',
      origin: q.origin || '',
      items: JSON.parse(JSON.stringify(q.items || [])),
      discount: q.discount || 0,
      tax: q.tax || 0,
      notes: q.notes || 'يلتزم المورد بتوريد الأصناف المعتمدة مطابقة للمواصفات والكميات المذكورة.',
      totals: q.totals || globalThis.totals(q.items || [], q.discount, q.tax),
      fxSnapshot: globalThis.fxSnapshot(),
      status: 'صادر ومعتمد'
    };
    globalThis.db.purchaseOrders.unshift(po);
  }

  globalThis.persist();
  globalThis.toast(`تم إصدار أمر الشراء الرسمي (${po.poNumber})`);
  globalThis.go('orders');
}

function renderPurchaseOrders() {
  const listEl = globalThis.$('poList');
  if (!listEl) return;
  const qSearch = (globalThis.$('poSearch')?.value || '').toLowerCase();
  const pos = Array.isArray(globalThis.db.purchaseOrders) ? globalThis.db.purchaseOrders : [];

  const filtered = pos.filter(p =>
    [p.poNumber, p.supplier, p.rfq, p.quoteNo, p.currency].join(' ').toLowerCase().includes(qSearch)
  );

  listEl.innerHTML = filtered.length ? filtered.map(p => `
    <div class="item winner-card">
      <div style="flex:1;min-width:240px">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span class="pill pill-green">🧾 ${globalThis.esc(p.poNumber)}</span>
          <strong>${globalThis.esc(p.supplier)}</strong>
          <span class="pill">${globalThis.esc(globalThis.currencyLabel(p.currency))}</span>
          <span class="pill pill-gray">${globalThis.esc(p.status || 'صادر')}</span>
        </div>
        <small>مرجع RFQ: ${globalThis.esc(p.rfq || '—')} · عرض رقم: ${globalThis.esc(p.quoteNo || '—')} · تاريخ الإصدار: ${globalThis.esc(p.date || '—')}</small>
        <small style="color:var(--navy);font-weight:bold">القيمة الإجمالية: ${globalThis.fmt(p.totals?.total)} ${globalThis.esc(globalThis.currencyLabel(p.currency))} · التوريد: ${globalThis.esc(p.delivery || '—')} · الدفع: ${globalThis.esc(p.payment || '—')}</small>
      </div>
      <div class="item-actions">
        <button class="btn-primary btn-sm" data-action="print-po" data-id="${globalThis.jsArg(p.id)}">🖨️ طباعة / تصدير PDF</button>
        <button class="btn-red btn-sm" data-action="delete-po" data-id="${globalThis.jsArg(p.id)}">حذف</button>
      </div>
    </div>
  `).join('') : '<div class="empty">لا توجد أوامر شراء صادرة بعد. انتقل إلى «مقارنة الأسعار» واضغط على «إصدار أمر شراء رسمي (PO)».</div>';
}

function deletePurchaseOrder(poId) {
  if ((globalThis.db.inventoryMovements || []).some(movement => movement.poId === poId)) {
    globalThis.toast('لا يمكن حذف أمر شراء تم استلام كميات منه؛ حفاظاً على سجل المخزون.');
    return;
  }
  if (!confirm('حذف أمر الشراء من السجل؟')) return;
  globalThis.db.purchaseOrders = (globalThis.db.purchaseOrders || []).filter(p => p.id !== poId);
  globalThis.persist();
  globalThis.renderPurchaseOrders();
  globalThis.toast('تم حذف أمر الشراء');
}

function normalizedInventoryValue(value) {
  return String(value || '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

function inventoryItemMatchesNameUnit(item, name, unit) {
  const nameKey = globalThis.normalizedInventoryValue(name);
  const unitKey = globalThis.normalizedInventoryValue(unit);
  if (globalThis.normalizedInventoryValue(item.name) === nameKey && globalThis.normalizedInventoryValue(item.unit) === unitKey) return true;
  return (Array.isArray(item.aliases) ? item.aliases : []).some(alias =>
    globalThis.normalizedInventoryValue(alias.name) === nameKey &&
    globalThis.normalizedInventoryValue(alias.unit) === unitKey
  );
}

function isInventoryLowStock(item) {
  const stock = Number(item.stock) || 0;
  const minStock = Number(item.minStock) || 0;
  return stock <= 0 || (minStock > 0 && stock <= minStock);
}

function getReceivedQuantity(po, lineIndex) {
  return (globalThis.db.inventoryMovements || [])
    .filter(movement => movement.type === 'receipt' && movement.poId === po.id && movement.lineIndex === lineIndex)
    .reduce((sum, movement) => sum + (Number(movement.quantity) || 0), 0);
}

function getMatchingInventoryRequest(item) {
  return (globalThis.db.requests || []).find(request => {
    const matchesItem = (request.items || []).some(line =>
      globalThis.inventoryItemMatchesNameUnit(item, line.desc, line.unit)
    );
    if (!matchesItem) return false;
    if (request.status !== 'تمت الترسية') return true;

    const relatedOrders = (globalThis.db.purchaseOrders || []).filter(po => po.rfq === request.rfq);
    if (!relatedOrders.length) return true;
    return relatedOrders.some(po => {
      const lines = po.items || [];
      return !lines.length || lines.some((line, index) =>
        (Number(line.qty) || 0) - globalThis.getReceivedQuantity(po, index) > 1e-9
      );
    });
  }) || null;
}

function getPendingInventoryPurchaseOrder(item) {
  for (const po of globalThis.db.purchaseOrders || []) {
    const lines = po.items || [];
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      if (!globalThis.inventoryItemMatchesNameUnit(item, line.desc, line.unit)) continue;
      if ((Number(line.qty) || 0) - globalThis.getReceivedQuantity(po, index) > 1e-9) return po;
    }
  }
  return null;
}

function getInventoryRestockBlocker(item) {
  const pendingOrder = globalThis.getPendingInventoryPurchaseOrder(item);
  if (pendingOrder) return `أمر شراء قائم ${pendingOrder.poNumber || ''}`.trim();
  const activeRequest = globalThis.getMatchingInventoryRequest(item);
  if (activeRequest) return `طلب قائم ${activeRequest.rfq || activeRequest.id}`;
  return '';
}

function updateInventoryRestockCreateButton() {
  const button = globalThis.$('inventoryRestockCreateButton');
  if (button) button.disabled = !document.querySelector('[data-restock-select]:checked');
}

function renderInventoryRestockItems(lowStock) {
  const list = globalThis.$('inventoryRestockList');
  if (!list) return;
  list.innerHTML = lowStock.map(item => {
    const blocker = globalThis.getInventoryRestockBlocker(item);
    const disabled = Boolean(blocker);
    return `<tr>
      <td><input type="checkbox" data-restock-select="${globalThis.esc(item.id)}" aria-label="اختيار ${globalThis.esc(item.name)}" ${disabled ? 'disabled' : ''} onchange="globalThis.updateInventoryRestockCreateButton()"></td>
      <td>${globalThis.esc(item.name)}</td>
      <td>${globalThis.fmt(item.stock)} ${globalThis.esc(item.unit)}</td>
      <td>${Number(item.minStock) > 0 ? globalThis.fmt(item.minStock) : 'غير محدد'}</td>
      <td><input type="number" min="0.001" step="any" value="" placeholder="أدخل الكمية" data-restock-quantity="${globalThis.esc(item.id)}" aria-label="كمية إعادة التوريد للصنف ${globalThis.esc(item.name)}" ${disabled ? 'disabled' : ''}></td>
      <td>${blocker ? `<span class="pill pill-amber">${globalThis.esc(blocker)}</span>` : '<span class="pill pill-red">يحتاج إعادة توريد</span>'}</td>
    </tr>`;
  }).join('') || '<tr><td colspan="6"><div class="empty">لا توجد أصناف عند حد التنبيه أو أقل.</div></td></tr>';
  globalThis.updateInventoryRestockCreateButton();
}

async function createInventoryRestockRequest() {
  const selected = [...document.querySelectorAll('[data-restock-select]:checked')];
  if (!selected.length) {
    globalThis.toast('حدد صنفاً واحداً على الأقل لإنشاء طلب إعادة التوريد.');
    return;
  }

  const restockItems = [];
  for (const checkbox of selected) {
    const item = (globalThis.db.inventoryItems || []).find(entry => entry.id === checkbox.dataset.restockSelect);
    if (!item || !globalThis.isInventoryLowStock(item)) {
      globalThis.toast('تغيرت حالة أحد الأصناف؛ حدّث قائمة المخزون ثم أعد المحاولة.');
      globalThis.renderInventory();
      return;
    }
    const blocker = globalThis.getInventoryRestockBlocker(item);
    if (blocker) {
      globalThis.toast(`لا يمكن تكرار الطلب للصنف ${item.name}: ${blocker}.`);
      globalThis.renderInventory();
      return;
    }
    const quantityInput = [...document.querySelectorAll('[data-restock-quantity]')]
      .find(input => input.dataset.restockQuantity === item.id);
    const quantity = quantityInput ? Number(quantityInput.value) : NaN;
    if (!Number.isFinite(quantity) || quantity <= 0) {
      globalThis.toast(`أدخل كمية إعادة توريد صحيحة للصنف ${item.name}.`);
      quantityInput?.focus();
      return;
    }
    restockItems.push({ item, quantity });
  }

  if (!Array.isArray(globalThis.db.requests)) globalThis.db.requests = [];
  const request = {
    id: 'PR' + Date.now() + Math.random().toString(36).slice(2, 7),
    rfq: globalThis.getNextRequestRFQ(),
    dept: 'إدارة المستودعات والإمداد',
    title: restockItems.length === 1
      ? `إعادة توريد: ${restockItems[0].item.name}`
      : `إعادة توريد ${restockItems.length} أصناف للمستودع`,
    priority: restockItems.some(entry => (Number(entry.item.stock) || 0) <= 0) ? 'عاجل' : 'متوسط',
    dueDate: globalThis.getLocalDateStr(),
    status: 'مفتوح',
    items: restockItems.map(({ item, quantity }) => ({
      desc: item.name,
      qty: quantity,
      unit: item.unit
    }))
  };
  globalThis.db.requests.unshift(request);
  if (!await globalThis.persist()) {
    globalThis.db.requests = globalThis.db.requests.filter(entry => entry.id !== request.id);
    globalThis.refreshAll();
    return;
  }
  globalThis.go('requests');
  globalThis.toast(`تم إنشاء طلب إعادة التوريد ${request.rfq}.`);
}

function addInventoryItem(event) {
  event.preventDefault();
  const name = globalThis.$('inventoryItemName').value.trim();
  const unit = globalThis.$('inventoryItemUnit').value.trim();
  const openingStock = Number(globalThis.$('inventoryOpeningStock').value);
  const minStock = Number(globalThis.$('inventoryMinStock').value);

  if (!name || !unit || !Number.isFinite(openingStock) || openingStock < 0 || !Number.isFinite(minStock) || minStock < 0) {
    globalThis.toast('أدخل اسم الصنف ووحدته وكميات صحيحة غير سالبة.');
    return;
  }

  const duplicate = (globalThis.db.inventoryItems || []).some(item => globalThis.inventoryItemMatchesNameUnit(item, name, unit));
  if (duplicate) {
    globalThis.toast('هذا الصنف مسجل مسبقاً بالاسم والوحدة نفسيهما.');
    return;
  }

  const item = {
    id: 'INV' + Date.now() + Math.random().toString(36).slice(2, 7),
    name,
    unit,
    aliases: [],
    stock: openingStock,
    minStock,
    createdAt: new Date().toISOString()
  };
  globalThis.db.inventoryItems.push(item);
  if (openingStock > 0) {
    globalThis.db.inventoryMovements.push({
      id: 'MOV' + Date.now() + Math.random().toString(36).slice(2, 7),
      type: 'opening',
      itemId: item.id,
      itemName: item.name,
      unit: item.unit,
      quantity: openingStock,
      date: globalThis.getLocalDateStr(),
      createdAt: new Date().toISOString(),
      reference: 'رصيد افتتاحي'
    });
  }

  globalThis.$('inventoryItemForm').reset();
  globalThis.$('inventoryItemUnit').value = 'قطعة';
  globalThis.$('inventoryOpeningStock').value = '0';
  globalThis.$('inventoryMinStock').value = '0';
  globalThis.persist();
  globalThis.toast('تم حفظ الصنف ورصيده الافتتاحي.');
}

function saveInventoryThreshold(itemId) {
  const item = (globalThis.db.inventoryItems || []).find(entry => entry.id === itemId);
  const input = [...document.querySelectorAll('[data-inventory-threshold]')]
    .find(element => element.dataset.inventoryThreshold === itemId);
  if (!item || !input) return;

  const minStock = Number(input.value);
  if (!Number.isFinite(minStock) || minStock < 0) {
    globalThis.toast('أدخل حداً أدنى صحيحاً غير سالب.');
    return;
  }
  item.minStock = minStock;
  globalThis.persist();
  globalThis.toast('تم تحديث حد التنبيه للصنف.');
}

function renameInventoryItem(itemId) {
  const item = (globalThis.db.inventoryItems || []).find(entry => entry.id === itemId);
  const input = [...document.querySelectorAll('[data-inventory-name]')]
    .find(element => element.dataset.inventoryName === itemId);
  if (!item || !input) return;

  const newName = input.value.trim();
  if (!newName) {
    globalThis.toast('اسم الصنف لا يمكن أن يكون فارغاً.');
    return;
  }
  if (globalThis.normalizedInventoryValue(newName) === globalThis.normalizedInventoryValue(item.name)) return;

  const duplicate = globalThis.db.inventoryItems.some(entry =>
    entry.id !== itemId && globalThis.inventoryItemMatchesNameUnit(entry, newName, item.unit)
  );
  if (duplicate) {
    globalThis.toast('يوجد صنف آخر مسجل بهذا الاسم والوحدة.');
    return;
  }

  if (!Array.isArray(item.aliases)) item.aliases = [];
  if (!item.aliases.some(alias =>
    globalThis.normalizedInventoryValue(alias.name) === globalThis.normalizedInventoryValue(item.name) &&
    globalThis.normalizedInventoryValue(alias.unit) === globalThis.normalizedInventoryValue(item.unit)
  )) {
    item.aliases.push({ name: item.name, unit: item.unit });
  }
  item.name = newName;
  globalThis.persist();
  globalThis.toast('تم تعديل اسم الصنف؛ وحُفظ الاسم السابق لربط أوامر الشراء القديمة.');
}

function refreshInventoryIssueRequests() {
  const select = globalThis.$('issueRequestRef');
  const selected = select.value;
  select.innerHTML = '<option value="">بدون مرجع</option>' + (globalThis.db.requests || []).map(request =>
    `<option value="${globalThis.esc(request.rfq || request.id)}">${globalThis.esc(request.rfq || request.id)} · ${globalThis.esc(request.title || '')}</option>`
  ).join('');
  if ([...select.options].some(option => option.value === selected)) select.value = selected;
}

function selectInventoryIssueRequest() {
  const ref = globalThis.$('issueRequestRef').value;
  const request = (globalThis.db.requests || []).find(entry => (entry.rfq || entry.id) === ref);
  if (request) globalThis.$('issueDepartment').value = request.dept || '';
}

function updateInventoryIssueRow(row) {
  const item = (globalThis.db.inventoryItems || []).find(entry => entry.id === row.querySelector('.inventory-issue-item').value);
  const stockCell = row.querySelector('.inventory-issue-stock');
  const quantityInput = row.querySelector('.inventory-issue-quantity');
  stockCell.textContent = item ? `${globalThis.fmt(item.stock)} ${item.unit}` : '—';
  quantityInput.max = item ? Number(item.stock) || 0 : '';
}

function refreshInventoryIssueItemOptions() {
  const options = '<option value="">اختر الصنف</option>' + (globalThis.db.inventoryItems || []).map(item =>
    `<option value="${globalThis.esc(item.id)}">${globalThis.esc(item.name)} · المتاح ${globalThis.fmt(item.stock)} ${globalThis.esc(item.unit)}</option>`
  ).join('');
  document.querySelectorAll('.inventory-issue-item').forEach(select => {
    const selected = select.value;
    select.innerHTML = options;
    if ((globalThis.db.inventoryItems || []).some(item => item.id === selected)) select.value = selected;
    globalThis.updateInventoryIssueRow(select.closest('tr'));
  });
}

function addInventoryIssueRow() {
  const row = document.createElement('tr');
  row.className = 'inventory-issue-row';
  row.innerHTML = `
    <td><select class="inventory-issue-item" aria-label="اختر صنفاً"></select></td>
    <td class="inventory-issue-stock">—</td>
    <td><input class="inventory-issue-quantity" type="number" min="0" step="any" value="0" aria-label="كمية الصرف"></td>
    <td><button class="btn-red btn-sm" type="button" aria-label="حذف الصنف">×</button></td>
  `;
  row.querySelector('.inventory-issue-item').addEventListener('change', () => globalThis.updateInventoryIssueRow(row));
  row.querySelector('button').addEventListener('click', () => {
    row.remove();
    if (!globalThis.$('inventoryIssueRows').children.length) globalThis.addInventoryIssueRow();
  });
  globalThis.$('inventoryIssueRows').append(row);
  globalThis.refreshInventoryIssueItemOptions();
}

function createDeliveryVoucher(event) {
  event.preventDefault();
  const department = globalThis.$('issueDepartment').value.trim();
  const recipient = globalThis.$('issueRecipient').value.trim();
  const issuer = globalThis.$('issueIssuer').value.trim();
  if (!department || !recipient || !issuer) {
    globalThis.toast('أدخل القسم الطالب واسم المستلم واسم أمين المستودع.');
    return;
  }

  const quantities = new Map();
  for (const row of globalThis.$('inventoryIssueRows').querySelectorAll('tr')) {
    const itemId = row.querySelector('.inventory-issue-item').value;
    const rawQuantity = row.querySelector('.inventory-issue-quantity').value.trim();
    const quantity = rawQuantity === '' ? 0 : Number(rawQuantity);
    if (!Number.isFinite(quantity) || quantity < 0) {
      globalThis.toast('أدخل كميات صرف صحيحة وغير سالبة.');
      return;
    }
    if (!itemId && quantity === 0) continue;
    if (!itemId || quantity <= 0) {
      globalThis.toast('اختر صنفاً وأدخل كمية صرف أكبر من صفر.');
      return;
    }
    quantities.set(itemId, (quantities.get(itemId) || 0) + quantity);
  }

  if (!quantities.size) {
    globalThis.toast('أضف صنفاً واحداً على الأقل إلى إذن التسليم.');
    return;
  }

  const issuedItems = [];
  for (const [itemId, quantity] of quantities) {
    const item = (globalThis.db.inventoryItems || []).find(entry => entry.id === itemId);
    if (!item) {
      globalThis.toast('أحد الأصناف المختارة لم يعد موجوداً في المخزون.');
      return;
    }
    const available = Number(item.stock) || 0;
    if (quantity > available + 1e-9) {
      globalThis.toast(`الكمية المطلوبة لصرف ${item.name} تتجاوز الرصيد المتاح (${globalThis.fmt(available)} ${item.unit}).`);
      return;
    }
    issuedItems.push({ itemId, itemName: item.name, unit: item.unit, quantity });
  }

  if (!Array.isArray(globalThis.db.inventoryIssues)) globalThis.db.inventoryIssues = [];
  if (!Array.isArray(globalThis.db.inventoryMovements)) globalThis.db.inventoryMovements = [];
  const date = globalThis.getLocalDateStr();
  const yearPrefix = `ISS-${date.slice(0, 4)}-`;
  const issueId = 'ISS' + Date.now() + Math.random().toString(36).slice(2, 7);
  const voucherNo = globalThis.nextDocNumber(yearPrefix, globalThis.db.inventoryIssues.map(issue => issue.voucherNo));
  const requestRef = globalThis.$('issueRequestRef').value;
  const request = (globalThis.db.requests || []).find(entry => (entry.rfq || entry.id) === requestRef);
  const createdAt = new Date().toISOString();
  const voucher = {
    id: issueId,
    voucherNo,
    date,
    department,
    recipient,
    issuer,
    requestRef,
    requestTitle: request?.title || '',
    notes: globalThis.$('issueNotes').value.trim(),
    items: issuedItems
  };
  globalThis.db.inventoryIssues.unshift(voucher);
  issuedItems.forEach(issued => {
    const item = globalThis.db.inventoryItems.find(entry => entry.id === issued.itemId);
    item.stock = Math.max(0, (Number(item.stock) || 0) - issued.quantity);
    globalThis.db.inventoryMovements.push({
      id: 'MOV' + Date.now() + Math.random().toString(36).slice(2, 7),
      type: 'issue',
      issueId,
      voucherNo,
      itemId: item.id,
      itemName: item.name,
      unit: item.unit,
      quantity: issued.quantity,
      date,
      createdAt,
      department,
      recipient,
      reference: voucherNo
    });
  });

  globalThis.$('deliveryVoucherForm').reset();
  globalThis.$('inventoryIssueRows').innerHTML = '';
  globalThis.addInventoryIssueRow();
  globalThis.persist();
  globalThis.toast(`تم إصدار إذن التسليم ${voucherNo} وخصم الكميات من المخزون.`);
}

async function receivePurchaseOrder(poId) {
  const po = (globalThis.db.purchaseOrders || []).find(entry => entry.id === poId);
  if (!po) {
    globalThis.toast('أمر الشراء غير موجود.');
    return;
  }

  const inputs = [...document.querySelectorAll('[data-receive-quantity]')]
    .filter(input => input.dataset.poId === String(poId));
  const incoming = [];
  for (const input of inputs) {
    const lineIndex = Number(input.dataset.lineIndex);
    const quantity = input.value.trim() === '' ? 0 : Number(input.value);
    const line = po.items?.[lineIndex];
    if (!Number.isFinite(quantity) || quantity < 0) {
      globalThis.toast('أدخل كميات استلام صحيحة وغير سالبة.');
      return;
    }
    if (quantity === 0) continue;
    if (!line || !String(line.desc || '').trim() || !String(line.unit || '').trim()) {
      globalThis.toast('تعذر ربط أحد البنود بصنف مخزون؛ تحقق من الاسم والوحدة في أمر الشراء.');
      return;
    }

    const remaining = Math.max(0, (Number(line.qty) || 0) - globalThis.getReceivedQuantity(po, lineIndex));
    if (quantity > remaining + 1e-9) {
      globalThis.toast(`الكمية المدخلة تتجاوز المتبقي للبند: ${line.desc} (${globalThis.fmt(remaining)} ${line.unit || ''}).`);
      return;
    }
    incoming.push({ lineIndex, line, quantity });
  }

  if (!incoming.length) {
    globalThis.toast('أدخل كمية واحدة على الأقل لتسجيل الاستلام.');
    return;
  }

  const invoiceInput = [...document.querySelectorAll('[data-receipt-invoice]')]
    .find(input => input.dataset.poId === String(poId));
  const invoiceFile = invoiceInput?.files?.[0];
  let invoiceImage = '';
  if (invoiceFile) {
    if (!invoiceFile.type.startsWith('image/')) {
      globalThis.toast('مرفق الفاتورة يجب أن يكون ملف صورة.');
      return;
    }
    if (invoiceFile.size > 25 * 1024 * 1024) {
      globalThis.toast('حجم صورة الفاتورة كبير جداً؛ اختر صورة أصغر من 25 MB.');
      return;
    }
    try {
      invoiceImage = await globalThis.compressImage(invoiceFile, 1800, 0.82);
    } catch (error) {
      console.error('Invoice image processing failed:', error);
      globalThis.toast('تعذر تجهيز صورة الفاتورة؛ لم يتم تسجيل الاستلام.');
      return;
    }
  }

  if (!Array.isArray(globalThis.db.inventoryReceipts)) globalThis.db.inventoryReceipts = [];
  const receiptId = 'REC' + Date.now() + Math.random().toString(36).slice(2, 7);
  const createdAt = new Date().toISOString();
  const receivedItems = [];
  incoming.forEach(({ lineIndex, line, quantity }) => {
    let item = globalThis.db.inventoryItems.find(entry => globalThis.inventoryItemMatchesNameUnit(entry, line.desc, line.unit));
    if (!item) {
      item = {
        id: 'INV' + Date.now() + Math.random().toString(36).slice(2, 7),
        name: String(line.desc).trim(),
        unit: String(line.unit).trim(),
        aliases: [],
        stock: 0,
        minStock: 0,
        createdAt
      };
      globalThis.db.inventoryItems.push(item);
    }
    item.stock = (Number(item.stock) || 0) + quantity;
    receivedItems.push({ lineIndex, itemId: item.id, itemName: item.name, unit: item.unit, quantity });
    globalThis.db.inventoryMovements.push({
      id: 'MOV' + Date.now() + Math.random().toString(36).slice(2, 7),
      receiptId,
      type: 'receipt',
      itemId: item.id,
      itemName: item.name,
      unit: item.unit,
      quantity,
      date: globalThis.getLocalDateStr(),
      createdAt,
      poId: po.id,
      poNumber: po.poNumber,
      lineIndex,
      reference: po.poNumber
    });
  });
  globalThis.db.inventoryReceipts.unshift({
    id: receiptId,
    poId: po.id,
    poNumber: po.poNumber,
    supplier: po.supplier,
    date: globalThis.getLocalDateStr(),
    createdAt,
    invoiceImage,
    invoiceFileName: invoiceFile?.name || '',
    items: receivedItems
  });

  const trackedLines = (po.items || []).map((line, lineIndex) => ({ line, lineIndex }))
    .filter(entry => (Number(entry.line.qty) || 0) > 0);
  const fullyReceived = trackedLines.length > 0 && trackedLines.every(({ line, lineIndex }) =>
    globalThis.getReceivedQuantity(po, lineIndex) >= (Number(line.qty) || 0) - 1e-9
  );
  po.status = fullyReceived ? 'مستلم بالكامل' : 'استلام جزئي';
  await globalThis.persist();
  globalThis.toast(`تم تسجيل الاستلام لأمر الشراء ${po.poNumber}.`);
}

function inventoryMovementTypeLabel(type) {
  if (type === 'opening') return 'رصيد افتتاحي';
  if (type === 'issue') return 'صرف بإذن تسليم';
  if (type === 'receipt') return 'استلام مشتريات';
  return 'حركة أخرى';
}

function inventoryMovementTypeClass(type) {
  if (type === 'opening') return 'pill-gray';
  if (type === 'issue') return 'pill-amber';
  return 'pill-green';
}

function getInventoryMovementReportData() {
  const selectedItemId = globalThis.$('inventoryMovementItemFilter')?.value || '';
  const fromDate = globalThis.$('inventoryMovementFromDate')?.value || '';
  const toDate = globalThis.$('inventoryMovementToDate')?.value || '';
  const selectedType = globalThis.$('inventoryMovementTypeFilter')?.value || '';
  const items = globalThis.db.inventoryItems || [];
  const selectedItem = items.find(item => item.id === selectedItemId) || null;
  const invalidDateRange = Boolean(fromDate && toDate && fromDate > toDate);

  const orderedMovements = (globalThis.db.inventoryMovements || []).map((movement, index) => {
    const item = items.find(entry => entry.id === movement.itemId) || items.find(entry =>
      movement.itemName && globalThis.inventoryItemMatchesNameUnit(entry, movement.itemName, movement.unit)
    );
    const itemId = item?.id || movement.itemId || `legacy:${globalThis.normalizedInventoryValue(movement.itemName)}|${globalThis.normalizedInventoryValue(movement.unit)}`;
    const date = String(movement.date || movement.createdAt || '').slice(0, 10);
    const rawQuantity = Number(movement.quantity);
    const quantity = Number.isFinite(rawQuantity) ? Math.abs(rawQuantity) : 0;
    const delta = movement.type === 'issue' ? -quantity
      : movement.type === 'opening' || movement.type === 'receipt' ? quantity : 0;
    return {
      movement,
      index,
      date,
      sortKey: String(movement.createdAt || date),
      itemId,
      itemName: movement.itemName || item?.name || '—',
      unit: movement.unit || item?.unit || '',
      quantity,
      delta
    };
  }).sort((a, b) => a.sortKey.localeCompare(b.sortKey) || a.index - b.index);

  const balances = new Map();
  const allRows = orderedMovements.map(row => {
    const balanceAfter = (balances.get(row.itemId) || 0) + row.delta;
    balances.set(row.itemId, balanceAfter);
    return { ...row, balanceAfter };
  });
  const inDateRange = row =>
    (!fromDate || (row.date && row.date >= fromDate)) &&
    (!toDate || (row.date && row.date <= toDate));
  const periodRows = selectedItem && !invalidDateRange
    ? allRows.filter(row => row.itemId === selectedItem.id && inDateRange(row))
    : [];
  const visibleRows = invalidDateRange ? [] : allRows.filter(row =>
    (!selectedItemId || row.itemId === selectedItemId) &&
    inDateRange(row) &&
    (!selectedType || row.movement.type === selectedType)
  );
  const openingBalance = selectedItem && fromDate && !invalidDateRange
    ? allRows.filter(row => row.itemId === selectedItem.id && row.date && row.date < fromDate)
      .reduce((sum, row) => sum + row.delta, 0)
    : null;
  const endingBalance = selectedItem
    ? toDate && !invalidDateRange
      ? allRows.filter(row => row.itemId === selectedItem.id && row.date && row.date <= toDate)
        .reduce((sum, row) => sum + row.delta, 0)
      : Number(selectedItem.stock) || 0
    : null;
  const incoming = periodRows
    .filter(row => row.movement.type === 'opening' || row.movement.type === 'receipt')
    .reduce((sum, row) => sum + row.quantity, 0);
  const outgoing = periodRows
    .filter(row => row.movement.type === 'issue')
    .reduce((sum, row) => sum + row.quantity, 0);

  return {
    items: selectedItem ? [selectedItem] : items,
    selectedItem,
    fromDate,
    toDate,
    selectedType,
    invalidDateRange,
    rows: visibleRows,
    openingBalance,
    endingBalance,
    incoming,
    outgoing
  };
}

function inventoryMovementRowsHtml(rows) {
  return rows.map(row => {
    const movement = row.movement;
    const incoming = movement.type === 'opening' || movement.type === 'receipt' ? globalThis.fmt(row.quantity) : '—';
    const outgoing = movement.type === 'issue' ? globalThis.fmt(row.quantity) : '—';
    const reference = movement.reference || movement.voucherNo || movement.poNumber || '—';
    const party = [movement.department, movement.recipient].filter(Boolean).join(' · ') || '—';
    return `<tr>
      <td>${globalThis.esc(row.date || '—')}</td>
      <td><span class="pill ${globalThis.inventoryMovementTypeClass(movement.type)}">${globalThis.inventoryMovementTypeLabel(movement.type)}</span></td>
      <td>${globalThis.esc(row.itemName)}</td>
      <td>${globalThis.esc(row.unit || '—')}</td>
      <td>${incoming}</td>
      <td>${outgoing}</td>
      <td>${globalThis.fmt(row.balanceAfter)} ${globalThis.esc(row.unit)}</td>
      <td>${globalThis.esc(reference)}</td>
      <td>${globalThis.esc(party)}</td>
    </tr>`;
  }).join('') || '<tr><td colspan="9"><div class="empty">لا توجد حركات مطابقة للتصفية.</div></td></tr>';
}

function renderInventoryMovementReport() {
  const itemSelect = globalThis.$('inventoryMovementItemFilter');
  if (!itemSelect) return;
  const selectedItemId = itemSelect.value;
  itemSelect.innerHTML = '<option value="">كل الأصناف</option>' + (globalThis.db.inventoryItems || []).map(item =>
    `<option value="${globalThis.esc(item.id)}">${globalThis.esc(item.name)} (${globalThis.esc(item.unit)})</option>`
  ).join('');
  itemSelect.value = selectedItemId;

  const report = globalThis.getInventoryMovementReportData();
  globalThis.$('inventoryMovementReport').innerHTML = globalThis.inventoryMovementRowsHtml(report.rows);
  if (report.invalidDateRange) {
    globalThis.$('inventoryMovementSummary').innerHTML = '<div class="notice">تاريخ البداية يجب أن يسبق تاريخ النهاية أو يساويه.</div>';
    return;
  }
  if (report.selectedItem) {
    const unit = globalThis.esc(report.selectedItem.unit || '');
    const metrics = [
      ['الرصيد الحالي', `${globalThis.fmt(Number(report.selectedItem.stock) || 0)} ${unit}`],
      ['الوارد في الفترة', `${globalThis.fmt(report.incoming)} ${unit}`],
      ['الصادر في الفترة', `${globalThis.fmt(report.outgoing)} ${unit}`],
      ...(report.openingBalance === null ? [] : [['الرصيد قبل الفترة', `${globalThis.fmt(report.openingBalance)} ${unit}`]]),
      ['الرصيد بنهاية الفترة', `${globalThis.fmt(report.endingBalance)} ${unit}`],
      ['الحركات المطابقة', String(report.rows.length)]
    ];
    globalThis.$('inventoryMovementSummary').innerHTML = metrics.map(([label, value]) =>
      `<div class="stat"><div class="label">${label}</div><strong>${value}</strong></div>`
    ).join('');
  } else {
    globalThis.$('inventoryMovementSummary').innerHTML = `
      <div class="stat"><div class="label">الحركات المطابقة</div><strong>${report.rows.length}</strong></div>
      <div class="stat"><div class="label">الأصناف في التقرير</div><strong>${report.items.length}</strong></div>
    `;
  }
}

function resetInventoryMovementFilters() {
  globalThis.$('inventoryMovementItemFilter').value = '';
  globalThis.$('inventoryMovementFromDate').value = '';
  globalThis.$('inventoryMovementToDate').value = '';
  globalThis.$('inventoryMovementTypeFilter').value = '';
  globalThis.renderInventoryMovementReport();
}

function printInventoryMovementReport() {
  const report = globalThis.getInventoryMovementReportData();
  if (report.invalidDateRange) {
    globalThis.toast('تحقق من ترتيب تاريخ البداية والنهاية قبل الطباعة.');
    return;
  }

  const company = globalThis.db.settings || {};
  const logo = globalThis.safeImg(company.logo) ? `<img class="imr-logo" src="${globalThis.esc(globalThis.safeImg(company.logo))}" alt="شعار">` : '';
  const currentStockRows = report.items.map(item => `
    <tr>
      <td>${globalThis.esc(item.name)}</td><td>${globalThis.esc(item.unit)}</td><td>${globalThis.fmt(Number(item.stock) || 0)}</td>
      <td>${Number(item.minStock) > 0 ? globalThis.fmt(item.minStock) : 'غير محدد'}</td>
      <td>${globalThis.isInventoryLowStock(item) ? 'منخفض' : 'متوفر'}</td>
    </tr>
  `).join('') || '<tr><td colspan="5">لا توجد أصناف مسجلة.</td></tr>';
  const filterLabel = [
    `الصنف: ${report.selectedItem ? report.selectedItem.name : 'كل الأصناف'}`,
    `الفترة: ${report.fromDate || 'من البداية'} - ${report.toDate || 'حتى الآن'}`,
    `نوع الحركة: ${report.selectedType ? globalThis.inventoryMovementTypeLabel(report.selectedType) : 'كل الحركات'}`
  ].map(esc).join(' · ');
  const summary = report.selectedItem ? `
    <section class="imr-summary">
      <div><b>الرصيد الحالي</b>${globalThis.fmt(Number(report.selectedItem.stock) || 0)} ${globalThis.esc(report.selectedItem.unit)}</div>
      <div><b>الوارد في الفترة</b>${globalThis.fmt(report.incoming)} ${globalThis.esc(report.selectedItem.unit)}</div>
      <div><b>الصادر في الفترة</b>${globalThis.fmt(report.outgoing)} ${globalThis.esc(report.selectedItem.unit)}</div>
      ${report.openingBalance === null ? '' : `<div><b>الرصيد قبل الفترة</b>${globalThis.fmt(report.openingBalance)} ${globalThis.esc(report.selectedItem.unit)}</div>`}
      <div><b>الرصيد بنهاية الفترة</b>${globalThis.fmt(report.endingBalance)} ${globalThis.esc(report.selectedItem.unit)}</div>
    </section>
  ` : '';

  let stage = document.getElementById('inventoryMovementPrintStage');
  if (stage) stage.remove();
  stage = document.createElement('div');
  stage.id = 'inventoryMovementPrintStage';
  stage.innerHTML = `
    <header class="imr-header">
      <div class="imr-brand">${logo}<div><p class="imr-company">${globalThis.esc(company.companyName || 'LABBY PROCUREMENT')}</p><div class="imr-meta">${globalThis.esc(company.companyWeb || '')}${company.companyContact ? '<br>' + globalThis.esc(company.companyContact) : ''}</div></div></div>
      <div class="imr-title"><h1>تقرير حركة المخزون</h1><div class="imr-meta">${globalThis.esc(globalThis.getLocalDateStr())}</div></div>
    </header>
    <div class="imr-filters">${filterLabel}</div>
    ${summary}
    <h2>الأرصدة الحالية</h2>
    <table><thead><tr><th>الصنف</th><th>الوحدة</th><th>الرصيد الحالي</th><th>حد التنبيه</th><th>الحالة</th></tr></thead><tbody>${currentStockRows}</tbody></table>
    <h2>تفاصيل الحركات — الرصيد بعد كل حركة</h2>
    <table><thead><tr><th>التاريخ</th><th>نوع الحركة</th><th>الصنف</th><th>الوحدة</th><th>وارد</th><th>صادر</th><th>الرصيد</th><th>المرجع</th><th>القسم / المستلم</th></tr></thead><tbody>${globalThis.inventoryMovementRowsHtml(report.rows)}</tbody></table>
    <footer class="imr-footer"><span>${globalThis.esc(company.companyName || 'LABBY PROCUREMENT')} · تقرير داخلي للمخزون</span><span>تاريخ الطباعة: ${globalThis.esc(globalThis.getLocalDateStr())}</span></footer>
  `;
  document.body.appendChild(stage);
  document.body.classList.add('printing-inventory-report');
  const cleanup = () => {
    document.body.classList.remove('printing-inventory-report');
    if (stage?.parentNode) stage.remove();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup, { once: true });
  const images = [...stage.querySelectorAll('img')];
  Promise.all(images.map(image => image.complete ? Promise.resolve() : new Promise(resolve => {
    image.onload = resolve;
    image.onerror = resolve;
  }))).then(() => setTimeout(() => window.print(), 120));
}

function setInventoryPanel(panelName) {
  const activePanel = globalThis.$('inventoryPanel-' + panelName);
  if (!activePanel) return;
  document.querySelectorAll('#page-inventory .inventory-panel').forEach(panel =>
    panel.classList.toggle('hidden', panel !== activePanel)
  );
  document.querySelectorAll('#page-inventory [data-inventory-panel]').forEach(button => {
    const active = button.dataset.inventoryPanel === panelName;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', String(active));
  });
}

function renderInventory() {
  if (!globalThis.$('inventoryList')) return;
  if (!Array.isArray(globalThis.db.inventoryItems)) globalThis.db.inventoryItems = [];
  if (!Array.isArray(globalThis.db.inventoryMovements)) globalThis.db.inventoryMovements = [];
  if (!Array.isArray(globalThis.db.inventoryReceipts)) globalThis.db.inventoryReceipts = [];
  if (!Array.isArray(globalThis.db.inventoryIssues)) globalThis.db.inventoryIssues = [];

  const items = globalThis.db.inventoryItems;
  const lowStock = items.filter(isInventoryLowStock);
  const pendingOrders = (globalThis.db.purchaseOrders || []).filter(po =>
    (po.items || []).some((line, index) =>
      (Number(line.qty) || 0) - globalThis.getReceivedQuantity(po, index) > 1e-9
    )
  );
  const pendingLines = pendingOrders.reduce((count, po) =>
    count + (po.items || []).filter((line, index) =>
      (Number(line.qty) || 0) - globalThis.getReceivedQuantity(po, index) > 1e-9
    ).length, 0
  );

  globalThis.$('inventoryTotalItems').textContent = items.length;
  globalThis.$('inventoryLowItems').textContent = lowStock.length;
  globalThis.$('inventoryPendingLines').textContent = pendingLines;
  globalThis.$('inventoryReceiptCount').textContent = globalThis.db.inventoryMovements.length;
  globalThis.$('inventoryReceivingTabCount').textContent = pendingLines;
  globalThis.$('navBadgeInventory').textContent = lowStock.length;
  globalThis.renderInventoryRestockItems(lowStock);

  const search = (globalThis.$('inventorySearch').value || '').trim().toLocaleLowerCase();
  const visibleItems = items.filter(item => `${item.name} ${item.unit}`.toLocaleLowerCase().includes(search));
  globalThis.$('inventoryList').innerHTML = visibleItems.map(item => {
    const stock = Number(item.stock) || 0;
    const isLow = globalThis.isInventoryLowStock(item);
    return `<tr>
      <td><input data-inventory-name="${globalThis.esc(item.id)}" value="${globalThis.esc(item.name)}" aria-label="اسم الصنف"></td>
      <td>${globalThis.esc(item.unit)}</td>
      <td>${globalThis.fmt(stock)}</td>
      <td>${Number(item.minStock) > 0 ? globalThis.fmt(item.minStock) : 'غير محدد'}</td>
      <td><span class="pill ${isLow ? 'pill-red' : 'pill-green'}">${stock <= 0 ? 'نفد' : isLow ? 'منخفض' : 'متوفر'}</span></td>
      <td><div style="display:grid;gap:5px">
        <div style="display:flex;gap:5px;align-items:center"><input data-inventory-threshold="${globalThis.esc(item.id)}" type="number" min="0" step="any" value="${Number(item.minStock) || 0}" aria-label="حد التنبيه للصنف ${globalThis.esc(item.name)}"><button class="btn-light btn-sm" type="button" data-save-threshold="${globalThis.esc(item.id)}">حفظ الحد</button></div>
        <button class="btn-outline btn-sm" type="button" data-save-name="${globalThis.esc(item.id)}">حفظ الاسم</button>
      </div></td>
    </tr>`;
  }).join('') || '<tr><td colspan="6"><div class="empty">لا توجد أصناف مخزون مطابقة.</div></td></tr>';

  document.querySelectorAll('[data-save-threshold]').forEach(button => {
    button.addEventListener('click', () => globalThis.saveInventoryThreshold(button.dataset.saveThreshold));
  });
  document.querySelectorAll('[data-save-name]').forEach(button => {
    button.addEventListener('click', () => globalThis.renameInventoryItem(button.dataset.saveName));
  });

  globalThis.$('inventoryReceipts').innerHTML = pendingOrders.map(po => {
    const rows = (po.items || []).map((line, index) => {
      const ordered = Number(line.qty) || 0;
      const received = globalThis.getReceivedQuantity(po, index);
      const remaining = Math.max(0, ordered - received);
      if (remaining <= 1e-9) return '';
      return `<tr>
        <td>${globalThis.esc(line.desc || '—')}</td>
        <td>${globalThis.esc(line.unit || '—')}</td>
        <td>${globalThis.fmt(ordered)}</td>
        <td>${globalThis.fmt(received)}</td>
        <td><b>${globalThis.fmt(remaining)}</b></td>
        <td><input data-receive-quantity data-po-id="${globalThis.esc(po.id)}" data-line-index="${index}" type="number" min="0" max="${remaining}" step="any" value="0" aria-label="كمية الاستلام ${globalThis.esc(line.desc || '')}"></td>
      </tr>`;
    }).join('');
    return `<div class="inventory-receipt-card">
      <div class="cardhead">
        <div><h3>${globalThis.esc(po.poNumber || 'أمر شراء')} · ${globalThis.esc(po.supplier || 'مورد غير محدد')}</h3><small>RFQ: ${globalThis.esc(po.rfq || '—')} · الحالة: ${globalThis.esc(po.status || 'صادر ومعتمد')}</small></div>
        <button class="btn-green-solid btn-sm" type="button" data-receive-po="${globalThis.esc(po.id)}">تسجيل الاستلام</button>
      </div>
      <div class="tablewrap"><table>
        <thead><tr><th>الصنف</th><th>الوحدة</th><th>المطلوب</th><th>المستلم</th><th>المتبقي</th><th>استلام الآن</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
      <label class="muted" style="display:flex;align-items:center;gap:8px;margin-top:12px">
        صورة فاتورة الاستلام (اختياري)
        <input data-receipt-invoice data-po-id="${globalThis.esc(po.id)}" type="file" accept="image/*">
      </label>
    </div>`;
  }).join('') || '<div class="empty">لا توجد بنود متبقية للاستلام من أوامر الشراء.</div>';

  document.querySelectorAll('[data-receive-po]').forEach(button => {
    button.addEventListener('click', () => globalThis.receivePurchaseOrder(button.dataset.receivePo));
  });

  globalThis.$('inventoryReceiptHistory').innerHTML = globalThis.db.inventoryReceipts.length ? globalThis.db.inventoryReceipts.slice(0, 30).map(receipt => `
    <div class="item">
      <div>
        <strong>${globalThis.esc(receipt.poNumber || 'استلام مشتريات')} · ${globalThis.esc(receipt.supplier || '')}</strong>
        <small>${globalThis.esc(receipt.date || '—')} · عدد البنود المستلمة: ${(receipt.items || []).length}</small>
      </div>
      <div class="item-actions">
        ${receipt.invoiceImage ? `<button class="btn-light btn-sm" type="button" data-show-invoice="${globalThis.esc(receipt.id)}">عرض الفاتورة</button>` : '<span class="muted">لا توجد فاتورة مرفقة</span>'}
      </div>
    </div>
  `).join('') : '<div class="empty">لا توجد عمليات استلام مسجلة بعد.</div>';
  document.querySelectorAll('[data-show-invoice]').forEach(button => {
    button.addEventListener('click', () => globalThis.showInventoryInvoice(button.dataset.showInvoice));
  });

  globalThis.$('inventoryIssueList').innerHTML = globalThis.db.inventoryIssues.length ? globalThis.db.inventoryIssues.slice(0, 30).map(issue => `
    <div class="item">
      <div>
        <strong>${globalThis.esc(issue.voucherNo)} · ${globalThis.esc(issue.department)}</strong>
        <small>${globalThis.esc(issue.date)} · المستلم: ${globalThis.esc(issue.recipient)} · الأصناف: ${(issue.items || []).length}${issue.requestRef ? ' · المرجع: ' + globalThis.esc(issue.requestRef) : ''}</small>
      </div>
      <div class="item-actions"><button class="btn-primary btn-sm" type="button" data-print-voucher="${globalThis.esc(issue.id)}">طباعة / حفظ PDF</button></div>
    </div>
  `).join('') : '<div class="empty">لا توجد أذونات تسليم مسجلة بعد.</div>';
  document.querySelectorAll('[data-print-voucher]').forEach(button => {
    button.addEventListener('click', () => globalThis.printDeliveryVoucher(button.dataset.printVoucher));
  });

  const movements = [...db.inventoryMovements].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).slice(0, 30);
  globalThis.$('inventoryHistory').innerHTML = movements.map(movement => {
    const movementLabel = movement.type === 'opening'
      ? 'رصيد افتتاحي'
      : movement.type === 'issue' ? 'صرف بإذن تسليم' : 'استلام مشتريات';
    const pillClass = movement.type === 'opening' ? 'pill-gray' : movement.type === 'issue' ? 'pill-amber' : 'pill-green';
    return `<tr>
      <td>${globalThis.esc(movement.date || '—')}</td>
      <td><span class="pill ${pillClass}">${movementLabel}</span></td>
      <td>${globalThis.esc(movement.itemName || '—')}</td>
      <td>${globalThis.fmt(movement.quantity)} ${globalThis.esc(movement.unit || '')}</td>
      <td>${globalThis.esc(movement.reference || movement.voucherNo || movement.poNumber || '—')}</td>
    </tr>`;
  }).join('') || '<tr><td colspan="5"><div class="empty">لا توجد حركات مسجلة بعد.</div></td></tr>';

  globalThis.renderInventoryMovementReport();
  globalThis.refreshInventoryIssueRequests();
  globalThis.refreshInventoryIssueItemOptions();
}

function showInventoryInvoice(receiptId) {
  const receipt = (globalThis.db.inventoryReceipts || []).find(entry => entry.id === receiptId);
  if (!receipt?.invoiceImage) {
    globalThis.toast('صورة الفاتورة غير متاحة.');
    return;
  }
  globalThis.$('inventoryInvoiceTitle').textContent = `فاتورة ${receipt.poNumber || 'الاستلام'}${receipt.invoiceFileName ? ' · ' + receipt.invoiceFileName : ''}`;
  globalThis.$('inventoryInvoiceImage').src = receipt.invoiceImage;
  globalThis.$('inventoryInvoiceModal').classList.remove('hidden');
}

function closeInventoryInvoice() {
  globalThis.$('inventoryInvoiceModal').classList.add('hidden');
  globalThis.$('inventoryInvoiceImage').removeAttribute('src');
}

function printDeliveryVoucher(issueId) {
  const voucher = (globalThis.db.inventoryIssues || []).find(issue => issue.id === issueId);
  if (!voucher) {
    globalThis.toast('إذن التسليم غير موجود.');
    return;
  }

  const company = globalThis.db.settings || {};
  const logo = globalThis.safeImg(company.logo) ? `<img class="dv-logo" src="${globalThis.esc(globalThis.safeImg(company.logo))}" alt="شعار">` : '';
  const rows = (voucher.items || []).map((item, index) => `
    <tr><td>${index + 1}</td><td style="text-align:right">${globalThis.esc(item.itemName)}</td><td>${globalThis.esc(item.unit)}</td><td>${globalThis.fmt(item.quantity)}</td></tr>
  `).join('');
  const field = (label, value) => `<div class="dv-field"><b>${label}</b>${globalThis.esc(value || '—')}</div>`;

  let stage = document.getElementById('deliveryVoucherPrintStage');
  if (stage) stage.remove();
  stage = document.createElement('div');
  stage.id = 'deliveryVoucherPrintStage';
  stage.innerHTML = `
    <header class="dv-header">
      <div class="dv-brand">${logo}<div><p class="dv-company">${globalThis.esc(company.companyName || 'LABBY PROCUREMENT')}</p><div class="dv-company-meta">${globalThis.esc(company.companyWeb || '')}${company.companyContact ? '<br>' + globalThis.esc(company.companyContact) : ''}</div></div></div>
      <div class="dv-title"><small>WAREHOUSE DELIVERY VOUCHER / إذن تسليم</small><h1>${globalThis.esc(voucher.voucherNo)}</h1></div>
    </header>
    <section class="dv-meta">
      ${field('تاريخ الإذن', voucher.date)}
      ${field('القسم الطالب', voucher.department)}
      ${field('مرجع الطلب', voucher.requestRef)}
      ${field('اسم المستلم', voucher.recipient)}
      ${field('أمين المستودع / المسلم', voucher.issuer)}
      ${field('عنوان الطلب', voucher.requestTitle)}
    </section>
    <table>
      <thead><tr><th style="width:12mm">م</th><th>الصنف المسلم</th><th style="width:28mm">الوحدة</th><th style="width:35mm">الكمية</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="dv-notes"><b>ملاحظات:</b><br>${globalThis.esc(voucher.notes || '—')}</div>
    <section class="dv-signatures">
      <div class="dv-sign">أمين المستودع / المسلم<br><b>${globalThis.esc(voucher.issuer)}</b><br>التوقيع: __________________</div>
      <div class="dv-sign">المستلم<br><b>${globalThis.esc(voucher.recipient)}</b><br>التوقيع: __________________</div>
      <div class="dv-sign">مسؤول القسم / الاعتماد<br><b>${globalThis.esc(voucher.department)}</b><br>التوقيع والختم: ____________</div>
    </section>
    <footer class="dv-footer"><span>${globalThis.esc(company.companyName || 'LABBY PROCUREMENT')} · إذن تسليم مواد</span><span>${globalThis.esc(voucher.voucherNo)} · ${globalThis.esc(voucher.date)}</span></footer>
  `;

  document.body.appendChild(stage);
  document.body.classList.add('printing-delivery');
  const cleanup = () => {
    document.body.classList.remove('printing-delivery');
    if (stage?.parentNode) stage.remove();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup, { once: true });
  const images = [...stage.querySelectorAll('img')];
  Promise.all(images.map(image => image.complete ? Promise.resolve() : new Promise(resolve => {
    image.onload = resolve;
    image.onerror = resolve;
  }))).then(() => setTimeout(() => window.print(), 120));
}

function printPurchaseOrder(poId) {
  const po = (globalThis.db.purchaseOrders || []).find(p => p.id === poId);
  if (!po) { globalThis.toast('أمر الشراء غير موجود'); return; }

  const company = globalThis.db.settings || {};
  const money = n => `${globalThis.fmt(n)} ${globalThis.esc(globalThis.currencyLabel(po.currency))}`;
  const field = (label, value) => `<div class="po-field"><b>${label}</b><span>${globalThis.esc(value || '—')}</span></div>`;

  const rows = (po.items || []).map((it, idx) => `
    <tr>
      <td class="po-imgcell">${globalThis.safeImg(it.image) ? `<img class="po-product-img" src="${globalThis.esc(globalThis.safeImg(it.image))}" alt="صورة ${idx + 1}">` : '<div class="po-noimg">لا توجد صورة</div>'}</td>
      <td class="po-desc">${globalThis.esc(it.desc || '—')}</td>
      <td>${globalThis.fmt(it.qty)}</td>
      <td>${globalThis.esc(it.unit || '—')}</td>
      <td>${money(it.price)}</td>
      <td><b>${money((+it.qty || 0) * (+it.price || 0))}</b></td>
    </tr>
  `).join('');

  const t = po.totals || globalThis.totals(po.items || [], po.discount, po.tax);
  const logo = globalThis.safeImg(company.logo) ? `<img class="po-logo" src="${globalThis.esc(globalThis.safeImg(company.logo))}" alt="شعار">` : '';

  let stage = document.getElementById('poPrintStage');
  if (stage) stage.remove();

  stage = document.createElement('div');
  stage.id = 'poPrintStage';
  stage.innerHTML = `
    <header class="po-header">
      <div class="po-brand">
        ${logo}
        <div>
          <p class="po-company">${globalThis.esc(company.companyName || 'LABBY PROCUREMENT')}</p>
          <div class="po-company-meta">${globalThis.esc(company.companyWeb || '')}${company.companyContact ? '<br>' + globalThis.esc(company.companyContact) : ''}</div>
        </div>
      </div>
      <div class="po-title">
        <small>PURCHASE ORDER / أمر شراء رسمي</small>
        <h1>${globalThis.esc(po.poNumber)}</h1>
      </div>
    </header>

    <section class="po-meta">
      <div class="po-panel">
        <h2>بيانات أمر الشراء</h2>
        <div class="po-fields">
          ${field('رقم أمر الشراء PO', po.poNumber)}
          ${field('تاريخ الإصدار', po.date)}
          ${field('مرجع RFQ', po.rfq)}
          ${field('رقم عرض السعر المعتمد', po.quoteNo)}
          ${field('العملة', globalThis.currencyLabel(po.currency))}
          ${field('مدة التوريد', po.delivery)}
        </div>
      </div>
      <div class="po-panel">
        <h2>بيانات المورد المعتمد</h2>
        <div class="po-fields">
          ${field('اسم المورد', po.supplier)}
          ${field('الشخص المسؤول', po.contact)}
          ${field('الهاتف', po.phone)}
          ${field('البريد / الموقع', po.email)}
          ${field('شروط الدفع', po.payment)}
          ${field('بلد المنشأ', po.origin)}
        </div>
      </div>
    </section>

    <h2 style="font-size:11px;font-weight:800;color:#1c3553;margin:0 0 6px">جدول الأصناف والكميات المعتمدة</h2>
    <table>
      <thead>
        <tr>
          <th class="po-imgcell">صورة الصنف</th>
          <th>وصف الصنف / المواصفات المعتمدة</th>
          <th style="width:15mm">الكمية</th>
          <th style="width:19mm">الوحدة</th>
          <th style="width:27mm">سعر الوحدة</th>
          <th style="width:29mm">الإجمالي</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>

    <section class="po-bottom">
      <div class="po-notes">
        <h3>شروط التوريد وملاحظات أمر الشراء</h3>
        <p>${globalThis.esc(po.notes || 'يلتزم المورد بتوريد الأصناف حسب المواصفات والكميات المعتمدة وتسليمها وفق شروط الدفع والتوريد المحددة.')}</p>
      </div>
      <div class="po-totals">
        <div class="po-totalrow"><span>المجموع الفرعي</span><b>${money(t.sub)}</b></div>
        <div class="po-totalrow"><span>الخصم</span><b>${money(t.disc)}</b></div>
        <div class="po-totalrow"><span>الضريبة (${globalThis.fmt(po.tax)}%)</span><b>${money(t.taxv)}</b></div>
        <div class="po-totalrow po-grand"><span>الإجمالي النهائي لأمر الشراء</span><b>${money(t.total)}</b></div>
      </div>
    </section>

    <section class="po-approvals">
      <div class="po-sign"><b>إعداد مسؤول المشتريات</b><span>الاسم والتوقيع</span></div>
      <div class="po-sign"><b>مراجعة الإدارة المالية</b><span>الاسم والتوقيع</span></div>
      <div class="po-sign"><b>اعتماد المدير العام / الختم</b><span>التوقيع والختم الرسمي</span></div>
    </section>

    <footer class="po-footer">
      <span>${globalThis.esc(company.companyName || 'LABBY PROCUREMENT')} · Official Purchase Order</span>
      <span>رقم الأمر: ${globalThis.esc(po.poNumber)} · مرجع RFQ: ${globalThis.esc(po.rfq || '—')}</span>
    </footer>
  `;

  document.body.appendChild(stage);
  document.body.classList.add('printing-po');
  const cleanup = () => {
    document.body.classList.remove('printing-po');
    if (stage && stage.parentNode) stage.remove();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);

  const imgs = [...stage.querySelectorAll('img')];
  Promise.all(imgs.map(img => img.complete ? Promise.resolve() : new Promise(res => { img.onload = res; img.onerror = res; })))
    .then(() => setTimeout(() => window.print(), 120));
}

// ==================== 7. ARCHIVE MODULE ====================

export { issuePurchaseOrderFromQuote, renderPurchaseOrders, deletePurchaseOrder, normalizedInventoryValue, inventoryItemMatchesNameUnit, isInventoryLowStock, getReceivedQuantity, getMatchingInventoryRequest, getPendingInventoryPurchaseOrder, getInventoryRestockBlocker, updateInventoryRestockCreateButton, renderInventoryRestockItems, createInventoryRestockRequest, addInventoryItem, saveInventoryThreshold, renameInventoryItem, refreshInventoryIssueRequests, selectInventoryIssueRequest, updateInventoryIssueRow, refreshInventoryIssueItemOptions, addInventoryIssueRow, createDeliveryVoucher, receivePurchaseOrder, inventoryMovementTypeLabel, inventoryMovementTypeClass, getInventoryMovementReportData, inventoryMovementRowsHtml, renderInventoryMovementReport, resetInventoryMovementFilters, printInventoryMovementReport, setInventoryPanel, renderInventory, showInventoryInvoice, closeInventoryInvoice, printDeliveryVoucher, printPurchaseOrder };
