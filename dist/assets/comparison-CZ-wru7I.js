function F(){const o=globalThis.$("compareRFQ"),e=o.value,l=[...new Set(globalThis.db.quotes.map(a=>a.rfq).filter(Boolean))];o.innerHTML='<option value="">اختر مرجعاً</option>'+l.map(a=>`<option value="${globalThis.esc(a)}">${globalThis.esc(a)}</option>`).join(""),l.includes(e)?o.value=e:l.length&&!e&&(o.value=l[0])}function M(){const o=globalThis.$("compareRFQ").value,e=globalThis.$("compareQuoteSelector");if(!o){globalThis.selectedCompareQuoteIds=[],e.innerHTML='<span class="muted">اختر مرجع طلب الشراء أولاً لعرض عروض الموردين المرتبطة به...</span>',globalThis.renderCompare();return}const l=globalThis.db.quotes.filter(a=>a.rfq===o);globalThis.selectedCompareQuoteIds=l.slice(0,5).map(a=>a.id),e.innerHTML=l.map(a=>{const i=globalThis.selectedCompareQuoteIds.includes(a.id);return`
      <label class="quote-chip ${i?"checked":""}">
        <input type="checkbox" value="${globalThis.esc(a.id)}" ${i?"checked":""} onchange="globalThis.toggleCompareQuote(${globalThis.jsArg(a.id)}, this)">
        <span>${globalThis.esc(a.supplier)} (${globalThis.esc(a.no)}) - ${globalThis.fmt(a.totals?.total)} ${globalThis.esc(globalThis.currencyLabel(a.currency))}</span>
      </label>
    `}).join(""),globalThis.renderCompare()}function j(o,e){if(e.checked){if(globalThis.selectedCompareQuoteIds.length>=5){e.checked=!1,globalThis.toast("الحد الأقصى للمقارنة هو 5 عروض موردين");return}globalThis.selectedCompareQuoteIds.includes(o)||globalThis.selectedCompareQuoteIds.push(o)}else globalThis.selectedCompareQuoteIds=globalThis.selectedCompareQuoteIds.filter(l=>l!==o);e.closest(".quote-chip").classList.toggle("checked",e.checked),globalThis.renderCompare()}function A(){const o=globalThis.$("compareRFQ").value,e=globalThis.$("compareOutput"),l=globalThis.db.quotes.filter(s=>s.rfq===o&&globalThis.selectedCompareQuoteIds.includes(s.id)),a=globalThis.getFxConfig(),i=a.base||"USD";if(!o||!l.length){globalThis.renderFxCalculator([]),e.innerHTML='<div class="empty">اختر مرجع طلب شراء وحدد عرضاً واحداً على الأقل (حتى 5 عروض) لعرض المقارنة.</div>';return}const n=[...new Set(l.map(s=>globalThis.currency(s.currency)))],$=n.length===1;globalThis.renderFxCalculator(n);const c=(s,g)=>`${globalThis.fmt(s)} ${globalThis.esc(globalThis.currencyLabel(g))}`,r=globalThis.db.settings||{},p=s=>s.totals?.total??globalThis.totals(s.items||[],s.discount,s.tax).total,b=s=>globalThis.convertCurrency(p(s),s.currency,i),d=l.map(b),m=l.length>1?Math.min(...d):d[0],f=l.length>1?Math.max(...d):d[0],y=Math.max(0,f-m),C=l.map((s,g)=>{const h=(s.items||[]).filter(t=>t.desc||t.qty||t.price),Q=p(s),u=b(s),T=l.length>1&&Math.abs(u-m)<1e-4,L=globalThis.currency(s.currency)!==i,I=h.map(t=>{const v=globalThis.r2((+t.qty||0)*(+t.price||0)),x=globalThis.convertCurrency(v,s.currency,i);return`
      <article class="cmp-product">
        <div class="cmp-product-image">
          ${globalThis.safeImg(t.image)?`<img src="${globalThis.esc(globalThis.safeImg(t.image))}" alt="صورة ${globalThis.esc(t.desc||"المنتج")}">`:'<div class="cmp-no-image">لا توجد صورة</div>'}
        </div>
        <div>
          <div class="cmp-product-title">${globalThis.esc(t.desc||"بند دون وصف")}</div>
          <div class="cmp-product-meta">
            <span>الكمية: <b>${globalThis.fmt(t.qty)}</b></span>
            <span>الوحدة: <b>${globalThis.esc(t.unit||"—")}</b></span>
          </div>
          <div class="cmp-product-prices">
            <span>سعر الوحدة: <b>${c(t.price,s.currency)}</b></span>
            <strong>الإجمالي: ${c(v,s.currency)}</strong>
            ${L?`<span style="color:var(--blue)">الموحّد (${globalThis.esc(globalThis.currencyLabel(i))}): <b>${c(x,i)}</b></span>`:""}
          </div>
        </div>
      </article>
    `}).join("");return`
      <section class="cmp-supplier ${T?"is-lowest":""} ${s.awarded?"is-awarded":""}">
        <header class="cmp-supplier-head">
          <div class="cmp-rank">
            <span>العرض #${g+1}</span>
            ${s.awarded?'<span class="pill pill-green">🏆 فائز ومعتمد</span>':T?'<span class="pill pill-green">أقل سعر موحّد</span>':""}
          </div>
          <div class="cmp-supplier-name">${globalThis.esc(s.supplier||"مورد غير محدد")}</div>
          <div class="cmp-quote-meta">رقم العرض: ${globalThis.esc(s.no||"—")} · ${globalThis.esc(s.date||"—")}</div>
          <div class="cmp-grand">
            <small>الإجمالي النهائي (العملة الأصلية)</small>
            <strong>${c(Q,s.currency)}</strong>
            <div style="font-size:10.5px;color:var(--navy2);margin-top:2px">المعادل الموحّد: <b>${c(u,i)}</b></div>
          </div>
        </header>

        <div class="cmp-section">
          <h3>تفاصيل البنود (${h.length})</h3>
          ${I||'<div class="cmp-empty">لا توجد بنود مسجلة</div>'}
        </div>

        <div class="cmp-section">
          <h3>الشروط التجارية والتوريد</h3>
          <div class="cmp-terms">
            <div><small>مدة التوريد</small><b>${globalThis.esc(s.delivery||"غير محددة")}</b></div>
            <div><small>شروط الدفع</small><b>${globalThis.esc(s.payment||"غير محددة")}</b></div>
            <div><small>صلاحية العرض</small><b>${globalThis.esc(s.validity||"غير محددة")}</b></div>
            <div><small>بلد المنشأ</small><b>${globalThis.esc(s.origin||"غير محدد")}</b></div>
            <div><small>الخصم</small><b>${c(s.discount||0,s.currency)}</b></div>
            <div><small>الضريبة</small><b>${globalThis.fmt(s.tax||0)}%</b></div>
          </div>
          ${s.notes?`<div class="cmp-notes"><small>ملاحظات المورد</small><p>${globalThis.esc(s.notes)}</p></div>`:""}
        </div>

        <footer class="cmp-card-footer">
          <span>المجموع قبل الخصم: ${c(s.totals?.sub??0,s.currency)}</span>
          <button class="${s.awarded?"btn-green-solid":"btn-primary"} btn-sm no-print" style="width:100%;margin-top:4px" data-action="award-quote" data-id="${globalThis.jsArg(s.id)}">
            ${s.awarded?"✓ إلغاء اعتماد هذا العرض":"🏆 ترسية واعتماد هذا العرض"}
          </button>
          <button class="btn-navy btn-sm no-print" style="width:100%" data-action="issue-po-quote" data-id="${globalThis.jsArg(s.id)}">
            🧾 إصدار أمر شراء رسمي (PO)
          </button>
        </footer>
      </section>
    `}).join(""),w=`
    <div class="cmp-print-head">
      ${globalThis.safeImg(r.logo)?`<img src="${globalThis.esc(globalThis.safeImg(r.logo))}" alt="شعار">`:""}
      <div>
        <b>${globalThis.esc(r.companyName||"LABBY")}</b>
        <span>تقرير مقارنة عروض الموردين (${l.length} عروض) · العملة المرجعية: ${globalThis.esc(globalThis.currencyLabel(i))}</span>
      </div>
    </div>

    <div class="cmp-overview">
      <div><small>مرجع طلب الشراء</small><strong>${globalThis.esc(o)}</strong></div>
      <div><small>العروض المقارنة</small><strong>${l.length} من 5 كحد أقصى</strong></div>
      <div><small>العملات المستخدمة</small><strong>${n.map(s=>globalThis.esc(globalThis.currencyLabel(s))).join(" / ")}</strong></div>
      <div>
        <small>التوفير الموحّد (${globalThis.esc(globalThis.currencyLabel(i))})</small>
        <strong style="color:var(--green)">${c(y,i)}</strong>
      </div>
    </div>

    ${$?"":`
      <div class="cmp-currency-warning">
        <b>💱 تم توحيد العملات بحاسبة سعر الصرف (${globalThis.esc(globalThis.currencyLabel(i))})</b>
        <p>العروض تستخدم عملات مختلفة (${n.map(s=>globalThis.esc(globalThis.currencyLabel(s))).join(" و ")})؛ تم حساب المعادل الموحّد وفق أسعار الصرف بتاريخ ${globalThis.esc(a.updatedAt||"—")}.</p>
      </div>
    `}

    <div class="cmp-decision-note">
      تقييم قرار الترسية: راجع مطابقة المواصفات، السعر الموحّد، ومدة التوريد والضمان. اضغط على <b>«ترسية واعتماد هذا العرض»</b> ثم <b>«إصدار أمر شراء رسمي (PO)»</b> لإنشاء وثيقة PO قابلة للطباعة كـ PDF.
    </div>

    <div class="cmp-suppliers-grid" style="--cols:${Math.min(Math.max(l.length,1),5)}">
      ${C}
    </div>

    <div class="cmp-report-foot">
      تم إنشاء التقرير من العروض المحفوظة في أرشيف ${globalThis.esc(r.companyName||"LABBY")} · سعر الصرف المعتمد بتاريخ ${globalThis.esc(a.updatedAt||"—")}.
    </div>
  `;e.innerHTML=w}function U(){const o=globalThis.$("compareRFQ")?.value,e=globalThis.db.quotes.filter(a=>a.rfq===o&&globalThis.selectedCompareQuoteIds.includes(a.id));if(!o){globalThis.toast("اختر مرجع طلب الشراء أولاً");return}if(!e.length){globalThis.toast("حدد عرضاً واحداً على الأقل للمقارنة");return}globalThis.renderCompare();const l=()=>{document.body.classList.remove("comparison-print"),window.removeEventListener("afterprint",l)};window.addEventListener("afterprint",l,{once:!0}),document.body.classList.add("comparison-print"),setTimeout(()=>window.print(),180)}function k(o){const e=globalThis.db.quotes.find(i=>i.id===o);if(!e)return;const l=!e.awarded,a=(globalThis.db.purchaseOrders||[]).filter(i=>i.rfq===e.rfq);if(l){const i=a.find(n=>n.quoteId!==e.id);if(i){globalThis.toast(`لا يمكن تغيير الترسية: صدر أمر الشراء ${i.poNumber} من عرض آخر لهذا الطلب.`);return}}else{const i=a.find(n=>n.quoteId===e.id);if(i){globalThis.toast(`لا يمكن إلغاء الترسية: صدر أمر الشراء ${i.poNumber}. احذف الأمر أولاً.`);return}}globalThis.applyAward(e,l),globalThis.persist(),globalThis.renderCompare(),globalThis.toast(l?`تمت ترسية الطلب (${e.rfq}) على المورد: ${e.supplier}`:`تم إلغاء ترسية الطلب (${e.rfq})`)}export{k as awardQuote,F as fillRFQ,M as onCompareRFQChange,U as printCompare,A as renderCompare,j as toggleCompareQuote};
