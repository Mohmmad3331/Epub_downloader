# Epub Downloader (Android)

یک برنامهٔ اندروید برای دانلود وب‌نوول‌ها و صفحات وب به‌صورت فایل **EPUB**، ساخته‌شده روی کد افزونهٔ
[WebToEpub](https://github.com/dteviot/WebToEpub) (حدود ۴۰۰ پارسر برای سایت‌های مختلف).

## نصب
از بخش **Releases** مخزن، فایل `EpubDownloader.apk` را دانلود و نصب کنید.

## استفاده
1. برنامه را باز کنید و آدرس صفحهٔ کتاب (فهرست فصل‌ها) را در **Starting URL** بگذارید → **Load and Analyse**.
   - یا از مرورگر گزینهٔ *Share* را بزنید و Epub Downloader را انتخاب کنید؛ آدرس خودکار بارگذاری می‌شود.
2. فصل‌ها را انتخاب کنید → **Pack EPUB**.
3. فایل در پوشهٔ **Downloads** گوشی ذخیره می‌شود.

## تفاوت با افزونه
- درخواست‌های شبکه از طریق OkHttp انجام می‌شود (بدون محدودیت CORS).
- حالت‌هایی که افزونه صفحه را داخل تب مرورگر باز می‌کند (سایت‌های نیازمند اجرای JavaScript / Cloudflare سخت) در این نسخه پشتیبانی نمی‌شوند.
- فقط رابط انگلیسی.

## ساخت از سورس
```
git clone https://github.com/dteviot/WebToEpub ../WebToEpub
node tools/build_www.mjs ../WebToEpub     # کپی افزونه + shim به app/src/main/assets/www
gradle assembleRelease                      # یا workflow گیت‌هاب
```
پوشهٔ `app/src/main/assets/www` خروجی تولیدشده است و داخل مخزن commit می‌شود تا GitHub Actions فقط Gradle اجرا کند.

## مجوز
GPL-3.0؛ چون این پروژه بر پایهٔ WebToEpub (GPLv3، نویسنده dteviot) است. فایل `LICENSE` را ببینید.
