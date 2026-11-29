
## Docker وProduction

يمكن بناء وتشغيل نسخة Production عبر Docker باستخدام البناء متعدد المراحل:

```bash
docker build -t labby-procurement:latest .
docker run --name labby-procurement -p 8080:80 --restart unless-stopped labby-procurement:latest
```

أو باستخدام Compose:

```bash
docker compose up -d --build
```

ثم افتح `http://localhost:8080`. إعدادات Nginx موجودة في `nginx.conf`، وسيتم تخزين ملفات Vite ذات hash لمدة طويلة مع إبقاء `index.html` قابلًا للتحديث.

تمت إضافة شاشة تحميل أولية خفيفة، و`preload` لبيانات البداية، وتحويل الشعار إلى WebP بحجم صغير. يتم إزالة شاشة التحميل بعد اكتمال النواة وبيانات IndexedDB والوحدات الأساسية.
