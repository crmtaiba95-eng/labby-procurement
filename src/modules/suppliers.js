function calcSupplierScore(s) {
  const ev = s.eval || { quality: 4, price: 4, delivery: 4 };
  const pct = ((ev.quality / 5) * 40) + ((ev.price / 5) * 35) + ((ev.delivery / 5) * 25);
  return Math.round(pct);
}

function supplierSelectFill() {
  const sel = globalThis.$('qSupplier');
  if (!sel) return;
  const val = sel.value;
  sel.innerHTML = '<option value="">اختر من الدليل أو أدخل يدوياً</option>';
  globalThis.db.suppliers.forEach(s => {
    const o = document.createElement('option');
    o.value = s.id;
    o.textContent = `${s.name}${s.category ? ' (' + s.category + ')' : ''}`;
    sel.append(o);
  });
  sel.value = val;
}

function selectSupplier() {
  const s = globalThis.db.suppliers.find(x => x.id === globalThis.$('qSupplier').value);
  if (!s) return;
  globalThis.$('qSupplierName').value = s.name;
  globalThis.$('qContact').value = s.contact || '';
  globalThis.$('qPhone').value = s.phone || '';
  globalThis.$('qEmail').value = s.email || '';
  if (s.payment && !globalThis.$('qPayment').value) globalThis.$('qPayment').value = s.payment;
}

function openSupplier(id = null) {
  globalThis.editingSupplier = id;
  const s = globalThis.db.suppliers.find(x => x.id === id) || {};
  globalThis.$('supplierModalTitle').textContent = id ? 'تعديل ملف المورد' : 'إضافة ملف مورد جديد';
  [['sName', 'name'], ['sCategory', 'category'], ['sContact', 'contact'], ['sPhone', 'phone'], ['sEmail', 'email'], ['sLocation', 'location'], ['sTaxId', 'taxId'], ['sPayment', 'payment'], ['sNotes', 'notes']]
    .forEach(([a, b]) => globalThis.$(a).value = s[b] || '');
  globalThis.$('supplierModal').classList.remove('hidden');
}

function closeSupplier() { globalThis.$('supplierModal').classList.add('hidden'); }

function saveSupplier() {
  const name = globalThis.$('sName').value.trim();
  if (!name) { globalThis.toast('يرجى إدخال اسم المورد'); return; }
  const existing = globalThis.editingSupplier ? globalThis.db.suppliers.find(x => x.id === globalThis.editingSupplier) : null;
  const s = {
    id: globalThis.editingSupplier || globalThis.uid('S'),
    name,
    category: globalThis.$('sCategory').value.trim(),
    contact: globalThis.$('sContact').value.trim(),
    phone: globalThis.$('sPhone').value.trim(),
    email: globalThis.$('sEmail').value.trim(),
    location: globalThis.$('sLocation').value.trim(),
    taxId: globalThis.$('sTaxId').value.trim(),
    payment: globalThis.$('sPayment').value.trim(),
    notes: globalThis.$('sNotes').value.trim(),
    eval: existing?.eval || { quality: 4, price: 4, delivery: 4, notes: '' }
  };
  if (globalThis.editingSupplier) {
    const i = globalThis.db.suppliers.findIndex(x => x.id === globalThis.editingSupplier);
    globalThis.db.suppliers[i] = s;
  } else {
    globalThis.db.suppliers.unshift(s);
  }
  globalThis.closeSupplier();
  globalThis.persist();
  globalThis.toast('تم حفظ ملف المورد بنجاح');
}

function renderSuppliers() {
  const q = (globalThis.$('supplierSearch')?.value || '').toLowerCase();
  const catFilter = globalThis.$('supplierCatFilter')?.value || '';
  const cats = [...new Set(globalThis.db.suppliers.map(s => s.category).filter(Boolean))];

  if (globalThis.$('supplierCatFilter')) {
    globalThis.$('supplierCatFilter').innerHTML = '<option value="">جميع التخصصات</option>' + cats.map(c => `<option value="${globalThis.esc(c)}" ${c === catFilter ? 'selected' : ''}>${globalThis.esc(c)}</option>`).join('');
  }

  const arr = globalThis.db.suppliers.filter(s => {
    const matchCat = !catFilter || s.category === catFilter;
    const matchQ = [s.name, s.category, s.location, s.phone, s.contact, s.taxId].join(' ').toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  globalThis.$('supplierList').innerHTML = arr.length ? arr.map(s => {
    const score = globalThis.calcSupplierScore(s);
    const wins = globalThis.db.quotes.filter(qt => qt.awarded && (qt.supplierId === s.id || qt.supplier === s.name)).length;
    const wa = (s.phone || '').replace(/[^0-9]/g, '');
    return `
      <div class="item">
        <div style="flex:1;min-width:240px">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <strong>${globalThis.esc(s.name)}</strong>
            ${s.category ? `<span class="pill">${globalThis.esc(s.category)}</span>` : ''}
            <span class="pill ${score >= 85 ? 'pill-green' : score >= 70 ? 'pill-amber' : 'pill-red'}">التقييم: ${score}%</span>
            <span class="pill pill-gray">الترسيات الفائزة: ${wins}</span>
          </div>
          <small>
            ${globalThis.esc([
              s.contact ? 'المسؤول: ' + s.contact : '',
              s.phone ? 'هاتف: ' + s.phone : '',
              s.location ? 'الموقع: ' + s.location : '',
              s.taxId ? 'السجل: ' + s.taxId : ''
            ].filter(Boolean).join(' · '))}
          </small>
          ${s.payment ? `<small style="color:var(--navy2)">شروط الدفع: ${globalThis.esc(s.payment)}</small>` : ''}
        </div>
        <div class="item-actions">
          <button class="btn-green btn-sm" data-action="start-quote-supplier" data-id="${globalThis.jsArg(s.id)}">＋ عرض سعر</button>
          ${wa ? `<a href="https://wa.me/${wa}" target="_blank" rel="noopener noreferrer" style="text-decoration:none"><button type="button" class="btn-outline btn-sm">واتساب</button></a>` : ''}
          <button class="btn-light btn-sm" data-action="open-supplier" data-id="${globalThis.jsArg(s.id)}">تعديل الملف</button>
          <button class="btn-red btn-sm" data-action="delete-supplier" data-id="${globalThis.jsArg(s.id)}">حذف</button>
        </div>
      </div>
    `;
  }).join('') : '<div class="empty">لا يوجد موردون مطابقون. أضف ملف مورد جديد للبدء.</div>';
}

function startQuoteForSupplier(supId) {
  globalThis.go('quote');
  globalThis.resetQuote(true);
  globalThis.$('qSupplier').value = supId;
  globalThis.selectSupplier();
}

function deleteSupplier(id) {
  if (!confirm('حذف ملف المورد من الدليل؟ ستبقى عروضه السابقة محفوظة في الأرشيف.')) return;
  globalThis.db.suppliers = globalThis.db.suppliers.filter(s => s.id !== id);
  globalThis.persist();
  globalThis.toast('تم حذف المورد');
}

// ==================== PURCHASE REQUESTS MODULE (PR) ====================

export { calcSupplierScore, supplierSelectFill, selectSupplier, openSupplier, closeSupplier, saveSupplier, renderSuppliers, startQuoteForSupplier, deleteSupplier };
