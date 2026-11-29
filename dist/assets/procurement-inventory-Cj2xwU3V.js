function M(s){const e=globalThis.db.quotes.find(i=>i.id===s);if(!e){globalThis.toast("لم يتم العثور على عرض السعر");return}const t=(globalThis.db.purchaseOrders||[]).find(i=>i.rfq===e.rfq&&i.quoteId!==e.id);if(t){globalThis.toast(`صدر أمر الشراء ${t.poNumber} من عرض آخر لهذا الطلب؛ احذفه أولاً قبل الإصدار من هذا العرض.`);return}e.awarded||globalThis.applyAward(e,!0),Array.isArray(globalThis.db.purchaseOrders)||(globalThis.db.purchaseOrders=[]);let o=globalThis.db.purchaseOrders.find(i=>i.quoteId===e.id);o||(o={id:globalThis.uid("PO"),poNumber:globalThis.nextPONumber(),date:globalThis.getLocalDateStr(),quoteId:e.id,quoteNo:e.no,rfq:e.rfq,supplierId:e.supplierId||"",supplier:e.supplier,contact:e.contact||"",phone:e.phone||"",email:e.email||"",currency:e.currency||"USD",validity:e.validity||"",delivery:e.delivery||"حسب الاتفاق",payment:e.payment||"نقداً عند الاستلام",origin:e.origin||"",items:JSON.parse(JSON.stringify(e.items||[])),discount:e.discount||0,tax:e.tax||0,notes:e.notes||"يلتزم المورد بتوريد الأصناف المعتمدة مطابقة للمواصفات والكميات المذكورة.",totals:e.totals||globalThis.totals(e.items||[],e.discount,e.tax),fxSnapshot:globalThis.fxSnapshot(),status:"صادر ومعتمد"},globalThis.db.purchaseOrders.unshift(o)),globalThis.persist(),globalThis.toast(`تم إصدار أمر الشراء الرسمي (${o.poNumber})`),globalThis.go("orders")}function L(){const s=globalThis.$("poList");if(!s)return;const e=(globalThis.$("poSearch")?.value||"").toLowerCase(),o=(Array.isArray(globalThis.db.purchaseOrders)?globalThis.db.purchaseOrders:[]).filter(i=>[i.poNumber,i.supplier,i.rfq,i.quoteNo,i.currency].join(" ").toLowerCase().includes(e));s.innerHTML=o.length?o.map(i=>`
    <div class="item winner-card">
      <div style="flex:1;min-width:240px">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span class="pill pill-green">🧾 ${globalThis.esc(i.poNumber)}</span>
          <strong>${globalThis.esc(i.supplier)}</strong>
          <span class="pill">${globalThis.esc(globalThis.currencyLabel(i.currency))}</span>
          <span class="pill pill-gray">${globalThis.esc(i.status||"صادر")}</span>
        </div>
        <small>مرجع RFQ: ${globalThis.esc(i.rfq||"—")} · عرض رقم: ${globalThis.esc(i.quoteNo||"—")} · تاريخ الإصدار: ${globalThis.esc(i.date||"—")}</small>
        <small style="color:var(--navy);font-weight:bold">القيمة الإجمالية: ${globalThis.fmt(i.totals?.total)} ${globalThis.esc(globalThis.currencyLabel(i.currency))} · التوريد: ${globalThis.esc(i.delivery||"—")} · الدفع: ${globalThis.esc(i.payment||"—")}</small>
      </div>
      <div class="item-actions">
        <button class="btn-primary btn-sm" data-action="print-po" data-id="${globalThis.jsArg(i.id)}">🖨️ طباعة / تصدير PDF</button>
        <button class="btn-red btn-sm" data-action="delete-po" data-id="${globalThis.jsArg(i.id)}">حذف</button>
      </div>
    </div>
  `).join(""):'<div class="empty">لا توجد أوامر شراء صادرة بعد. انتقل إلى «مقارنة الأسعار» واضغط على «إصدار أمر شراء رسمي (PO)».</div>'}function w(s){if((globalThis.db.inventoryMovements||[]).some(e=>e.poId===s)){globalThis.toast("لا يمكن حذف أمر شراء تم استلام كميات منه؛ حفاظاً على سجل المخزون.");return}confirm("حذف أمر الشراء من السجل؟")&&(globalThis.db.purchaseOrders=(globalThis.db.purchaseOrders||[]).filter(e=>e.id!==s),globalThis.persist(),globalThis.renderPurchaseOrders(),globalThis.toast("تم حذف أمر الشراء"))}function k(s){return String(s||"").normalize("NFKC").trim().replace(/\s+/g," ").toLocaleLowerCase()}function A(s,e,t){const o=globalThis.normalizedInventoryValue(e),i=globalThis.normalizedInventoryValue(t);return globalThis.normalizedInventoryValue(s.name)===o&&globalThis.normalizedInventoryValue(s.unit)===i?!0:(Array.isArray(s.aliases)?s.aliases:[]).some(a=>globalThis.normalizedInventoryValue(a.name)===o&&globalThis.normalizedInventoryValue(a.unit)===i)}function R(s){const e=Number(s.stock)||0,t=Number(s.minStock)||0;return e<=0||t>0&&e<=t}function O(s,e){return(globalThis.db.inventoryMovements||[]).filter(t=>t.type==="receipt"&&t.poId===s.id&&t.lineIndex===e).reduce((t,o)=>t+(Number(o.quantity)||0),0)}function E(s){return(globalThis.db.requests||[]).find(e=>{if(!(e.items||[]).some(i=>globalThis.inventoryItemMatchesNameUnit(s,i.desc,i.unit)))return!1;if(e.status!=="تمت الترسية")return!0;const o=(globalThis.db.purchaseOrders||[]).filter(i=>i.rfq===e.rfq);return o.length?o.some(i=>{const a=i.items||[];return!a.length||a.some((r,n)=>(Number(r.qty)||0)-globalThis.getReceivedQuantity(i,n)>1e-9)}):!0})||null}function D(s){for(const e of globalThis.db.purchaseOrders||[]){const t=e.items||[];for(let o=0;o<t.length;o+=1){const i=t[o];if(globalThis.inventoryItemMatchesNameUnit(s,i.desc,i.unit)&&(Number(i.qty)||0)-globalThis.getReceivedQuantity(e,o)>1e-9)return e}}return null}function P(s){const e=globalThis.getPendingInventoryPurchaseOrder(s);if(e)return`أمر شراء قائم ${e.poNumber||""}`.trim();const t=globalThis.getMatchingInventoryRequest(s);return t?`طلب قائم ${t.rfq||t.id}`:""}function _(){const s=globalThis.$("inventoryRestockCreateButton");s&&(s.disabled=!document.querySelector("[data-restock-select]:checked"))}function x(s){const e=globalThis.$("inventoryRestockList");e&&(e.innerHTML=s.map(t=>{const o=globalThis.getInventoryRestockBlocker(t),i=!!o;return`<tr>
      <td><input type="checkbox" data-restock-select="${globalThis.esc(t.id)}" aria-label="اختيار ${globalThis.esc(t.name)}" ${i?"disabled":""} onchange="globalThis.updateInventoryRestockCreateButton()"></td>
      <td>${globalThis.esc(t.name)}</td>
      <td>${globalThis.fmt(t.stock)} ${globalThis.esc(t.unit)}</td>
      <td>${Number(t.minStock)>0?globalThis.fmt(t.minStock):"غير محدد"}</td>
      <td><input type="number" min="0.001" step="any" value="" placeholder="أدخل الكمية" data-restock-quantity="${globalThis.esc(t.id)}" aria-label="كمية إعادة التوريد للصنف ${globalThis.esc(t.name)}" ${i?"disabled":""}></td>
      <td>${o?`<span class="pill pill-amber">${globalThis.esc(o)}</span>`:'<span class="pill pill-red">يحتاج إعادة توريد</span>'}</td>
    </tr>`}).join("")||'<tr><td colspan="6"><div class="empty">لا توجد أصناف عند حد التنبيه أو أقل.</div></td></tr>',globalThis.updateInventoryRestockCreateButton())}async function C(){const s=[...document.querySelectorAll("[data-restock-select]:checked")];if(!s.length){globalThis.toast("حدد صنفاً واحداً على الأقل لإنشاء طلب إعادة التوريد.");return}const e=[];for(const o of s){const i=(globalThis.db.inventoryItems||[]).find(d=>d.id===o.dataset.restockSelect);if(!i||!globalThis.isInventoryLowStock(i)){globalThis.toast("تغيرت حالة أحد الأصناف؛ حدّث قائمة المخزون ثم أعد المحاولة."),globalThis.renderInventory();return}const a=globalThis.getInventoryRestockBlocker(i);if(a){globalThis.toast(`لا يمكن تكرار الطلب للصنف ${i.name}: ${a}.`),globalThis.renderInventory();return}const r=[...document.querySelectorAll("[data-restock-quantity]")].find(d=>d.dataset.restockQuantity===i.id),n=r?Number(r.value):NaN;if(!Number.isFinite(n)||n<=0){globalThis.toast(`أدخل كمية إعادة توريد صحيحة للصنف ${i.name}.`),r?.focus();return}e.push({item:i,quantity:n})}Array.isArray(globalThis.db.requests)||(globalThis.db.requests=[]);const t={id:"PR"+Date.now()+Math.random().toString(36).slice(2,7),rfq:globalThis.getNextRequestRFQ(),dept:"إدارة المستودعات والإمداد",title:e.length===1?`إعادة توريد: ${e[0].item.name}`:`إعادة توريد ${e.length} أصناف للمستودع`,priority:e.some(o=>(Number(o.item.stock)||0)<=0)?"عاجل":"متوسط",dueDate:globalThis.getLocalDateStr(),status:"مفتوح",items:e.map(({item:o,quantity:i})=>({desc:o.name,qty:i,unit:o.unit}))};if(globalThis.db.requests.unshift(t),!await globalThis.persist()){globalThis.db.requests=globalThis.db.requests.filter(o=>o.id!==t.id),globalThis.refreshAll();return}globalThis.go("requests"),globalThis.toast(`تم إنشاء طلب إعادة التوريد ${t.rfq}.`)}function B(s){s.preventDefault();const e=globalThis.$("inventoryItemName").value.trim(),t=globalThis.$("inventoryItemUnit").value.trim(),o=Number(globalThis.$("inventoryOpeningStock").value),i=Number(globalThis.$("inventoryMinStock").value);if(!e||!t||!Number.isFinite(o)||o<0||!Number.isFinite(i)||i<0){globalThis.toast("أدخل اسم الصنف ووحدته وكميات صحيحة غير سالبة.");return}if((globalThis.db.inventoryItems||[]).some(n=>globalThis.inventoryItemMatchesNameUnit(n,e,t))){globalThis.toast("هذا الصنف مسجل مسبقاً بالاسم والوحدة نفسيهما.");return}const r={id:"INV"+Date.now()+Math.random().toString(36).slice(2,7),name:e,unit:t,aliases:[],stock:o,minStock:i,createdAt:new Date().toISOString()};globalThis.db.inventoryItems.push(r),o>0&&globalThis.db.inventoryMovements.push({id:"MOV"+Date.now()+Math.random().toString(36).slice(2,7),type:"opening",itemId:r.id,itemName:r.name,unit:r.unit,quantity:o,date:globalThis.getLocalDateStr(),createdAt:new Date().toISOString(),reference:"رصيد افتتاحي"}),globalThis.$("inventoryItemForm").reset(),globalThis.$("inventoryItemUnit").value="قطعة",globalThis.$("inventoryOpeningStock").value="0",globalThis.$("inventoryMinStock").value="0",globalThis.persist(),globalThis.toast("تم حفظ الصنف ورصيده الافتتاحي.")}function F(s){const e=(globalThis.db.inventoryItems||[]).find(i=>i.id===s),t=[...document.querySelectorAll("[data-inventory-threshold]")].find(i=>i.dataset.inventoryThreshold===s);if(!e||!t)return;const o=Number(t.value);if(!Number.isFinite(o)||o<0){globalThis.toast("أدخل حداً أدنى صحيحاً غير سالب.");return}e.minStock=o,globalThis.persist(),globalThis.toast("تم تحديث حد التنبيه للصنف.")}function V(s){const e=(globalThis.db.inventoryItems||[]).find(a=>a.id===s),t=[...document.querySelectorAll("[data-inventory-name]")].find(a=>a.dataset.inventoryName===s);if(!e||!t)return;const o=t.value.trim();if(!o){globalThis.toast("اسم الصنف لا يمكن أن يكون فارغاً.");return}if(globalThis.normalizedInventoryValue(o)===globalThis.normalizedInventoryValue(e.name))return;if(globalThis.db.inventoryItems.some(a=>a.id!==s&&globalThis.inventoryItemMatchesNameUnit(a,o,e.unit))){globalThis.toast("يوجد صنف آخر مسجل بهذا الاسم والوحدة.");return}Array.isArray(e.aliases)||(e.aliases=[]),e.aliases.some(a=>globalThis.normalizedInventoryValue(a.name)===globalThis.normalizedInventoryValue(e.name)&&globalThis.normalizedInventoryValue(a.unit)===globalThis.normalizedInventoryValue(e.unit))||e.aliases.push({name:e.name,unit:e.unit}),e.name=o,globalThis.persist(),globalThis.toast("تم تعديل اسم الصنف؛ وحُفظ الاسم السابق لربط أوامر الشراء القديمة.")}function H(){const s=globalThis.$("issueRequestRef"),e=s.value;s.innerHTML='<option value="">بدون مرجع</option>'+(globalThis.db.requests||[]).map(t=>`<option value="${globalThis.esc(t.rfq||t.id)}">${globalThis.esc(t.rfq||t.id)} · ${globalThis.esc(t.title||"")}</option>`).join(""),[...s.options].some(t=>t.value===e)&&(s.value=e)}function j(){const s=globalThis.$("issueRequestRef").value,e=(globalThis.db.requests||[]).find(t=>(t.rfq||t.id)===s);e&&(globalThis.$("issueDepartment").value=e.dept||"")}function z(s){const e=(globalThis.db.inventoryItems||[]).find(i=>i.id===s.querySelector(".inventory-issue-item").value),t=s.querySelector(".inventory-issue-stock"),o=s.querySelector(".inventory-issue-quantity");t.textContent=e?`${globalThis.fmt(e.stock)} ${e.unit}`:"—",o.max=e?Number(e.stock)||0:""}function U(){const s='<option value="">اختر الصنف</option>'+(globalThis.db.inventoryItems||[]).map(e=>`<option value="${globalThis.esc(e.id)}">${globalThis.esc(e.name)} · المتاح ${globalThis.fmt(e.stock)} ${globalThis.esc(e.unit)}</option>`).join("");document.querySelectorAll(".inventory-issue-item").forEach(e=>{const t=e.value;e.innerHTML=s,(globalThis.db.inventoryItems||[]).some(o=>o.id===t)&&(e.value=t),globalThis.updateInventoryIssueRow(e.closest("tr"))})}function Q(){const s=document.createElement("tr");s.className="inventory-issue-row",s.innerHTML=`
    <td><select class="inventory-issue-item" aria-label="اختر صنفاً"></select></td>
    <td class="inventory-issue-stock">—</td>
    <td><input class="inventory-issue-quantity" type="number" min="0" step="any" value="0" aria-label="كمية الصرف"></td>
    <td><button class="btn-red btn-sm" type="button" aria-label="حذف الصنف">×</button></td>
  `,s.querySelector(".inventory-issue-item").addEventListener("change",()=>globalThis.updateInventoryIssueRow(s)),s.querySelector("button").addEventListener("click",()=>{s.remove(),globalThis.$("inventoryIssueRows").children.length||globalThis.addInventoryIssueRow()}),globalThis.$("inventoryIssueRows").append(s),globalThis.refreshInventoryIssueItemOptions()}function Y(s){s.preventDefault();const e=globalThis.$("issueDepartment").value.trim(),t=globalThis.$("issueRecipient").value.trim(),o=globalThis.$("issueIssuer").value.trim();if(!e||!t||!o){globalThis.toast("أدخل القسم الطالب واسم المستلم واسم أمين المستودع.");return}const i=new Map;for(const g of globalThis.$("inventoryIssueRows").querySelectorAll("tr")){const b=g.querySelector(".inventory-issue-item").value,p=g.querySelector(".inventory-issue-quantity").value.trim(),l=p===""?0:Number(p);if(!Number.isFinite(l)||l<0){globalThis.toast("أدخل كميات صرف صحيحة وغير سالبة.");return}if(!(!b&&l===0)){if(!b||l<=0){globalThis.toast("اختر صنفاً وأدخل كمية صرف أكبر من صفر.");return}i.set(b,(i.get(b)||0)+l)}}if(!i.size){globalThis.toast("أضف صنفاً واحداً على الأقل إلى إذن التسليم.");return}const a=[];for(const[g,b]of i){const p=(globalThis.db.inventoryItems||[]).find(y=>y.id===g);if(!p){globalThis.toast("أحد الأصناف المختارة لم يعد موجوداً في المخزون.");return}const l=Number(p.stock)||0;if(b>l+1e-9){globalThis.toast(`الكمية المطلوبة لصرف ${p.name} تتجاوز الرصيد المتاح (${globalThis.fmt(l)} ${p.unit}).`);return}a.push({itemId:g,itemName:p.name,unit:p.unit,quantity:b})}Array.isArray(globalThis.db.inventoryIssues)||(globalThis.db.inventoryIssues=[]),Array.isArray(globalThis.db.inventoryMovements)||(globalThis.db.inventoryMovements=[]);const r=globalThis.getLocalDateStr(),n=`ISS-${r.slice(0,4)}-`,d="ISS"+Date.now()+Math.random().toString(36).slice(2,7),c=globalThis.nextDocNumber(n,globalThis.db.inventoryIssues.map(g=>g.voucherNo)),m=globalThis.$("issueRequestRef").value,u=(globalThis.db.requests||[]).find(g=>(g.rfq||g.id)===m),h=new Date().toISOString(),v={id:d,voucherNo:c,date:r,department:e,recipient:t,issuer:o,requestRef:m,requestTitle:u?.title||"",notes:globalThis.$("issueNotes").value.trim(),items:a};globalThis.db.inventoryIssues.unshift(v),a.forEach(g=>{const b=globalThis.db.inventoryItems.find(p=>p.id===g.itemId);b.stock=Math.max(0,(Number(b.stock)||0)-g.quantity),globalThis.db.inventoryMovements.push({id:"MOV"+Date.now()+Math.random().toString(36).slice(2,7),type:"issue",issueId:d,voucherNo:c,itemId:b.id,itemName:b.name,unit:b.unit,quantity:g.quantity,date:r,createdAt:h,department:e,recipient:t,reference:c})}),globalThis.$("deliveryVoucherForm").reset(),globalThis.$("inventoryIssueRows").innerHTML="",globalThis.addInventoryIssueRow(),globalThis.persist(),globalThis.toast(`تم إصدار إذن التسليم ${c} وخصم الكميات من المخزون.`)}async function K(s){const e=(globalThis.db.purchaseOrders||[]).find(h=>h.id===s);if(!e){globalThis.toast("أمر الشراء غير موجود.");return}const t=[...document.querySelectorAll("[data-receive-quantity]")].filter(h=>h.dataset.poId===String(s)),o=[];for(const h of t){const v=Number(h.dataset.lineIndex),g=h.value.trim()===""?0:Number(h.value),b=e.items?.[v];if(!Number.isFinite(g)||g<0){globalThis.toast("أدخل كميات استلام صحيحة وغير سالبة.");return}if(g===0)continue;if(!b||!String(b.desc||"").trim()||!String(b.unit||"").trim()){globalThis.toast("تعذر ربط أحد البنود بصنف مخزون؛ تحقق من الاسم والوحدة في أمر الشراء.");return}const p=Math.max(0,(Number(b.qty)||0)-globalThis.getReceivedQuantity(e,v));if(g>p+1e-9){globalThis.toast(`الكمية المدخلة تتجاوز المتبقي للبند: ${b.desc} (${globalThis.fmt(p)} ${b.unit||""}).`);return}o.push({lineIndex:v,line:b,quantity:g})}if(!o.length){globalThis.toast("أدخل كمية واحدة على الأقل لتسجيل الاستلام.");return}const a=[...document.querySelectorAll("[data-receipt-invoice]")].find(h=>h.dataset.poId===String(s))?.files?.[0];let r="";if(a){if(!a.type.startsWith("image/")){globalThis.toast("مرفق الفاتورة يجب أن يكون ملف صورة.");return}if(a.size>25*1024*1024){globalThis.toast("حجم صورة الفاتورة كبير جداً؛ اختر صورة أصغر من 25 MB.");return}try{r=await globalThis.compressImage(a,1800,.82)}catch(h){console.error("Invoice image processing failed:",h),globalThis.toast("تعذر تجهيز صورة الفاتورة؛ لم يتم تسجيل الاستلام.");return}}Array.isArray(globalThis.db.inventoryReceipts)||(globalThis.db.inventoryReceipts=[]);const n="REC"+Date.now()+Math.random().toString(36).slice(2,7),d=new Date().toISOString(),c=[];o.forEach(({lineIndex:h,line:v,quantity:g})=>{let b=globalThis.db.inventoryItems.find(p=>globalThis.inventoryItemMatchesNameUnit(p,v.desc,v.unit));b||(b={id:"INV"+Date.now()+Math.random().toString(36).slice(2,7),name:String(v.desc).trim(),unit:String(v.unit).trim(),aliases:[],stock:0,minStock:0,createdAt:d},globalThis.db.inventoryItems.push(b)),b.stock=(Number(b.stock)||0)+g,c.push({lineIndex:h,itemId:b.id,itemName:b.name,unit:b.unit,quantity:g}),globalThis.db.inventoryMovements.push({id:"MOV"+Date.now()+Math.random().toString(36).slice(2,7),receiptId:n,type:"receipt",itemId:b.id,itemName:b.name,unit:b.unit,quantity:g,date:globalThis.getLocalDateStr(),createdAt:d,poId:e.id,poNumber:e.poNumber,lineIndex:h,reference:e.poNumber})}),globalThis.db.inventoryReceipts.unshift({id:n,poId:e.id,poNumber:e.poNumber,supplier:e.supplier,date:globalThis.getLocalDateStr(),createdAt:d,invoiceImage:r,invoiceFileName:a?.name||"",items:c});const m=(e.items||[]).map((h,v)=>({line:h,lineIndex:v})).filter(h=>(Number(h.line.qty)||0)>0),u=m.length>0&&m.every(({line:h,lineIndex:v})=>globalThis.getReceivedQuantity(e,v)>=(Number(h.qty)||0)-1e-9);e.status=u?"مستلم بالكامل":"استلام جزئي",await globalThis.persist(),globalThis.toast(`تم تسجيل الاستلام لأمر الشراء ${e.poNumber}.`)}function W(s){return s==="opening"?"رصيد افتتاحي":s==="issue"?"صرف بإذن تسليم":s==="receipt"?"استلام مشتريات":"حركة أخرى"}function J(s){return s==="opening"?"pill-gray":s==="issue"?"pill-amber":"pill-green"}function G(){const s=globalThis.$("inventoryMovementItemFilter")?.value||"",e=globalThis.$("inventoryMovementFromDate")?.value||"",t=globalThis.$("inventoryMovementToDate")?.value||"",o=globalThis.$("inventoryMovementTypeFilter")?.value||"",i=globalThis.db.inventoryItems||[],a=i.find(l=>l.id===s)||null,r=!!(e&&t&&e>t),n=(globalThis.db.inventoryMovements||[]).map((l,y)=>{const T=i.find($=>$.id===l.itemId)||i.find($=>l.itemName&&globalThis.inventoryItemMatchesNameUnit($,l.itemName,l.unit)),q=T?.id||l.itemId||`legacy:${globalThis.normalizedInventoryValue(l.itemName)}|${globalThis.normalizedInventoryValue(l.unit)}`,I=String(l.date||l.createdAt||"").slice(0,10),N=Number(l.quantity),f=Number.isFinite(N)?Math.abs(N):0,S=l.type==="issue"?-f:l.type==="opening"||l.type==="receipt"?f:0;return{movement:l,index:y,date:I,sortKey:String(l.createdAt||I),itemId:q,itemName:l.itemName||T?.name||"—",unit:l.unit||T?.unit||"",quantity:f,delta:S}}).sort((l,y)=>l.sortKey.localeCompare(y.sortKey)||l.index-y.index),d=new Map,c=n.map(l=>{const y=(d.get(l.itemId)||0)+l.delta;return d.set(l.itemId,y),{...l,balanceAfter:y}}),m=l=>(!e||l.date&&l.date>=e)&&(!t||l.date&&l.date<=t),u=a&&!r?c.filter(l=>l.itemId===a.id&&m(l)):[],h=r?[]:c.filter(l=>(!s||l.itemId===s)&&m(l)&&(!o||l.movement.type===o)),v=a&&e&&!r?c.filter(l=>l.itemId===a.id&&l.date&&l.date<e).reduce((l,y)=>l+y.delta,0):null,g=a?t&&!r?c.filter(l=>l.itemId===a.id&&l.date&&l.date<=t).reduce((l,y)=>l+y.delta,0):Number(a.stock)||0:null,b=u.filter(l=>l.movement.type==="opening"||l.movement.type==="receipt").reduce((l,y)=>l+y.quantity,0),p=u.filter(l=>l.movement.type==="issue").reduce((l,y)=>l+y.quantity,0);return{items:a?[a]:i,selectedItem:a,fromDate:e,toDate:t,selectedType:o,invalidDateRange:r,rows:h,openingBalance:v,endingBalance:g,incoming:b,outgoing:p}}function X(s){return s.map(e=>{const t=e.movement,o=t.type==="opening"||t.type==="receipt"?globalThis.fmt(e.quantity):"—",i=t.type==="issue"?globalThis.fmt(e.quantity):"—",a=t.reference||t.voucherNo||t.poNumber||"—",r=[t.department,t.recipient].filter(Boolean).join(" · ")||"—";return`<tr>
      <td>${globalThis.esc(e.date||"—")}</td>
      <td><span class="pill ${globalThis.inventoryMovementTypeClass(t.type)}">${globalThis.inventoryMovementTypeLabel(t.type)}</span></td>
      <td>${globalThis.esc(e.itemName)}</td>
      <td>${globalThis.esc(e.unit||"—")}</td>
      <td>${o}</td>
      <td>${i}</td>
      <td>${globalThis.fmt(e.balanceAfter)} ${globalThis.esc(e.unit)}</td>
      <td>${globalThis.esc(a)}</td>
      <td>${globalThis.esc(r)}</td>
    </tr>`}).join("")||'<tr><td colspan="9"><div class="empty">لا توجد حركات مطابقة للتصفية.</div></td></tr>'}function Z(){const s=globalThis.$("inventoryMovementItemFilter");if(!s)return;const e=s.value;s.innerHTML='<option value="">كل الأصناف</option>'+(globalThis.db.inventoryItems||[]).map(o=>`<option value="${globalThis.esc(o.id)}">${globalThis.esc(o.name)} (${globalThis.esc(o.unit)})</option>`).join(""),s.value=e;const t=globalThis.getInventoryMovementReportData();if(globalThis.$("inventoryMovementReport").innerHTML=globalThis.inventoryMovementRowsHtml(t.rows),t.invalidDateRange){globalThis.$("inventoryMovementSummary").innerHTML='<div class="notice">تاريخ البداية يجب أن يسبق تاريخ النهاية أو يساويه.</div>';return}if(t.selectedItem){const o=globalThis.esc(t.selectedItem.unit||""),i=[["الرصيد الحالي",`${globalThis.fmt(Number(t.selectedItem.stock)||0)} ${o}`],["الوارد في الفترة",`${globalThis.fmt(t.incoming)} ${o}`],["الصادر في الفترة",`${globalThis.fmt(t.outgoing)} ${o}`],...t.openingBalance===null?[]:[["الرصيد قبل الفترة",`${globalThis.fmt(t.openingBalance)} ${o}`]],["الرصيد بنهاية الفترة",`${globalThis.fmt(t.endingBalance)} ${o}`],["الحركات المطابقة",String(t.rows.length)]];globalThis.$("inventoryMovementSummary").innerHTML=i.map(([a,r])=>`<div class="stat"><div class="label">${a}</div><strong>${r}</strong></div>`).join("")}else globalThis.$("inventoryMovementSummary").innerHTML=`
      <div class="stat"><div class="label">الحركات المطابقة</div><strong>${t.rows.length}</strong></div>
      <div class="stat"><div class="label">الأصناف في التقرير</div><strong>${t.items.length}</strong></div>
    `}function ee(){globalThis.$("inventoryMovementItemFilter").value="",globalThis.$("inventoryMovementFromDate").value="",globalThis.$("inventoryMovementToDate").value="",globalThis.$("inventoryMovementTypeFilter").value="",globalThis.renderInventoryMovementReport()}function te(){const s=globalThis.getInventoryMovementReportData();if(s.invalidDateRange){globalThis.toast("تحقق من ترتيب تاريخ البداية والنهاية قبل الطباعة.");return}const e=globalThis.db.settings||{},t=globalThis.safeImg(e.logo)?`<img class="imr-logo" src="${globalThis.esc(globalThis.safeImg(e.logo))}" alt="شعار">`:"",o=s.items.map(c=>`
    <tr>
      <td>${globalThis.esc(c.name)}</td><td>${globalThis.esc(c.unit)}</td><td>${globalThis.fmt(Number(c.stock)||0)}</td>
      <td>${Number(c.minStock)>0?globalThis.fmt(c.minStock):"غير محدد"}</td>
      <td>${globalThis.isInventoryLowStock(c)?"منخفض":"متوفر"}</td>
    </tr>
  `).join("")||'<tr><td colspan="5">لا توجد أصناف مسجلة.</td></tr>',i=[`الصنف: ${s.selectedItem?s.selectedItem.name:"كل الأصناف"}`,`الفترة: ${s.fromDate||"من البداية"} - ${s.toDate||"حتى الآن"}`,`نوع الحركة: ${s.selectedType?globalThis.inventoryMovementTypeLabel(s.selectedType):"كل الحركات"}`].map(esc).join(" · "),a=s.selectedItem?`
    <section class="imr-summary">
      <div><b>الرصيد الحالي</b>${globalThis.fmt(Number(s.selectedItem.stock)||0)} ${globalThis.esc(s.selectedItem.unit)}</div>
      <div><b>الوارد في الفترة</b>${globalThis.fmt(s.incoming)} ${globalThis.esc(s.selectedItem.unit)}</div>
      <div><b>الصادر في الفترة</b>${globalThis.fmt(s.outgoing)} ${globalThis.esc(s.selectedItem.unit)}</div>
      ${s.openingBalance===null?"":`<div><b>الرصيد قبل الفترة</b>${globalThis.fmt(s.openingBalance)} ${globalThis.esc(s.selectedItem.unit)}</div>`}
      <div><b>الرصيد بنهاية الفترة</b>${globalThis.fmt(s.endingBalance)} ${globalThis.esc(s.selectedItem.unit)}</div>
    </section>
  `:"";let r=document.getElementById("inventoryMovementPrintStage");r&&r.remove(),r=document.createElement("div"),r.id="inventoryMovementPrintStage",r.innerHTML=`
    <header class="imr-header">
      <div class="imr-brand">${t}<div><p class="imr-company">${globalThis.esc(e.companyName||"LABBY PROCUREMENT")}</p><div class="imr-meta">${globalThis.esc(e.companyWeb||"")}${e.companyContact?"<br>"+globalThis.esc(e.companyContact):""}</div></div></div>
      <div class="imr-title"><h1>تقرير حركة المخزون</h1><div class="imr-meta">${globalThis.esc(globalThis.getLocalDateStr())}</div></div>
    </header>
    <div class="imr-filters">${i}</div>
    ${a}
    <h2>الأرصدة الحالية</h2>
    <table><thead><tr><th>الصنف</th><th>الوحدة</th><th>الرصيد الحالي</th><th>حد التنبيه</th><th>الحالة</th></tr></thead><tbody>${o}</tbody></table>
    <h2>تفاصيل الحركات — الرصيد بعد كل حركة</h2>
    <table><thead><tr><th>التاريخ</th><th>نوع الحركة</th><th>الصنف</th><th>الوحدة</th><th>وارد</th><th>صادر</th><th>الرصيد</th><th>المرجع</th><th>القسم / المستلم</th></tr></thead><tbody>${globalThis.inventoryMovementRowsHtml(s.rows)}</tbody></table>
    <footer class="imr-footer"><span>${globalThis.esc(e.companyName||"LABBY PROCUREMENT")} · تقرير داخلي للمخزون</span><span>تاريخ الطباعة: ${globalThis.esc(globalThis.getLocalDateStr())}</span></footer>
  `,document.body.appendChild(r),document.body.classList.add("printing-inventory-report");const n=()=>{document.body.classList.remove("printing-inventory-report"),r?.parentNode&&r.remove(),window.removeEventListener("afterprint",n)};window.addEventListener("afterprint",n,{once:!0});const d=[...r.querySelectorAll("img")];Promise.all(d.map(c=>c.complete?Promise.resolve():new Promise(m=>{c.onload=m,c.onerror=m}))).then(()=>setTimeout(()=>window.print(),120))}function se(s){const e=globalThis.$("inventoryPanel-"+s);e&&(document.querySelectorAll("#page-inventory .inventory-panel").forEach(t=>t.classList.toggle("hidden",t!==e)),document.querySelectorAll("#page-inventory [data-inventory-panel]").forEach(t=>{const o=t.dataset.inventoryPanel===s;t.classList.toggle("active",o),t.setAttribute("aria-selected",String(o))}))}function ie(){if(!globalThis.$("inventoryList"))return;Array.isArray(globalThis.db.inventoryItems)||(globalThis.db.inventoryItems=[]),Array.isArray(globalThis.db.inventoryMovements)||(globalThis.db.inventoryMovements=[]),Array.isArray(globalThis.db.inventoryReceipts)||(globalThis.db.inventoryReceipts=[]),Array.isArray(globalThis.db.inventoryIssues)||(globalThis.db.inventoryIssues=[]);const s=globalThis.db.inventoryItems,e=s.filter(R),t=(globalThis.db.purchaseOrders||[]).filter(n=>(n.items||[]).some((d,c)=>(Number(d.qty)||0)-globalThis.getReceivedQuantity(n,c)>1e-9)),o=t.reduce((n,d)=>n+(d.items||[]).filter((c,m)=>(Number(c.qty)||0)-globalThis.getReceivedQuantity(d,m)>1e-9).length,0);globalThis.$("inventoryTotalItems").textContent=s.length,globalThis.$("inventoryLowItems").textContent=e.length,globalThis.$("inventoryPendingLines").textContent=o,globalThis.$("inventoryReceiptCount").textContent=globalThis.db.inventoryMovements.length,globalThis.$("inventoryReceivingTabCount").textContent=o,globalThis.$("navBadgeInventory").textContent=e.length,globalThis.renderInventoryRestockItems(e);const i=(globalThis.$("inventorySearch").value||"").trim().toLocaleLowerCase(),a=s.filter(n=>`${n.name} ${n.unit}`.toLocaleLowerCase().includes(i));globalThis.$("inventoryList").innerHTML=a.map(n=>{const d=Number(n.stock)||0,c=globalThis.isInventoryLowStock(n);return`<tr>
      <td><input data-inventory-name="${globalThis.esc(n.id)}" value="${globalThis.esc(n.name)}" aria-label="اسم الصنف"></td>
      <td>${globalThis.esc(n.unit)}</td>
      <td>${globalThis.fmt(d)}</td>
      <td>${Number(n.minStock)>0?globalThis.fmt(n.minStock):"غير محدد"}</td>
      <td><span class="pill ${c?"pill-red":"pill-green"}">${d<=0?"نفد":c?"منخفض":"متوفر"}</span></td>
      <td><div style="display:grid;gap:5px">
        <div style="display:flex;gap:5px;align-items:center"><input data-inventory-threshold="${globalThis.esc(n.id)}" type="number" min="0" step="any" value="${Number(n.minStock)||0}" aria-label="حد التنبيه للصنف ${globalThis.esc(n.name)}"><button class="btn-light btn-sm" type="button" data-save-threshold="${globalThis.esc(n.id)}">حفظ الحد</button></div>
        <button class="btn-outline btn-sm" type="button" data-save-name="${globalThis.esc(n.id)}">حفظ الاسم</button>
      </div></td>
    </tr>`}).join("")||'<tr><td colspan="6"><div class="empty">لا توجد أصناف مخزون مطابقة.</div></td></tr>',document.querySelectorAll("[data-save-threshold]").forEach(n=>{n.addEventListener("click",()=>globalThis.saveInventoryThreshold(n.dataset.saveThreshold))}),document.querySelectorAll("[data-save-name]").forEach(n=>{n.addEventListener("click",()=>globalThis.renameInventoryItem(n.dataset.saveName))}),globalThis.$("inventoryReceipts").innerHTML=t.map(n=>{const d=(n.items||[]).map((c,m)=>{const u=Number(c.qty)||0,h=globalThis.getReceivedQuantity(n,m),v=Math.max(0,u-h);return v<=1e-9?"":`<tr>
        <td>${globalThis.esc(c.desc||"—")}</td>
        <td>${globalThis.esc(c.unit||"—")}</td>
        <td>${globalThis.fmt(u)}</td>
        <td>${globalThis.fmt(h)}</td>
        <td><b>${globalThis.fmt(v)}</b></td>
        <td><input data-receive-quantity data-po-id="${globalThis.esc(n.id)}" data-line-index="${m}" type="number" min="0" max="${v}" step="any" value="0" aria-label="كمية الاستلام ${globalThis.esc(c.desc||"")}"></td>
      </tr>`}).join("");return`<div class="inventory-receipt-card">
      <div class="cardhead">
        <div><h3>${globalThis.esc(n.poNumber||"أمر شراء")} · ${globalThis.esc(n.supplier||"مورد غير محدد")}</h3><small>RFQ: ${globalThis.esc(n.rfq||"—")} · الحالة: ${globalThis.esc(n.status||"صادر ومعتمد")}</small></div>
        <button class="btn-green-solid btn-sm" type="button" data-receive-po="${globalThis.esc(n.id)}">تسجيل الاستلام</button>
      </div>
      <div class="tablewrap"><table>
        <thead><tr><th>الصنف</th><th>الوحدة</th><th>المطلوب</th><th>المستلم</th><th>المتبقي</th><th>استلام الآن</th></tr></thead>
        <tbody>${d}</tbody>
      </table></div>
      <label class="muted" style="display:flex;align-items:center;gap:8px;margin-top:12px">
        صورة فاتورة الاستلام (اختياري)
        <input data-receipt-invoice data-po-id="${globalThis.esc(n.id)}" type="file" accept="image/*">
      </label>
    </div>`}).join("")||'<div class="empty">لا توجد بنود متبقية للاستلام من أوامر الشراء.</div>',document.querySelectorAll("[data-receive-po]").forEach(n=>{n.addEventListener("click",()=>globalThis.receivePurchaseOrder(n.dataset.receivePo))}),globalThis.$("inventoryReceiptHistory").innerHTML=globalThis.db.inventoryReceipts.length?globalThis.db.inventoryReceipts.slice(0,30).map(n=>`
    <div class="item">
      <div>
        <strong>${globalThis.esc(n.poNumber||"استلام مشتريات")} · ${globalThis.esc(n.supplier||"")}</strong>
        <small>${globalThis.esc(n.date||"—")} · عدد البنود المستلمة: ${(n.items||[]).length}</small>
      </div>
      <div class="item-actions">
        ${n.invoiceImage?`<button class="btn-light btn-sm" type="button" data-show-invoice="${globalThis.esc(n.id)}">عرض الفاتورة</button>`:'<span class="muted">لا توجد فاتورة مرفقة</span>'}
      </div>
    </div>
  `).join(""):'<div class="empty">لا توجد عمليات استلام مسجلة بعد.</div>',document.querySelectorAll("[data-show-invoice]").forEach(n=>{n.addEventListener("click",()=>globalThis.showInventoryInvoice(n.dataset.showInvoice))}),globalThis.$("inventoryIssueList").innerHTML=globalThis.db.inventoryIssues.length?globalThis.db.inventoryIssues.slice(0,30).map(n=>`
    <div class="item">
      <div>
        <strong>${globalThis.esc(n.voucherNo)} · ${globalThis.esc(n.department)}</strong>
        <small>${globalThis.esc(n.date)} · المستلم: ${globalThis.esc(n.recipient)} · الأصناف: ${(n.items||[]).length}${n.requestRef?" · المرجع: "+globalThis.esc(n.requestRef):""}</small>
      </div>
      <div class="item-actions"><button class="btn-primary btn-sm" type="button" data-print-voucher="${globalThis.esc(n.id)}">طباعة / حفظ PDF</button></div>
    </div>
  `).join(""):'<div class="empty">لا توجد أذونات تسليم مسجلة بعد.</div>',document.querySelectorAll("[data-print-voucher]").forEach(n=>{n.addEventListener("click",()=>globalThis.printDeliveryVoucher(n.dataset.printVoucher))});const r=[...db.inventoryMovements].sort((n,d)=>String(d.createdAt||"").localeCompare(String(n.createdAt||""))).slice(0,30);globalThis.$("inventoryHistory").innerHTML=r.map(n=>{const d=n.type==="opening"?"رصيد افتتاحي":n.type==="issue"?"صرف بإذن تسليم":"استلام مشتريات",c=n.type==="opening"?"pill-gray":n.type==="issue"?"pill-amber":"pill-green";return`<tr>
      <td>${globalThis.esc(n.date||"—")}</td>
      <td><span class="pill ${c}">${d}</span></td>
      <td>${globalThis.esc(n.itemName||"—")}</td>
      <td>${globalThis.fmt(n.quantity)} ${globalThis.esc(n.unit||"")}</td>
      <td>${globalThis.esc(n.reference||n.voucherNo||n.poNumber||"—")}</td>
    </tr>`}).join("")||'<tr><td colspan="5"><div class="empty">لا توجد حركات مسجلة بعد.</div></td></tr>',globalThis.renderInventoryMovementReport(),globalThis.refreshInventoryIssueRequests(),globalThis.refreshInventoryIssueItemOptions()}function ne(s){const e=(globalThis.db.inventoryReceipts||[]).find(t=>t.id===s);if(!e?.invoiceImage){globalThis.toast("صورة الفاتورة غير متاحة.");return}globalThis.$("inventoryInvoiceTitle").textContent=`فاتورة ${e.poNumber||"الاستلام"}${e.invoiceFileName?" · "+e.invoiceFileName:""}`,globalThis.$("inventoryInvoiceImage").src=e.invoiceImage,globalThis.$("inventoryInvoiceModal").classList.remove("hidden")}function oe(){globalThis.$("inventoryInvoiceModal").classList.add("hidden"),globalThis.$("inventoryInvoiceImage").removeAttribute("src")}function le(s){const e=(globalThis.db.inventoryIssues||[]).find(c=>c.id===s);if(!e){globalThis.toast("إذن التسليم غير موجود.");return}const t=globalThis.db.settings||{},o=globalThis.safeImg(t.logo)?`<img class="dv-logo" src="${globalThis.esc(globalThis.safeImg(t.logo))}" alt="شعار">`:"",i=(e.items||[]).map((c,m)=>`
    <tr><td>${m+1}</td><td style="text-align:right">${globalThis.esc(c.itemName)}</td><td>${globalThis.esc(c.unit)}</td><td>${globalThis.fmt(c.quantity)}</td></tr>
  `).join(""),a=(c,m)=>`<div class="dv-field"><b>${c}</b>${globalThis.esc(m||"—")}</div>`;let r=document.getElementById("deliveryVoucherPrintStage");r&&r.remove(),r=document.createElement("div"),r.id="deliveryVoucherPrintStage",r.innerHTML=`
    <header class="dv-header">
      <div class="dv-brand">${o}<div><p class="dv-company">${globalThis.esc(t.companyName||"LABBY PROCUREMENT")}</p><div class="dv-company-meta">${globalThis.esc(t.companyWeb||"")}${t.companyContact?"<br>"+globalThis.esc(t.companyContact):""}</div></div></div>
      <div class="dv-title"><small>WAREHOUSE DELIVERY VOUCHER / إذن تسليم</small><h1>${globalThis.esc(e.voucherNo)}</h1></div>
    </header>
    <section class="dv-meta">
      ${a("تاريخ الإذن",e.date)}
      ${a("القسم الطالب",e.department)}
      ${a("مرجع الطلب",e.requestRef)}
      ${a("اسم المستلم",e.recipient)}
      ${a("أمين المستودع / المسلم",e.issuer)}
      ${a("عنوان الطلب",e.requestTitle)}
    </section>
    <table>
      <thead><tr><th style="width:12mm">م</th><th>الصنف المسلم</th><th style="width:28mm">الوحدة</th><th style="width:35mm">الكمية</th></tr></thead>
      <tbody>${i}</tbody>
    </table>
    <div class="dv-notes"><b>ملاحظات:</b><br>${globalThis.esc(e.notes||"—")}</div>
    <section class="dv-signatures">
      <div class="dv-sign">أمين المستودع / المسلم<br><b>${globalThis.esc(e.issuer)}</b><br>التوقيع: __________________</div>
      <div class="dv-sign">المستلم<br><b>${globalThis.esc(e.recipient)}</b><br>التوقيع: __________________</div>
      <div class="dv-sign">مسؤول القسم / الاعتماد<br><b>${globalThis.esc(e.department)}</b><br>التوقيع والختم: ____________</div>
    </section>
    <footer class="dv-footer"><span>${globalThis.esc(t.companyName||"LABBY PROCUREMENT")} · إذن تسليم مواد</span><span>${globalThis.esc(e.voucherNo)} · ${globalThis.esc(e.date)}</span></footer>
  `,document.body.appendChild(r),document.body.classList.add("printing-delivery");const n=()=>{document.body.classList.remove("printing-delivery"),r?.parentNode&&r.remove(),window.removeEventListener("afterprint",n)};window.addEventListener("afterprint",n,{once:!0});const d=[...r.querySelectorAll("img")];Promise.all(d.map(c=>c.complete?Promise.resolve():new Promise(m=>{c.onload=m,c.onerror=m}))).then(()=>setTimeout(()=>window.print(),120))}function ae(s){const e=(globalThis.db.purchaseOrders||[]).find(u=>u.id===s);if(!e){globalThis.toast("أمر الشراء غير موجود");return}const t=globalThis.db.settings||{},o=u=>`${globalThis.fmt(u)} ${globalThis.esc(globalThis.currencyLabel(e.currency))}`,i=(u,h)=>`<div class="po-field"><b>${u}</b><span>${globalThis.esc(h||"—")}</span></div>`,a=(e.items||[]).map((u,h)=>`
    <tr>
      <td class="po-imgcell">${globalThis.safeImg(u.image)?`<img class="po-product-img" src="${globalThis.esc(globalThis.safeImg(u.image))}" alt="صورة ${h+1}">`:'<div class="po-noimg">لا توجد صورة</div>'}</td>
      <td class="po-desc">${globalThis.esc(u.desc||"—")}</td>
      <td>${globalThis.fmt(u.qty)}</td>
      <td>${globalThis.esc(u.unit||"—")}</td>
      <td>${o(u.price)}</td>
      <td><b>${o((+u.qty||0)*(+u.price||0))}</b></td>
    </tr>
  `).join(""),r=e.totals||globalThis.totals(e.items||[],e.discount,e.tax),n=globalThis.safeImg(t.logo)?`<img class="po-logo" src="${globalThis.esc(globalThis.safeImg(t.logo))}" alt="شعار">`:"";let d=document.getElementById("poPrintStage");d&&d.remove(),d=document.createElement("div"),d.id="poPrintStage",d.innerHTML=`
    <header class="po-header">
      <div class="po-brand">
        ${n}
        <div>
          <p class="po-company">${globalThis.esc(t.companyName||"LABBY PROCUREMENT")}</p>
          <div class="po-company-meta">${globalThis.esc(t.companyWeb||"")}${t.companyContact?"<br>"+globalThis.esc(t.companyContact):""}</div>
        </div>
      </div>
      <div class="po-title">
        <small>PURCHASE ORDER / أمر شراء رسمي</small>
        <h1>${globalThis.esc(e.poNumber)}</h1>
      </div>
    </header>

    <section class="po-meta">
      <div class="po-panel">
        <h2>بيانات أمر الشراء</h2>
        <div class="po-fields">
          ${i("رقم أمر الشراء PO",e.poNumber)}
          ${i("تاريخ الإصدار",e.date)}
          ${i("مرجع RFQ",e.rfq)}
          ${i("رقم عرض السعر المعتمد",e.quoteNo)}
          ${i("العملة",globalThis.currencyLabel(e.currency))}
          ${i("مدة التوريد",e.delivery)}
        </div>
      </div>
      <div class="po-panel">
        <h2>بيانات المورد المعتمد</h2>
        <div class="po-fields">
          ${i("اسم المورد",e.supplier)}
          ${i("الشخص المسؤول",e.contact)}
          ${i("الهاتف",e.phone)}
          ${i("البريد / الموقع",e.email)}
          ${i("شروط الدفع",e.payment)}
          ${i("بلد المنشأ",e.origin)}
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
      <tbody>${a}</tbody>
    </table>

    <section class="po-bottom">
      <div class="po-notes">
        <h3>شروط التوريد وملاحظات أمر الشراء</h3>
        <p>${globalThis.esc(e.notes||"يلتزم المورد بتوريد الأصناف حسب المواصفات والكميات المعتمدة وتسليمها وفق شروط الدفع والتوريد المحددة.")}</p>
      </div>
      <div class="po-totals">
        <div class="po-totalrow"><span>المجموع الفرعي</span><b>${o(r.sub)}</b></div>
        <div class="po-totalrow"><span>الخصم</span><b>${o(r.disc)}</b></div>
        <div class="po-totalrow"><span>الضريبة (${globalThis.fmt(e.tax)}%)</span><b>${o(r.taxv)}</b></div>
        <div class="po-totalrow po-grand"><span>الإجمالي النهائي لأمر الشراء</span><b>${o(r.total)}</b></div>
      </div>
    </section>

    <section class="po-approvals">
      <div class="po-sign"><b>إعداد مسؤول المشتريات</b><span>الاسم والتوقيع</span></div>
      <div class="po-sign"><b>مراجعة الإدارة المالية</b><span>الاسم والتوقيع</span></div>
      <div class="po-sign"><b>اعتماد المدير العام / الختم</b><span>التوقيع والختم الرسمي</span></div>
    </section>

    <footer class="po-footer">
      <span>${globalThis.esc(t.companyName||"LABBY PROCUREMENT")} · Official Purchase Order</span>
      <span>رقم الأمر: ${globalThis.esc(e.poNumber)} · مرجع RFQ: ${globalThis.esc(e.rfq||"—")}</span>
    </footer>
  `,document.body.appendChild(d),document.body.classList.add("printing-po");const c=()=>{document.body.classList.remove("printing-po"),d&&d.parentNode&&d.remove(),window.removeEventListener("afterprint",c)};window.addEventListener("afterprint",c);const m=[...d.querySelectorAll("img")];Promise.all(m.map(u=>u.complete?Promise.resolve():new Promise(h=>{u.onload=h,u.onerror=h}))).then(()=>setTimeout(()=>window.print(),120))}export{Q as addInventoryIssueRow,B as addInventoryItem,oe as closeInventoryInvoice,Y as createDeliveryVoucher,C as createInventoryRestockRequest,w as deletePurchaseOrder,G as getInventoryMovementReportData,P as getInventoryRestockBlocker,E as getMatchingInventoryRequest,D as getPendingInventoryPurchaseOrder,O as getReceivedQuantity,A as inventoryItemMatchesNameUnit,X as inventoryMovementRowsHtml,J as inventoryMovementTypeClass,W as inventoryMovementTypeLabel,R as isInventoryLowStock,M as issuePurchaseOrderFromQuote,k as normalizedInventoryValue,le as printDeliveryVoucher,te as printInventoryMovementReport,ae as printPurchaseOrder,K as receivePurchaseOrder,U as refreshInventoryIssueItemOptions,H as refreshInventoryIssueRequests,V as renameInventoryItem,ie as renderInventory,Z as renderInventoryMovementReport,x as renderInventoryRestockItems,L as renderPurchaseOrders,ee as resetInventoryMovementFilters,F as saveInventoryThreshold,j as selectInventoryIssueRequest,se as setInventoryPanel,ne as showInventoryInvoice,z as updateInventoryIssueRow,_ as updateInventoryRestockCreateButton};
