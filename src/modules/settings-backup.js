function saveSettings() {
  globalThis.db.settings = {
    ...db.settings,
    companyName: globalThis.$('companyName').value.trim(),
    companyWeb: globalThis.$('companyWeb').value.trim(),
    companyContact: globalThis.$('companyContact').value.trim(),
    logo: globalThis.logoData
  };
  globalThis.persist();
  globalThis.toast('تم حفظ إعدادات الشركة');
}

async function loadLogo(e) {
  const f = e.target.files[0];
  if (!f) return;
  try {
    globalThis.logoData = await globalThis.compressImage(f, 260, 0.8);
    globalThis.$('logoPreview').innerHTML = `<img src="${globalThis.esc(globalThis.safeImg(globalThis.logoData))}">`;
    globalThis.updateLogo();
    globalThis.toast('تم ضغط الشعار وتحديث المعاينة');
  } catch (err) {
    globalThis.toast('تعذر تحميل صورة الشعار');
  }
}

function removeLogo() {
  globalThis.logoData = '';
  globalThis.$('logoPreview').textContent = 'لا يوجد شعار';
  globalThis.$('logoFile').value = '';
  globalThis.updateLogo();
}

function updateLogo() {
  const box = globalThis.$('sideLogo');
  if (globalThis.safeImg(globalThis.logoData)) {
    box.innerHTML = `<img src="${globalThis.esc(globalThis.safeImg(globalThis.logoData))}">`;
    if (globalThis.$('logoPreview')) globalThis.$('logoPreview').innerHTML = `<img src="${globalThis.esc(globalThis.safeImg(globalThis.logoData))}">`;
  } else {
    box.textContent = 'LB';
    if (globalThis.$('logoPreview')) globalThis.$('logoPreview').textContent = 'لا يوجد شعار';
  }
}

async function updateStorageMeter() {
  try {
    let usedMB = 0;
    let totalMB = 1024;
    let pct = 0.01;

    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      usedMB = (est.usage / (1024 * 1024)).toFixed(2);
      totalMB = Math.round(est.quota / (1024 * 1024));
      pct = Math.max(0.01, ((est.usage / est.quota) * 100)).toFixed(2);
    } else {
      const str = JSON.stringify(globalThis.db);
      usedMB = (str.length / (1024 * 1024)).toFixed(2);
      totalMB = 2048;
      pct = Math.max(0.01, ((usedMB / totalMB) * 100)).toFixed(2);
    }

    if (globalThis.$('storageUsagePill')) {
      globalThis.$('storageUsagePill').textContent = `المستخدم: ${usedMB} MB من ~${totalMB.toLocaleString()} MB (${pct}%) — قاعدة بيانات IndexedDB`;
    }
    if (globalThis.$('storageBarFill')) {
      globalThis.$('storageBarFill').style.width = Math.min(100, Math.max(1, pct)) + '%';
    }
  } catch (err) {
    console.warn('Storage calculation error:', err);
  }
}

function exportBackup() {
  const blob = new Blob([JSON.stringify(globalThis.db, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = 'labby-procurement-backup-' + globalThis.getLocalDateStr() + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  globalThis.toast('تم تنزيل النسخة الاحتياطية الكاملة');
}

function setAutomaticBackupStatus(message, state = 'ok') {
  const status = globalThis.$('automaticBackupStatus');
  if (!status) return;
  status.textContent = message;
  status.classList.toggle('pill-red', state === 'error');
  status.classList.toggle('pill-amber', state === 'pending');
  status.classList.toggle('pill-green', state === 'ok');
}

async function refreshAutomaticBackupList() {
  const select = globalThis.$('automaticBackupSelect');
  if (!select) return;
  if (!window.labbyBackup) {
    select.innerHTML = '<option value="">غير متاحة في وضع المتصفح</option>';
    globalThis.$('restoreAutomaticBackupButton').disabled = true;
    globalThis.setAutomaticBackupStatus('تتوفر النسخ التلقائية في تطبيق Windows فقط.', 'error');
    return [];
  }

  const selectedFilename = select.value;
  try {
    const backups = await window.labbyBackup.list();
    select.innerHTML = backups.map(backup => {
      const label = backup.filename.includes('before-restore-') ? 'نسخة قبل الاستعادة' : 'نسخة تلقائية';
      const sizeMB = (backup.size / (1024 * 1024)).toFixed(2);
      return `<option value="${globalThis.esc(backup.filename)}">${label} · ${globalThis.esc(new Date(backup.createdAt).toLocaleString('ar'))} · ${sizeMB} MB</option>`;
    }).join('') || '<option value="">لا توجد نسخ احتياطية بعد</option>';
    if (backups.some(backup => backup.filename === selectedFilename)) select.value = selectedFilename;
    globalThis.$('restoreAutomaticBackupButton').disabled = backups.length === 0;
    if (backups.length) {
      const latest = new Date(backups[0].createdAt).toLocaleString('ar');
      globalThis.setAutomaticBackupStatus(`آخر نسخة: ${latest} · ${backups.length} نسخة محفوظة`);
    } else {
      globalThis.setAutomaticBackupStatus('لم تُنشأ نسخة احتياطية بعد.', 'pending');
    }
    return backups;
  } catch (error) {
    console.error('Could not list automatic backups:', error);
    globalThis.setAutomaticBackupStatus('تعذر قراءة قائمة النسخ الاحتياطية.', 'error');
    return [];
  }
}

async function writeAutomaticBackup(kind = 'auto') {
  if (!window.labbyBackup) {
    globalThis.setAutomaticBackupStatus('تتوفر النسخ التلقائية في تطبيق Windows فقط.', 'error');
    return false;
  }
  if (globalThis.automaticBackupPromise) {
    try {
      await globalThis.automaticBackupPromise;
    } catch (error) {
      console.error('Previous automatic backup failed:', error);
    }
  }
  const operation = (async () => {
    globalThis.setAutomaticBackupStatus('جارٍ حفظ نسخة احتياطية...', 'pending');
    const result = await window.labbyBackup.save(JSON.stringify(globalThis.db), kind);
    await globalThis.refreshAutomaticBackupList();
    globalThis.setAutomaticBackupStatus(`تم حفظ النسخة الاحتياطية ${new Date(result.createdAt).toLocaleString('ar')}`);
    return true;
  })();
  globalThis.automaticBackupPromise = operation;
  try {
    return await operation;
  } catch (error) {
    console.error('Automatic backup failed:', error);
    globalThis.setAutomaticBackupStatus('فشل حفظ النسخة الاحتياطية. تحقق من مساحة القرص وصلاحيات الكتابة.', 'error');
    return false;
  } finally {
    if (globalThis.automaticBackupPromise === operation) globalThis.automaticBackupPromise = null;
  }
}

function scheduleAutomaticBackup() {
  if (!window.labbyBackup) return;
  if (globalThis.automaticBackupTimer) clearTimeout(globalThis.automaticBackupTimer);
  globalThis.setAutomaticBackupStatus('سيتم تحديث النسخة التلقائية بعد حفظ التغييرات...', 'pending');
  globalThis.automaticBackupTimer = setTimeout(() => {
    globalThis.automaticBackupTimer = null;
    globalThis.writeAutomaticBackup().catch(error => {
      console.error('Scheduled automatic backup failed:', error);
      globalThis.setAutomaticBackupStatus('فشل حفظ النسخة الاحتياطية التلقائية.', 'error');
    });
  }, 2000);
}

async function createAutomaticBackupNow() {
  const button = document.querySelector('[data-action="create-automatic-backup"]');
  if (button) button.disabled = true;
  const saved = await globalThis.writeAutomaticBackup();
  if (button) button.disabled = false;
  if (saved) globalThis.toast('تم حفظ النسخة الاحتياطية على هذا الجهاز.');
  else globalThis.toast('تعذر إنشاء النسخة الاحتياطية؛ راجع حالة النسخ في الإعدادات.');
}

function normalizeBackupData(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      !Array.isArray(data.suppliers) ||
      !Array.isArray(data.requests) ||
      !Array.isArray(data.quotes)) {
    throw new Error('Invalid procurement backup structure.');
  }
  const seed = globalThis.getSeedData();
  return {
    ...seed,
    ...data,
    suppliers: data.suppliers,
    requests: data.requests,
    quotes: data.quotes,
    purchaseOrders: Array.isArray(data.purchaseOrders) ? data.purchaseOrders : [],
    inventoryItems: Array.isArray(data.inventoryItems) ? data.inventoryItems : [],
    inventoryMovements: Array.isArray(data.inventoryMovements) ? data.inventoryMovements : [],
    inventoryReceipts: Array.isArray(data.inventoryReceipts) ? data.inventoryReceipts : [],
    inventoryIssues: Array.isArray(data.inventoryIssues) ? data.inventoryIssues : [],
    settings: { ...seed.settings, ...(data.settings || {}) },
    fx: {
      ...seed.fx,
      ...(data.fx || {}),
      ratesToUSD: { ...seed.fx.ratesToUSD, ...(data.fx?.ratesToUSD || {}) }
    }
  };
}

async function restoreSelectedAutomaticBackup() {
  if (!window.labbyBackup) return;
  const filename = globalThis.$('automaticBackupSelect').value;
  if (!filename) {
    globalThis.toast('حدد نسخة احتياطية لاستعادتها.');
    return;
  }
  if (!confirm('ستُستبدل بيانات البرنامج بالنسخة المحددة. سيُحفظ أولاً الوضع الحالي كنسخة «قبل الاستعادة». متابعة؟')) return;

  const button = globalThis.$('restoreAutomaticBackupButton');
  button.disabled = true;
  try {
    const json = await window.labbyBackup.read(filename);
    const nextDb = globalThis.normalizeBackupData(JSON.parse(json));
    if (!await globalThis.writeAutomaticBackup('before-restore')) {
      throw new Error('Could not save the pre-restore safety backup.');
    }
    const previousDb = globalThis.db;
    globalThis.db = nextDb;
    if (!await globalThis.persist()) {
      globalThis.db = previousDb;
      globalThis.refreshAll();
      globalThis.loadSettings();
      throw new Error('Restored data could not be saved to IndexedDB.');
    }
    globalThis.loadSettings();
    await globalThis.refreshAutomaticBackupList();
    globalThis.toast('تمت استعادة النسخة الاحتياطية بنجاح.');
  } catch (error) {
    console.error('Automatic backup restore failed:', error);
    globalThis.toast('تعذرت استعادة النسخة؛ بقيت البيانات الحالية دون تغيير.');
  } finally {
    button.disabled = false;
  }
}

function importBackup(e) {
  const f = e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = async () => {
    try {
      const nextDb = globalThis.normalizeBackupData(JSON.parse(r.result));
      if (!confirm('سيتم استبدال البيانات الحالية بمحتوى النسخة المستوردة. متابعة؟')) return;
      if (window.labbyBackup && !await globalThis.writeAutomaticBackup('before-restore')) {
        throw new Error('Could not save the pre-import safety backup.');
      }
      const previousDb = globalThis.db;
      globalThis.db = nextDb;
      globalThis.logoData = globalThis.db.settings?.logo || '';
      if (!await globalThis.persist()) {
        globalThis.db = previousDb;
        globalThis.refreshAll();
        globalThis.loadSettings();
        throw new Error('Imported data could not be saved to IndexedDB.');
      }
      globalThis.loadSettings();
      await globalThis.refreshAutomaticBackupList();
      globalThis.toast('تم استيراد النسخة الاحتياطية بنجاح إلى قاعدة البيانات');
    } catch (error) {
      console.error('Backup import failed:', error);
      globalThis.toast('تعذر استيراد النسخة الاحتياطية أو حفظها؛ لم تُستبدل البيانات الحالية.');
    }
  };
  r.onerror = () => {
    console.error('Could not read the selected backup file:', r.error);
    globalThis.toast('تعذر قراءة ملف النسخة الاحتياطية.');
  };
  r.readAsText(f);
  e.target.value = '';
}

async function resetDemoData() {
  if (!confirm('استعادة البيانات التجريبية الافتراضية؟ سيتم مسح التعديلات الحالية.')) return;
  if (window.labbyBackup && !await globalThis.writeAutomaticBackup('before-restore')) {
    globalThis.toast('تعذر حفظ نسخة من البيانات الحالية؛ لم تتم استعادة البيانات التجريبية.');
    return;
  }
  const previousDb = globalThis.db;
  globalThis.db = globalThis.getSeedData();
  globalThis.logoData = globalThis.db.settings.logo;
  if (!await globalThis.persist()) {
    globalThis.db = previousDb;
    globalThis.refreshAll();
    globalThis.loadSettings();
    return;
  }
  globalThis.loadSettings();
  globalThis.resetQuote(true);
  globalThis.toast('تمت استعادة البيانات الافتراضية');
}

function loadSettings() {
  const s = globalThis.db.settings || {};
  globalThis.$('companyName').value = s.companyName || 'LABBY PROCUREMENT';
  globalThis.$('companyWeb').value = s.companyWeb || '';
  globalThis.$('companyContact').value = s.companyContact || '';
  globalThis.logoData = s.logo || '';
  globalThis.updateLogo();
}

// ==================== GLOBAL REFRESH ====================

export { saveSettings, loadLogo, removeLogo, updateLogo, updateStorageMeter, exportBackup, setAutomaticBackupStatus, refreshAutomaticBackupList, writeAutomaticBackup, scheduleAutomaticBackup, createAutomaticBackupNow, normalizeBackupData, restoreSelectedAutomaticBackup, importBackup, resetDemoData, loadSettings };
