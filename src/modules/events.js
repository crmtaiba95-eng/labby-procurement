// All former inline onclick handlers are routed through this delegated listener.
function readActionId(element, name = 'id') {
  const raw = element.dataset[name] || '';
  try { return JSON.parse(raw); } catch (_) { return raw; }
}
function handleActionClick(event) {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const action = target.dataset.action;
  const id = globalThis.readActionId(target);
  switch (action) {
    case 'new-quote': globalThis.go('quote'); globalThis.resetQuote(true); break;
    case 'go': globalThis.go(target.dataset.page); break;
    case 'set-inventory-panel': globalThis.setInventoryPanel(target.dataset.panel); break;
    case 'set-report-panel': globalThis.setReportPanel(target.dataset.panel); break;
    case 'choose-backup-file': globalThis.$('backupFile')?.click(); break;
    case 'save-quote': globalThis.saveQuote(target.dataset.copy === 'true'); break;
    case 'start-quote-supplier': globalThis.startQuoteForSupplier(id); break;
    case 'open-supplier': globalThis.openSupplier(id || null); break;
    case 'delete-supplier': globalThis.deleteSupplier(id); break;
    case 'create-quote-pr': globalThis.createQuoteFromPR(id); break;
    case 'compare-rfq': globalThis.goCompareRFQ(id); break;
    case 'open-request-edit': globalThis.openRequestModal(id); break;
    case 'delete-request': globalThis.deleteRequest(id); break;
    case 'award-quote': globalThis.awardQuote(id); break;
    case 'issue-po-quote': globalThis.issuePurchaseOrderFromQuote(id); break;
    case 'print-po': globalThis.printPurchaseOrder(id); break;
    case 'delete-po': globalThis.deletePurchaseOrder(id); break;
    case 'load-quote': globalThis.loadQuote(id); break;
    case 'print-archived': globalThis.printArchived(id); break;
    case 'delete-quote': globalThis.deleteQuote(id); break;
    case 'logout': globalThis.logout(); break;
    case 'open-request-modal': globalThis.openRequestModal(); break;
    case 'reset-quote': globalThis.resetQuote(false); break;
    case 'add-quote-row': globalThis.addQuoteRow(); break;
    case 'print-quote': globalThis.printQuote(); break;
    case 'print-compare': globalThis.printCompare(); break;
    case 'create-restock-request': globalThis.createInventoryRestockRequest(); break;
    case 'print-inventory-report': globalThis.printInventoryMovementReport(); break;
    case 'reset-inventory-filters': globalThis.resetInventoryMovementFilters(); break;
    case 'add-inventory-issue-row': globalThis.addInventoryIssueRow(); break;
    case 'export-backup': globalThis.exportBackup(); break;
    case 'save-supplier-evaluation': globalThis.saveSupplierEvaluation(); break;
    case 'export-report-csv': globalThis.exportActiveReportCSV(); break;
    case 'print-operational-report': globalThis.printActiveOperationalReport(); break;
    case 'reset-report-dates': globalThis.resetOperationalReportDates(); break;
    case 'save-settings': globalThis.saveSettings(); break;
    case 'remove-logo': globalThis.removeLogo(); break;
    case 'create-automatic-backup': globalThis.createAutomaticBackupNow(); break;
    case 'refresh-backups': globalThis.refreshAutomaticBackupList(); break;
    case 'restore-backup': globalThis.restoreSelectedAutomaticBackup(); break;
    case 'reset-demo-data': globalThis.resetDemoData(); break;
    case 'save-supplier': globalThis.saveSupplier(); break;
    case 'close-supplier': globalThis.closeSupplier(); break;
    case 'save-request': globalThis.saveRequest(); break;
    case 'close-request-modal': globalThis.closeRequestModal(); break;
    case 'close-invoice': globalThis.closeInventoryInvoice(); break;
    default: console.warn('Unknown data-action:', action);
  }
}



function installEventHandlers() { document.addEventListener('click', handleActionClick); }

export { readActionId, handleActionClick, installEventHandlers };
