globalThis.$ = id => document.getElementById(id);
globalThis.DBKEY = 'labby_procurement_erp_v3';
globalThis.IDB_NAME = 'labby_erp_indexeddb';
globalThis.IDB_STORE = 'app_state';
globalThis.IDB_KEY = 'erp_current_db';
globalThis.AUTH_KEY = 'labby_local_auth_v1';
globalThis.PASSWORD_ITERATIONS = 310000;

globalThis.DEFAULT_LOGO = '/assets/labby-logo.webp';
globalThis.seedData = null;
globalThis.seedDataReady = fetch('/data/seed.json', { cache: 'force-cache' })
  .then(response => {
    if (!response.ok) throw new Error(`Seed data request failed: ${response.status}`);
    return response.json();
  })
  .then(seed => { globalThis.seedData = seed; return seed; });

function getSeedData() {
  return JSON.parse(JSON.stringify(globalThis.seedData || {}));
}

function getLocalDateStr() {
  return new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

// ==================== INDEXEDDB ENGINE ====================
globalThis.idb = {
  open() {
    if (!idbConnectionPromise) {
      idbConnectionPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open(globalThis.IDB_NAME, 1);
        req.onupgradeneeded = e => {
          const d = e.target.result;
          if (!d.objectStoreNames.contains(globalThis.IDB_STORE)) {
            d.createObjectStore(globalThis.IDB_STORE);
          }
        };
        req.onsuccess = () => {
          const database = req.result;
          database.onclose = () => { idbConnectionPromise = null; };
          database.onerror = () => { idbConnectionPromise = null; };
          resolve(database);
        };
        req.onerror = () => {
          idbConnectionPromise = null;
          reject(req.error);
        };
      });
    }
    return idbConnectionPromise;
  },
  async get(key) {
    const d = await this.open();
    return new Promise((resolve, reject) => {
      const tx = d.transaction(globalThis.IDB_STORE, 'readonly');
      const store = tx.objectStore(globalThis.IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },
  async set(key, value) {
    const d = await this.open();
    return new Promise((resolve, reject) => {
      const tx = d.transaction(globalThis.IDB_STORE, 'readwrite');
      const store = tx.objectStore(globalThis.IDB_STORE);
      const req = store.put(value, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }
};

globalThis.db = {};
globalThis.authRecord = null;
globalThis.editingSupplier = null;
globalThis.editingRequest = null;
globalThis.editingQuote = null;
globalThis.logoData = globalThis.DEFAULT_LOGO;
globalThis.selectedCompareQuoteIds = [];
globalThis.automaticBackupTimer = null;
globalThis.automaticBackupPromise = null;

// ==================== EXCHANGE RATE HELPERS ====================
function getFxConfig() {
  const defaults = globalThis.seedData?.fx || { base: 'USD', ratesToUSD: { USD: 1 }, updatedAt: '' };
  if (!globalThis.db.fx || typeof globalThis.db.fx !== 'object') globalThis.db.fx = { ...defaults };
  globalThis.db.fx.base = globalThis.ALL_CURRENCIES.includes(globalThis.db.fx.base) ? globalThis.db.fx.base : defaults.base;
  globalThis.db.fx.ratesToUSD = { ...defaults.ratesToUSD, ...(globalThis.db.fx.ratesToUSD || {}) };
  for (const code of globalThis.ALL_CURRENCIES) {
    const rate = Number(globalThis.db.fx.ratesToUSD[code]);
    if (!Number.isFinite(rate) || rate <= 0) globalThis.db.fx.ratesToUSD[code] = defaults.ratesToUSD[code];
    else globalThis.db.fx.ratesToUSD[code] = rate;
  }
  globalThis.db.fx.updatedAt = globalThis.db.fx.updatedAt || defaults.updatedAt;
  return globalThis.db.fx;
}

function convertCurrency(amount, fromCur, toCur, ratesOverride) {
  const val = Number(amount);
  if (!Number.isFinite(val)) return 0;
  const src = globalThis.currency(fromCur);
  const dst = globalThis.currency(toCur);
  if (src === dst) return val;
  const rates = { ...getFxConfig().ratesToUSD, ...(ratesOverride || {}) };
  const srcInUsd = Number(rates[src]);
  const dstInUsd = Number(rates[dst]);
  if (!(srcInUsd > 0) || !(dstInUsd > 0)) return NaN;
  return (val * srcInUsd) / dstInUsd;
}

function getRateInBase(fromCur, baseCur) {
  return globalThis.convertCurrency(1, fromCur, baseCur);
}

function setRateInBase(targetCur, rateInBase, baseCur) {
  const num = Number(rateInBase);
  if (!globalThis.ALL_CURRENCIES.includes(targetCur) || !globalThis.ALL_CURRENCIES.includes(baseCur) || !Number.isFinite(num) || num <= 0) {
    globalThis.toast('أدخل سعر صرف صحيحاً أكبر من صفر');
    return false;
  }
  const fx = globalThis.getFxConfig();
  const baseInUsd = Number(fx.ratesToUSD[baseCur]);
  if (!(baseInUsd > 0)) {
    globalThis.toast('تعذر تحديد سعر العملة المرجعية');
    return false;
  }
  fx.ratesToUSD[targetCur] = num * baseInUsd;
  fx.updatedAt = globalThis.getLocalDateStr();
  return true;
}

function renderFxCalculator(activeCurrencies = []) {
  const grid = globalThis.$('fxRatesGrid');
  if (!grid) return;
  const fx = globalThis.getFxConfig();
  const base = fx.base || 'USD';
  if (globalThis.$('fxBaseCurrency')) globalThis.$('fxBaseCurrency').value = base;
  if (globalThis.$('fxRateCaption')) {
    const ageDays = fx.updatedAt ? Math.floor((Date.now() - new Date(fx.updatedAt + 'T00:00:00').getTime()) / 86400000) : null;
    const stale = ageDays !== null && ageDays > 7 ? ` · ⚠ مضى ${ageDays} يوماً على آخر تحديث؛ راجع الأسعار قبل الترسية` : '';
    globalThis.$('fxRateCaption').textContent = `قيمة وحدة واحدة بالعملة المرجعية (${globalThis.currencyLabel(base)}) · آخر تحديث: ${fx.updatedAt || '—'}${stale}`;
  }

  const listToShow = activeCurrencies.length
    ? [...new Set([...activeCurrencies, ...ALL_CURRENCIES.filter(c => c !== base && (c === 'SYP' || c === 'USD'))])]
    : globalThis.ALL_CURRENCIES.filter(c => c !== base);

  grid.innerHTML = listToShow.filter(c => c !== base).map(c => {
    const rate = globalThis.getRateInBase(c, base);
    const step = rate < 0.001 ? '0.000001' : rate < 1 ? '0.0001' : '0.01';
    const decimals = rate < 0.001 ? 6 : rate < 0.1 ? 4 : 4;
    return `
      <div class="fx-cell">
        <label>1 ${globalThis.esc(globalThis.currencyLabel(c))} (${c}) = بالـ ${globalThis.esc(globalThis.currencyLabel(base))}</label>
        <input type="number" step="${step}" min="0" value="${Number(rate.toFixed(decimals))}" onchange="globalThis.onFxRateInput('${c}', this.value)">
      </div>
    `;
  }).join('');
}

function onFxBaseChange() {
  const fx = globalThis.getFxConfig();
  fx.base = globalThis.$('fxBaseCurrency').value || 'USD';
  fx.updatedAt = globalThis.getLocalDateStr();
  globalThis.persist();
  globalThis.renderCompare();
}

function onFxRateInput(targetCur, val) {
  const fx = globalThis.getFxConfig();
  if (!globalThis.setRateInBase(targetCur, val, fx.base || 'USD')) return;
  globalThis.persist();
  globalThis.renderCompare();
}

// ==================== PERSISTENCE & STORAGE ====================
let idbConnectionPromise = null;
let refreshFrame = null;

function debounce(callback, wait = 150) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => callback(...args), wait);
  };
}

function scheduleRefresh() {
  if (refreshFrame !== null) return;
  const flush = () => {
    refreshFrame = null;
    globalThis.refreshAll();
  };
  refreshFrame = typeof requestAnimationFrame === 'function'
    ? requestAnimationFrame(flush)
    : setTimeout(flush, 0);
}

async function persist() {
  try {
    await globalThis.idb.set(globalThis.IDB_KEY, globalThis.db);
    // Optional fallback cache
    try { localStorage.setItem(globalThis.DBKEY, JSON.stringify(globalThis.db)); } catch(e){}
    globalThis.scheduleRefresh();
    globalThis.updateStorageMeter();
    globalThis.scheduleAutomaticBackup();
    return true;
  } catch (e) {
    console.error('Error saving to IndexedDB:', e);
    globalThis.toast('تحذير: حدث خطأ أثناء الحفظ في قاعدة البيانات المحلية!');
    return false;
  }
}

// Compress and convert to high-efficiency WebP format
function compressImage(file, maxDim = 360, quality = 0.75) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Invalid image'));
      return;
    }
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        try {
          const webpData = canvas.toDataURL('image/webp', quality);
          if (webpData.startsWith('data:image/webp')) {
            resolve(webpData);
            return;
          }
        } catch (e) {}
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = ev.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function toast(msg) {
  globalThis.$('toast').textContent = msg;
  globalThis.$('toast').classList.remove('hidden');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => globalThis.$('toast').classList.add('hidden'), 3200);
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

// ==================== P0 HELPERS (v3.3) ====================
// ترميز آمن لقيمة داخل معالج onclick (يتجنب كسر النص أو حقن الكود)
function jsArg(v) { return globalThis.esc(JSON.stringify(String(v ?? ''))); }
// قبول الصور بصيغة data:image المعروفة فقط
function safeImg(v) {
  const s = String(v || '');
  return /^data:image\/(?:png|jpe?g|webp|gif|svg\+xml);base64,[A-Za-z0-9+\/=]*$/.test(s) ? s : '';
}
// تقريب مالي إلى خانتين عشريتين
function r2(n) {
  const x = Number(n);
  return Number.isFinite(x) ? Math.round((x + Number.EPSILON) * 100) / 100 : 0;
}
function uid(prefix) { return prefix + Date.now() + Math.random().toString(36).slice(2, 7); }
// ترقيم تسلسلي: أكبر رقم موجود + 1 (لا يتكرر بعد الحذف)
function nextDocNumber(prefix, existing, pad = 3) {
  const used = new Set();
  let max = 0;
  (existing || []).forEach(v => {
    const s = String(v || '');
    used.add(s);
    if (s.startsWith(prefix) && /^\d+$/.test(s.slice(prefix.length))) {
      max = Math.max(max, Number(s.slice(prefix.length)));
    }
  });
  let n = max + 1, candidate;
  do { candidate = prefix + String(n).padStart(pad, '0'); n++; } while (used.has(candidate));
  return candidate;
}
function nextQuoteNo() {
  return globalThis.nextDocNumber(`QT-${new Date().getFullYear()}-`, (globalThis.db.quotes || []).map(q => q.no));
}
function nextPONumber() {
  return globalThis.nextDocNumber(`PO-${new Date().getFullYear()}-`, (globalThis.db.purchaseOrders || []).map(p => p.poNumber));
}
function nextCopyQuoteNo(base) {
  const used = new Set((globalThis.db.quotes || []).map(q => q.no));
  let k = 1, candidate;
  do { candidate = `${base}-COPY-${String(k).padStart(2, '0')}`; k++; } while (used.has(candidate));
  return candidate;
}
// لقطة من أسعار الصرف تُحفظ مع الترسية وأمر الشراء
function fxSnapshot() {
  const fx = globalThis.getFxConfig();
  return { date: fx.updatedAt || globalThis.getLocalDateStr(), savedAt: new Date().toISOString(), ratesToUSD: { ...fx.ratesToUSD } };
}
function cascadeRFQRename(oldRfq, newRfq) {
  (globalThis.db.quotes || []).forEach(q => { if (q.rfq === oldRfq) q.rfq = newRfq; });
  (globalThis.db.purchaseOrders || []).forEach(p => { if (p.rfq === oldRfq) p.rfq = newRfq; });
  (globalThis.db.inventoryIssues || []).forEach(i => { if (i.requestRef === oldRfq) i.requestRef = newRfq; });
}
// تطبيق/إلغاء الترسية لعرض واحد مع تثبيت سعر الصرف
function applyAward(target, willAward) {
  (globalThis.db.quotes || []).forEach(q => {
    if (q.rfq === target.rfq) { q.awarded = willAward && q.id === target.id; delete q.fxSnapshot; }
  });
  if (willAward) target.fxSnapshot = globalThis.fxSnapshot();
  const pr = globalThis.db.requests.find(r => r.rfq === target.rfq);
  if (pr) pr.status = willAward ? 'تمت الترسية' : 'قيد التسعير';
}

function bytesToHex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

async function hashPassword(password, salt) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const result = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: globalThis.PASSWORD_ITERATIONS, hash: 'SHA-256' },
    key,
    256
  );
  return globalThis.bytesToHex(new Uint8Array(result));
}

function hashesMatch(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string' || left.length !== right.length) return false;
  let difference = 0;
  for (let i = 0; i < left.length; i++) difference |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return difference === 0;
}

function setAuthMode(isSetup) {
  globalThis.$('authTitle').textContent = isSetup ? 'إنشاء كلمة مرور' : 'تسجيل الدخول';
  globalThis.$('authMessage').textContent = isSetup
    ? 'أنشئ كلمة مرور محلية لحماية فتح التطبيق على هذا الجهاز.'
    : 'أدخل كلمة المرور للمتابعة إلى نظام المشتريات.';
  globalThis.$('authPasswordLabel').textContent = isSetup ? 'كلمة مرور جديدة' : 'كلمة المرور';
  globalThis.$('authPassword').autocomplete = isSetup ? 'new-password' : 'current-password';
  globalThis.$('authPassword').minLength = isSetup ? 8 : 1;
  globalThis.$('authPasswordConfirm').required = isSetup;
  globalThis.$('authConfirmField').classList.toggle('hidden', !isSetup);
  globalThis.$('authSubmit').textContent = isSetup ? 'إنشاء كلمة المرور' : 'دخول';
}

function showAuthError(message) {
  globalThis.$('authError').textContent = message;
  globalThis.$('authError').classList.remove('hidden');
}

function enterApplication() {
  globalThis.$('authError').classList.add('hidden');
  globalThis.$('authPassword').value = '';
  globalThis.$('authPasswordConfirm').value = '';
  globalThis.$('authGate').classList.add('hidden');
  document.querySelector('.shell').classList.remove('hidden');
}

async function submitAuth(event) {
  event.preventDefault();
  const isSetup = !globalThis.authRecord;
  const password = globalThis.$('authPassword').value;
  const button = globalThis.$('authSubmit');
  button.disabled = true;
  globalThis.$('authError').classList.add('hidden');

  try {
    if (isSetup) {
      if (password.length < 8) {
        globalThis.showAuthError('يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.');
        return;
      }
      if (password !== globalThis.$('authPasswordConfirm').value) {
        globalThis.showAuthError('كلمتا المرور غير متطابقتين.');
        return;
      }
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const newAuthRecord = {
        version: 1,
        salt: btoa(String.fromCharCode(...salt)),
        hash: await globalThis.hashPassword(password, salt)
      };
      await globalThis.idb.set(globalThis.AUTH_KEY, newAuthRecord);
      globalThis.authRecord = newAuthRecord;
    } else {
      const salt = Uint8Array.from(atob(globalThis.authRecord.salt), character => character.charCodeAt(0));
      const candidate = await globalThis.hashPassword(password, salt);
      if (!globalThis.hashesMatch(candidate, globalThis.authRecord.hash)) {
        globalThis.showAuthError('كلمة المرور غير صحيحة.');
        return;
      }
    }
    globalThis.enterApplication();
  } catch (error) {
    console.error('Authentication failed:', error);
    globalThis.showAuthError('تعذر إكمال العملية. تحقق من صلاحية تخزين التطبيق ثم أعد المحاولة.');
  } finally {
    button.disabled = false;
  }
}

async function logout() {
  const backupSaved = await globalThis.writeAutomaticBackup();
  if (!backupSaved && !confirm('تعذر إنشاء النسخة الاحتياطية التلقائية. هل تريد تسجيل الخروج رغم ذلك؟')) {
    return;
  }
  if (backupSaved && confirm('تم حفظ النسخة على هذا الجهاز. هل تريد أيضًا تنزيل نسخة خارجية؟')) {
    globalThis.exportBackup();
  }
  document.querySelector('.shell').classList.add('hidden');
  globalThis.$('authGate').classList.remove('hidden');
  globalThis.$('authPassword').value = '';
  globalThis.$('authPasswordConfirm').value = '';
  globalThis.$('authError').classList.add('hidden');
  globalThis.setAuthMode(false);
  globalThis.$('authPassword').focus();
}

globalThis.$('authForm').addEventListener('submit', submitAuth);

function currency(v) { return v || 'USD'; }
function currencyLabel(v) {
  const map = { SYP: 'ل.س', USD: 'USD', EUR: 'EUR', TRY: 'TRY', SAR: 'SAR', AED: 'AED', GBP: 'GBP', CHF: 'CHF', JOD: 'JOD' };
  return map[v] || v || 'USD';
}
function fmt(n) {
  return (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// ==================== NAVIGATION ====================
async function go(page) {
  if (globalThis.ensurePageModule) await globalThis.ensurePageModule(page);
  document.querySelectorAll('.page').forEach(x => x.classList.add('hidden'));
  const target = globalThis.$('page-' + page);
  if (target) target.classList.remove('hidden');
  document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('active', b.dataset.page === page));
  if (page === 'settings') globalThis.refreshAutomaticBackupList();
  
  const titles = {
    dashboard: 'لوحة التحكم',
    suppliers: 'الموردون (ملفات شاملة)',
    requests: 'طلبات الشراء (PR)',
    quote: 'عروض الأسعار و PDF',
    compare: 'مقارنة الأسعار وحاسبة الصرف',
    orders: 'أوامر الشراء الرسمية (PO)',
    inventory: 'المخزون واستلام المشتريات',
    archive: 'الأرشيف الموحد',
    evaluation: 'تقييم أداء الموردين',
    reports: 'التقارير وتحليل التوفير',
    settings: 'إعدادات الشركة'
  };
  globalThis.$('crumb').textContent = titles[page] || page;

  if (page === 'compare') { globalThis.fillRFQ(); globalThis.onCompareRFQChange(); }
  if (page === 'orders') globalThis.renderPurchaseOrders();
  if (page === 'inventory') globalThis.renderInventory();
  if (page === 'archive') globalThis.renderArchive();
  if (page === 'suppliers') globalThis.renderSuppliers();
  if (page === 'requests') globalThis.renderRequests();
  if (page === 'evaluation') { globalThis.fillEvalSuppliers(); globalThis.renderEvaluationLeaderboard(); }
  if (page === 'reports') globalThis.renderReports();
  if (page === 'settings') {
    globalThis.updateStorageMeter();
    globalThis.refreshAutomaticBackupList();
  }
  window.scrollTo(0, 0);
}
document.querySelectorAll('.nav button').forEach(b => b.addEventListener('click', () => globalThis.go(b.dataset.page)));

// ==================== SUPPLIERS MODULE ====================

export { getSeedData, getLocalDateStr, getFxConfig, convertCurrency, getRateInBase, setRateInBase, renderFxCalculator, onFxBaseChange, onFxRateInput, persist, debounce, scheduleRefresh, compressImage, toast, esc, jsArg, safeImg, r2, uid, nextDocNumber, nextQuoteNo, nextPONumber, nextCopyQuoteNo, fxSnapshot, cascadeRFQRename, applyAward, bytesToHex, hashPassword, hashesMatch, setAuthMode, showAuthError, enterApplication, submitAuth, logout, currency, currencyLabel, fmt, go };
