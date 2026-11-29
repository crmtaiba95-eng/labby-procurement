# ميزانية وأداء Production

## أوامر القياس

```bash
npm run build
npm run check:bundle
npm run build:analyze
```

يفتح `build:analyze` تقرير `dist/stats.html` لتحليل مكونات الحزمة. لا يتم نشر source maps في Production.

## الميزانية الحالية

- JavaScript gzip الأولي وجميع chunks: أقل من 120 KB.
- CSS gzip: أقل من 20 KB.
- LCP المستهدف: أقل من 2.5 ثانية.
- INP المستهدف: أقل من 200ms.
- CLS المستهدف: أقل من 0.1.

## قرارات التحسين المطبقة

- تقسيم الوحدات حسب القسم باستخدام `import()` ديناميكي.
- تحميل وحدات التقارير والمخزون والأرشيف عند فتح القسم.
- نقل بيانات البداية إلى `public/data/seed.json`.
- نقل الشعار إلى `public/assets/labby-logo.png` بدل Base64 داخل JavaScript.
- إعادة استخدام اتصال IndexedDB بدل فتح اتصال جديد لكل قراءة أو كتابة.
- تجميع تحديثات الواجهة عبر `scheduleRefresh`.
- إضافة debounce لإعادة حساب عروض الأسعار أثناء الكتابة.
- إضافة محلل Rollup اختياري عبر `npm run build:analyze`.

## قواعد التحقق

أي تغيير في الواجهة أو البيانات يجب أن يمر عبر `npm run check`. إذا تجاوزت الحزمة الميزانية، يجب تحليل السبب عبر `dist/stats.html` قبل زيادة الحد.
