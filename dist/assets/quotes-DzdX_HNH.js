function b(){const e=globalThis.$("qReqSelect");if(!e)return;const l=e.value;e.innerHTML='<option value="">-- إدخال مرجع RFQ يدوياً --</option>'+globalThis.db.requests.map(t=>`<option value="${globalThis.esc(t.id)}">${globalThis.esc(t.rfq)} - ${globalThis.esc(t.title)}</option>`).join(""),e.value=l}function g(){const e=globalThis.db.requests.find(l=>l.id===globalThis.$("qReqSelect").value);e&&(globalThis.$("qRfq").value=e.rfq,e.items&&e.items.length&&(globalThis.$("qItems").innerHTML="",e.items.forEach(l=>globalThis.addQuoteRow({desc:l.desc,qty:l.qty,unit:l.unit,price:0}))),globalThis.toast(`تم ربط طلب الشراء ${e.rfq} وتعبئة بنوده`))}function d(e={}){const l=document.createElement("tr");l.innerHTML=`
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
  `,l.querySelector(".desc").value=e.desc||"",l.querySelector(".qty").value=e.qty??1,l.querySelector(".unit").value=e.unit||"قطعة",l.querySelector(".price").value=e.price??0;const t=l.querySelector(".productPreview");globalThis.safeImg(e.image)&&(t.src=globalThis.safeImg(e.image),t.style.display="block"),l.querySelector(".productImage").addEventListener("change",async o=>{const n=o.target.files[0];if(n){if(!n.type.startsWith("image/")){globalThis.toast("يرجى اختيار ملف صورة صالح"),o.target.value="";return}try{const i=await globalThis.compressImage(n,360,.75);t.src=i,t.style.display="block",globalThis.calcQuote()}catch{globalThis.toast("تعذر معالجة الصورة")}}});const s=globalThis.debounce(globalThis.calcQuote,120);l.querySelectorAll("input:not([type=file])").forEach(o=>o.addEventListener("input",s)),l.querySelector("button").addEventListener("click",()=>{l.remove(),globalThis.calcQuote()}),globalThis.$("qItems").append(l),globalThis.calcQuote()}function h(){return[...globalThis.$("qItems").querySelectorAll("tr")].map(e=>({desc:e.querySelector(".desc").value,qty:+e.querySelector(".qty").value||0,unit:e.querySelector(".unit").value,price:+e.querySelector(".price").value||0,image:e.querySelector(".productPreview").style.display!=="none"&&e.querySelector(".productPreview").src||""}))}function p(e,l,t){const s=globalThis.r2((e||[]).reduce((i,r)=>i+globalThis.r2((+r.qty||0)*(+r.price||0)),0)),o=Math.min(globalThis.r2(Math.max(0,+l||0)),s),n=globalThis.r2((s-o)*Math.max(0,+t||0)/100);return{sub:s,disc:o,taxv:n,total:globalThis.r2(s-o+n)}}function T(){const e=globalThis.getItems(),l=globalThis.totals(e,+globalThis.$("qDiscount").value,+globalThis.$("qTax").value),t=globalThis.currency(globalThis.$("qCurrency").value);return globalThis.$("qItems").querySelectorAll("tr").forEach((s,o)=>{s.querySelector(".lineTotal").textContent=globalThis.fmt(globalThis.r2(e[o].qty*e[o].price))+" "+globalThis.currencyLabel(t)}),globalThis.$("qSub").textContent=globalThis.fmt(l.sub)+" "+globalThis.currencyLabel(t),globalThis.$("qDiscVal").textContent=globalThis.fmt(l.disc)+" "+globalThis.currencyLabel(t),globalThis.$("qTaxVal").textContent=globalThis.fmt(l.taxv)+" "+globalThis.currencyLabel(t),globalThis.$("qGrand").textContent=globalThis.fmt(l.total)+" "+globalThis.currencyLabel(t),l}function q(e=!1){const l=globalThis.getItems(),t=globalThis.totals(l,+globalThis.$("qDiscount").value,+globalThis.$("qTax").value),s=!e&&globalThis.editingQuote?globalThis.db.quotes.find(r=>r.id===globalThis.editingQuote):null;let o=globalThis.$("qNo").value.trim();const n=globalThis.editingQuote?globalThis.db.quotes.find(r=>r.id===globalThis.editingQuote):null;e&&n&&o===n.no&&(o=globalThis.nextCopyQuoteNo(o),globalThis.$("qNo").value=o);const i={id:!e&&globalThis.editingQuote?globalThis.editingQuote:globalThis.uid("Q"),rfq:globalThis.$("qRfq").value.trim(),no:o,date:globalThis.$("qDate").value,supplierId:globalThis.$("qSupplier").value,supplier:globalThis.$("qSupplierName").value.trim(),contact:globalThis.$("qContact").value,phone:globalThis.$("qPhone").value,email:globalThis.$("qEmail").value,currency:globalThis.$("qCurrency").value,validity:globalThis.$("qValidity").value,delivery:globalThis.$("qDelivery").value,payment:globalThis.$("qPayment").value,items:l,discount:+globalThis.$("qDiscount").value||0,tax:+globalThis.$("qTax").value||0,origin:globalThis.$("qOrigin").value,notes:globalThis.$("qNotes").value,totals:t,awarded:s?!!s.awarded:!1,updated:new Date().toISOString()};return s?.fxSnapshot&&(i.fxSnapshot=s.fxSnapshot),i}function m(){globalThis.editingQuote?(globalThis.$("quoteModeBadge").textContent="وضع التعديل: عرض محفوظ",globalThis.$("quoteModeBadge").className="pill pill-amber",globalThis.$("btnUpdateQuote").textContent="تحديث العرض الحالي",globalThis.$("btnSaveAsNewQuote").classList.remove("hidden")):(globalThis.$("quoteModeBadge").textContent="وضع الإدخال: عرض جديد",globalThis.$("quoteModeBadge").className="pill",globalThis.$("btnUpdateQuote").textContent="حفظ العرض في الأرشيف",globalThis.$("btnSaveAsNewQuote").classList.add("hidden"))}function v(e=!1){const l=globalThis.quoteData(e);if(!l.rfq||!l.no||!l.supplier){globalThis.toast("أدخل مرجع الطلب ورقم العرض واسم المورد");return}if(!l.items.length||l.items.some(a=>!String(a.desc||"").trim())){globalThis.toast("أضف بنداً واحداً على الأقل، وتأكد من وصف جميع البنود");return}if(l.items.find(a=>!Number.isFinite(Number(a.qty))||Number(a.qty)<=0||!Number.isFinite(Number(a.price))||Number(a.price)<0||!String(a.unit||"").trim())){globalThis.toast("تحقق من الكمية والسعر والوحدة في جميع البنود؛ الكمية يجب أن تكون أكبر من صفر");return}const s=Number(globalThis.$("qDiscount").value),o=Number(globalThis.$("qTax").value);if(!Number.isFinite(s)||s<0||!Number.isFinite(o)||o<0){globalThis.toast("أدخل خصماً وضريبة صحيحين وغير سالبين");return}if((+globalThis.$("qDiscount").value||0)>l.totals.sub+1e-9){globalThis.toast("قيمة الخصم أكبر من المجموع الفرعي للبنود");return}const n=a=>String(a||"").trim().toLowerCase();if(globalThis.db.quotes.find(a=>a.id!==l.id&&a.no===l.no&&n(a.supplier)===n(l.supplier))){globalThis.toast(`رقم العرض ${l.no} مسجل مسبقاً لهذا المورد`);return}const r=globalThis.db.requests.find(a=>a.rfq===l.rfq);r&&r.status==="مفتوح"&&(r.status="قيد التسعير");const u=globalThis.db.quotes.findIndex(a=>a.id===l.id);u>=0?(globalThis.db.quotes[u]=l,globalThis.toast("تم تحديث بيانات العرض في الأرشيف")):(globalThis.db.quotes.unshift(l),globalThis.toast(e?"تم حفظ نسخة جديدة برقم: "+l.no:"تم حفظ العرض في الأرشيف")),globalThis.editingQuote=l.id,globalThis.updateQuoteEditorUI(),globalThis.persist()}function $(e=!1){!e&&!confirm("تفريغ النموذج لبدء عرض سعر جديد؟")||(globalThis.editingQuote=null,globalThis.updateQuoteEditorUI(),globalThis.$("qReqSelect").value="",["qRfq","qSupplierName","qContact","qPhone","qEmail","qValidity","qDelivery","qPayment","qOrigin","qNotes"].forEach(l=>globalThis.$(l).value=""),globalThis.$("qSupplier").value="",globalThis.$("qNo").value=globalThis.nextQuoteNo(),globalThis.$("qDate").value=globalThis.getLocalDateStr(),globalThis.$("qCurrency").value="USD",globalThis.$("qDiscount").value=0,globalThis.$("qTax").value=0,globalThis.$("qItems").innerHTML="",globalThis.addQuoteRow())}function y(e){const l=globalThis.db.quotes.find(t=>t.id===e);l&&(globalThis.go("quote"),globalThis.editingQuote=l.id,globalThis.updateQuoteEditorUI(),globalThis.$("qRfq").value=l.rfq,globalThis.$("qNo").value=l.no,globalThis.$("qDate").value=l.date||"",globalThis.$("qSupplier").value=l.supplierId||"",["SupplierName:supplier","Contact:contact","Phone:phone","Email:email","Validity:validity","Delivery:delivery","Payment:payment","Origin:origin","Notes:notes"].forEach(t=>{const[s,o]=t.split(":");globalThis.$("q"+s).value=l[o]||""}),globalThis.$("qCurrency").value=l.currency||"USD",globalThis.$("qDiscount").value=l.discount||0,globalThis.$("qTax").value=l.tax||0,globalThis.$("qItems").innerHTML="",(l.items||[]).forEach(d),globalThis.calcQuote())}function f(){const e=globalThis.quoteData(!1);if(!e.supplier||!e.no){globalThis.toast("أدخل بيانات المورد ورقم العرض أولاً");return}if(!e.items.length||e.items.some(a=>!String(a.desc||"").trim())){globalThis.toast("أضف بنداً واحداً على الأقل، وتأكد من وصف جميع البنود");return}const l=a=>globalThis.fmt(a)+" "+globalThis.esc(globalThis.currencyLabel(e.currency)),t=(a,c)=>`<div class="qp-field"><b>${a}</b><span>${globalThis.esc(c||"—")}</span></div>`,s=globalThis.db.settings||{},o=e.items.map((a,c)=>`
    <tr>
      <td class="qp-imgcell">${globalThis.safeImg(a.image)?`<img class="qp-product-img" src="${globalThis.esc(globalThis.safeImg(a.image))}" alt="صورة ${c+1}">`:'<div class="qp-noimg">لا توجد صورة</div>'}</td>
      <td class="qp-desc">${globalThis.esc(a.desc||"—")}</td>
      <td>${globalThis.fmt(a.qty)}</td>
      <td>${globalThis.esc(a.unit||"—")}</td>
      <td>${l(a.price)}</td>
      <td><b>${l(globalThis.r2(a.qty*a.price))}</b></td>
    </tr>
  `).join(""),n=globalThis.safeImg(s.logo)?`<img class="qp-logo" src="${globalThis.esc(globalThis.safeImg(s.logo))}" alt="شعار">`:"";let i=document.getElementById("quotePrintStage");i&&i.remove(),i=document.createElement("div"),i.id="quotePrintStage",i.innerHTML=`
    <header class="qp-header">
      <div class="qp-brand">
        ${n}
        <div>
          <p class="qp-company">${globalThis.esc(s.companyName||"LABBY")}</p>
          <div class="qp-company-meta">${globalThis.esc(s.companyWeb||"")}${s.companyContact?"<br>"+globalThis.esc(s.companyContact):""}</div>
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
          ${t("مرجع RFQ",e.rfq)}
          ${t("رقم عرض المورد",e.no)}
          ${t("تاريخ العرض",e.date)}
          ${t("العملة",globalThis.currencyLabel(e.currency))}
          ${t("صلاحية العرض",e.validity)}
          ${t("مدة التوريد",e.delivery)}
        </div>
      </div>
      <div class="qp-panel">
        <h2>بيانات المورد</h2>
        <div class="qp-fields">
          ${t("اسم المورد",e.supplier)}
          ${t("الشخص المسؤول",e.contact)}
          ${t("الهاتف",e.phone)}
          ${t("البريد الإلكتروني",e.email)}
          ${t("شروط الدفع",e.payment)}
          ${t("بلد المنشأ",e.origin)}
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
      <tbody>${o}</tbody>
    </table>
    <section class="qp-bottom">
      <div class="qp-notes">
        <h3>ملاحظات وشروط إضافية</h3>
        <p>${globalThis.esc(e.notes||"لا توجد ملاحظات إضافية")}</p>
      </div>
      <div class="qp-totals">
        <div class="qp-totalrow"><span>المجموع الفرعي</span><b>${l(e.totals.sub)}</b></div>
        <div class="qp-totalrow"><span>الخصم</span><b>${l(e.totals.disc)}</b></div>
        <div class="qp-totalrow"><span>الضريبة (${globalThis.fmt(e.tax)}%)</span><b>${l(e.totals.taxv)}</b></div>
        <div class="qp-totalrow qp-grand"><span>الإجمالي النهائي</span><b>${l(e.totals.total)}</b></div>
      </div>
    </section>
    <section class="qp-approvals">
      <div class="qp-sign"><b>إعداد مسؤول المشتريات</b><span>الاسم والتوقيع</span></div>
      <div class="qp-sign"><b>مراجعة الإدارة</b><span>الاسم والتوقيع</span></div>
      <div class="qp-sign"><b>اعتماد / ختم الشركة</b><span>التوقيع والختم</span></div>
    </section>
    <footer class="qp-footer">
      <span>${globalThis.esc(s.companyName||"LABBY")} · Procurement Management</span>
      <span>مرجع الطلب: ${globalThis.esc(e.rfq)} · رقم العرض: ${globalThis.esc(e.no)}</span>
    </footer>
  `,document.body.appendChild(i),document.body.classList.add("printing");const r=()=>{document.body.classList.remove("printing"),i&&i.parentNode&&i.remove(),window.removeEventListener("afterprint",r)};window.addEventListener("afterprint",r);const u=[...i.querySelectorAll("img")];Promise.all(u.map(a=>a.complete?Promise.resolve():new Promise(c=>{a.onload=c,a.onerror=c}))).then(()=>setTimeout(()=>window.print(),120))}export{d as addQuoteRow,T as calcQuote,h as getItems,y as loadQuote,f as printQuote,q as quoteData,b as requestSelectFill,$ as resetQuote,v as saveQuote,g as selectRequestForQuote,p as totals,m as updateQuoteEditorUI};
