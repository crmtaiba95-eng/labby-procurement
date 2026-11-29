import * as core from './modules/core.js';
import * as appLifecycle from './modules/app-lifecycle.js';
import * as events from './modules/events.js';

const loaded = new Map();
const loaders = {
  suppliers: () => import('./modules/suppliers.js'),
  requests: () => import('./modules/requests.js'),
  quote: () => import('./modules/quotes.js'),
  compare: () => import('./modules/comparison.js'),
  orders: () => import('./modules/procurement-inventory.js'),
  inventory: () => import('./modules/procurement-inventory.js'),
  archive: () => import('./modules/archive-evaluation.js'),
  evaluation: () => import('./modules/archive-evaluation.js'),
  reports: () => import('./modules/reports.js'),
  settings: () => import('./modules/settings-backup.js')
};

async function ensurePageModule(page) {
  const key = page === 'orders' || page === 'inventory' ? 'procurement' :
    page === 'archive' || page === 'evaluation' ? 'archive-evaluation' : page;
  if (!loaded.has(key)) {
    const loader = loaders[page];
    if (!loader) return;
    const promise = loader().then(moduleApi => {
      Object.assign(globalThis, moduleApi);
      if (key === 'procurement') {
        globalThis.$('inventoryItemForm')?.addEventListener('submit', globalThis.addInventoryItem);
        globalThis.$('deliveryVoucherForm')?.addEventListener('submit', globalThis.createDeliveryVoucher);
        if (!globalThis.$('inventoryIssueRows')?.children.length) globalThis.addInventoryIssueRow();
      }
      return moduleApi;
    });
    loaded.set(key, promise);
  }
  return loaded.get(key);
}

globalThis.ensurePageModule = ensurePageModule;
Object.assign(globalThis, core, appLifecycle, events);
globalThis.installEventHandlers();

// Only authentication, dashboard initialization, quote creation and settings
// are needed for the first paint. Other feature modules are loaded on demand.
async function bootstrap() {
  await Promise.all([ensurePageModule('quote'), ensurePageModule('settings')]);
  await globalThis.initApp();
  document.getElementById('appLoading')?.remove();
  // Load the small reports chunk after the first paint so dashboard savings
  // become available without blocking authentication and initial rendering.
  ensurePageModule('reports').then(() => globalThis.scheduleRefresh());
}

bootstrap().catch(error => {
  console.error('Application bootstrap failed:', error);
  const loading = document.getElementById('appLoading');
  if (loading) loading.textContent = 'تعذر تحميل النظام. أعد تحميل الصفحة.';
  globalThis.$('authError')?.classList.remove('hidden');
});
