function refreshAll() {
  if (globalThis.supplierSelectFill) globalThis.supplierSelectFill();
  if (globalThis.requestSelectFill) globalThis.requestSelectFill();

  globalThis.$('navBadgeSup').textContent = globalThis.db.suppliers.length;
  const openReqs = globalThis.db.requests.filter(r => r.status !== 'تمت الترسية').length;
  globalThis.$('navBadgeReq').textContent = openReqs;
  globalThis.$('navBadgeArc').textContent = globalThis.db.quotes.length;
  if (globalThis.$('navBadgePO')) globalThis.$('navBadgePO').textContent = (globalThis.db.purchaseOrders || []).length;
  if (globalThis.$('navBadgeInventory') && globalThis.isInventoryLowStock) {
    globalThis.$('navBadgeInventory').textContent = (globalThis.db.inventoryItems || []).filter(globalThis.isInventoryLowStock).length;
  }

  globalThis.$('statSuppliers').textContent = globalThis.db.suppliers.length;
  globalThis.$('statOpenReq').textContent = openReqs;
  globalThis.$('statTotalReq').textContent = `من إجمالي ${globalThis.db.requests.length} طلبات شراء`;
  globalThis.$('statQuotes').textContent = globalThis.db.quotes.length;
  const awardedCount = globalThis.db.quotes.filter(q => q.awarded).length;
  globalThis.$('statAwardedCount').textContent = `${awardedCount} عروض فائزة مرساة`;

  const analytics = globalThis.computeSavingsAnalytics?.();
  const baseCur = analytics?.baseCur || globalThis.db.fx?.base || 'USD';
  globalThis.$('statSavings').textContent = globalThis.fmt(analytics?.totalSavings || 0) + ' ' + globalThis.currencyLabel(baseCur);

  globalThis.$('recentRequests').innerHTML = globalThis.db.requests.slice(0, 4).map(r => `
    <div class="item"><div><strong>${globalThis.esc(r.title)}</strong><small>${globalThis.esc(r.rfq)} · ${globalThis.esc(r.dept)}</small></div>
    <span class="pill ${r.status === 'تمت الترسية' ? 'pill-green' : 'pill-amber'}">${globalThis.esc(r.status)}</span></div>
  `).join('') || '<div class="empty">لا توجد طلبات شراء مسجلة.</div>';
  globalThis.$('recentQuotes').innerHTML = globalThis.db.quotes.slice(0, 4).map(q => `
    <div class="item"><div><strong>${globalThis.esc(q.supplier)} ${q.awarded ? '🏆' : ''}</strong>
    <small>${globalThis.esc(q.rfq)} · ${globalThis.esc(q.no)} · ${globalThis.esc(q.date || '')}</small></div>
    <b>${globalThis.fmt(q.totals?.total)} ${globalThis.esc(globalThis.currencyLabel(q.currency))}</b></div>
  `).join('') || '<div class="empty">لا توجد عروض أسعار بعد.</div>';

  if (globalThis.updateLogo) globalThis.updateLogo();

  const activePage = document.querySelector('.page:not(.hidden)')?.id?.replace('page-', '');
  const activeRenderers = {
    suppliers: globalThis.renderSuppliers,
    requests: globalThis.renderRequests,
    orders: globalThis.renderPurchaseOrders,
    inventory: globalThis.renderInventory,
    archive: globalThis.renderArchive,
    evaluation: () => {
      globalThis.fillEvalSuppliers?.();
      globalThis.renderEvaluationLeaderboard?.();
    },
    reports: globalThis.renderReports
  };
  if (activeRenderers[activePage]) activeRenderers[activePage]();
}

// ==================== INITIALIZE & AUTO-MIGRATION ====================
async function initApp() {
  await globalThis.seedDataReady;
  // Start from the external seed for a fresh browser profile. Previously the
  // state was left as an empty object when IndexedDB had no saved record.
  globalThis.db = globalThis.getSeedData();
  const readStored = key => Promise.race([
    globalThis.idb.get(key),
    new Promise((_, reject) => setTimeout(() => reject(new Error('IndexedDB read timeout')), 3000))
  ]);
  let needsMigrationSave = false;
  try {
    let saved = await readStored(globalThis.IDB_KEY);
    if (!saved) {
      // Automatic migration from localStorage
      const legacyRaw = localStorage.getItem(globalThis.DBKEY);
      if (legacyRaw) {
        saved = JSON.parse(legacyRaw);
        await globalThis.idb.set(globalThis.IDB_KEY, saved);
        console.log('Successfully migrated data from localStorage to IndexedDB!');
      }
    }
    if (saved && typeof saved === 'object') {
      const seed = globalThis.getSeedData();
      globalThis.db = {
        ...seed,
        ...saved,
        suppliers: Array.isArray(saved.suppliers) ? saved.suppliers : seed.suppliers,
        requests: Array.isArray(saved.requests) ? saved.requests : seed.requests,
        quotes: Array.isArray(saved.quotes) ? saved.quotes : seed.quotes,
        purchaseOrders: Array.isArray(saved.purchaseOrders) ? saved.purchaseOrders : seed.purchaseOrders,
        inventoryItems: Array.isArray(saved.inventoryItems) ? saved.inventoryItems : seed.inventoryItems,
        inventoryMovements: Array.isArray(saved.inventoryMovements) ? saved.inventoryMovements : seed.inventoryMovements,
        inventoryReceipts: Array.isArray(saved.inventoryReceipts) ? saved.inventoryReceipts : seed.inventoryReceipts,
        inventoryIssues: Array.isArray(saved.inventoryIssues) ? saved.inventoryIssues : seed.inventoryIssues,
        settings: { ...seed.settings, ...(saved.settings || {}) },
        fx: { ...seed.fx, ...(saved.fx || {}), ratesToUSD: { ...seed.fx.ratesToUSD, ...(saved.fx?.ratesToUSD || {}) } }
      };
    }
    // ترقية v3.3: تثبيت سعر الصرف للترسيات وأوامر الشراء القديمة
    const legacySnapshot = () => ({ ...globalThis.fxSnapshot(), legacy: true });
    globalThis.db.quotes.forEach(q => { if (q.awarded && !q.fxSnapshot) { q.fxSnapshot = legacySnapshot(); needsMigrationSave = true; } });
    (globalThis.db.purchaseOrders || []).forEach(p => { if (!p.fxSnapshot) { p.fxSnapshot = legacySnapshot(); needsMigrationSave = true; } });
    globalThis.authRecord = await readStored(globalThis.AUTH_KEY);
  } catch (err) {
    console.error('Error during database initialization:', err);
    globalThis.showAuthError('تعذر الوصول إلى قاعدة البيانات المحلية. أعد تشغيل التطبيق أو تحقق من صلاحياته.');
  }

  globalThis.setAuthMode(!globalThis.authRecord);
  globalThis.$('qDate').value = globalThis.getLocalDateStr();
  globalThis.$('qNo').value = globalThis.nextQuoteNo();
  globalThis.addQuoteRow();
  globalThis.loadSettings();
  globalThis.refreshAll();
  if (globalThis.addInventoryIssueRow && !globalThis.$('inventoryIssueRows').children.length) {
    globalThis.addInventoryIssueRow();
  }
  globalThis.updateStorageMeter();
  if (window.labbyBackup) {
    const backups = await globalThis.refreshAutomaticBackupList();
    const todayFilename = `labby-procurement-auto-${globalThis.getLocalDateStr()}.json`;
    if (!backups.some(backup => backup.filename === todayFilename)) {
      await globalThis.writeAutomaticBackup();
    }
  } else {
    globalThis.setAutomaticBackupStatus('تتوفر النسخ التلقائية في تطبيق Windows فقط.', 'error');
  }
  if (needsMigrationSave) await globalThis.persist();
}


// ==================== CENTRAL CLICK EVENTS ====================

export { refreshAll, initApp };
