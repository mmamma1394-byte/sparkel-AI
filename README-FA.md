# Sparkle AI — بسته کامل GitHub Pages + Supabase

این بسته شامل رابط وب Sparkle AI، سه مدل گفت‌وگو، رابط Sparkle Image و سورس هر دو تابع Supabase است.

## 1) فایل‌های وب

فایل‌های `index.html`، `app.js`، `style.css`، `config.js` و `.nojekyll` در ریشه مخزن GitHub Pages قرار می‌گیرند.

### تنظیم config.js

فایل `config.js` از قبل آدرس دو تابع را دارد. مقدار `publishableKey` را با Supabase Publishable key پروژه خودت جایگزین کن:

- فقط کلید Publishable یا `sb_publishable_...` مجاز است.
- هرگز `GROQ_API_KEY`، `OPENROUTER_API_KEY`، `GEMINI_API_KEY`، `CLOUDFLARE_API_TOKEN`، Secret key یا Service Role key را در این فایل ننویس.

## 2) انتشار در GitHub Pages

1. محتویات ریشه این پوشه را در ریشه مخزن `sparkel-AI` آپلود کن.
2. از Settings → Pages گزینه Deploy from a branch را انتخاب کن.
3. Branch را `main` و Folder را `/(root)` بگذار و Save کن.
4. آدرس سایت این پروژه: `https://mmamma1394-byte.github.io/sparkel-AI/`

## 3) توابع Supabase

سورس توابع نیز در بسته آمده است:

- `supabase/functions/sparkle-chat/index.ts`
- `supabase/functions/sparkle-image/index.ts`

برای هر تابع، از داشبورد Supabase → Edge Functions → تابع موردنظر، کد `index.ts` را جایگزین و Deploy کن. این فایل‌ها در ZIP صرفاً سورس هستند؛ آپلودشان به GitHub به‌تنهایی تابع را Deploy نمی‌کند.

### CORS

هر دو تابع برای GitHub Pages از Origin زیر استفاده می‌کنند (بدون مسیر repository):

`https://mmamma1394-byte.github.io`

## 4) Supabase Secrets موردنیاز

برای تابع گفت‌وگو:

- `GROQ_API_KEY`
- `OPENROUTER_API_KEY`
- `GEMINI_API_KEY`

برای تابع تصویر:

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

این مقادیر را فقط در Supabase → Edge Functions → Secrets ذخیره کن. آن‌ها را در GitHub یا فایل‌های فرانت‌اند قرار نده.

## 5) رفتار محدودیت مدل‌ها

تابع گفت‌وگو خطاهای سهمیه روزانه و محدودیت کوتاه‌مدت را جداگانه تشخیص می‌دهد. در رابط وب:

- برای محدودیت روزانه، کنار دکمه همان مدل برچسب «سرور پر شده است» نمایش داده می‌شود و بر اساس زمان بازنشانی اعلام‌شده از سوی تابع حذف می‌شود.
- برای محدودیت سرعت/توکن، پیام زمان تلاش مجدد در گفت‌وگو نشان داده می‌شود و برچسب «سرور پر شده است» نمایش داده نمی‌شود.

تشخیص نوع محدودیت وابسته به اطلاعاتی است که ارائه‌دهنده API در پاسخ خطا برمی‌گرداند؛ اگر ارائه‌دهنده جزئیات کافی ندهد، تشخیص قطعی ممکن نیست.

## 6) Sparkle Image

رابط تصویر به `sparkle-image` وصل شده و انتظار دارد پاسخ موفق تابع شامل فیلد `image` یا `dataURI` با Data URI تصویر باشد. تابع آماده‌شده از مدل FLUX.1 Schnell در Cloudflare Workers AI استفاده می‌کند.

## امنیت و انتشار عمومی

این نسخه یک نمونه اولیه است. کلید Publishable در مرورگر قابل مشاهده است و به‌تنهایی مجوز کاربر را اثبات نمی‌کند. قبل از استفاده عمومی، احراز هویت کاربران، محدودیت مصرف سمت سرور و محافظت در برابر سوءاستفاده را اضافه کن. CORS به‌تنهایی کنترل دسترسی یا سهمیه کاربر نیست.
