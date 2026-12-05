# انتشار Sparkle AI روی GitHub Pages

این بسته فقط فایل‌های فرانت‌اند استاتیک Sparkle AI را دارد. GitHub Pages فایل‌های HTML/CSS/JS را میزبانی می‌کند و `server.js` یا Node.js را اجرا نمی‌کند.

## پیش از انتشار

1. فایل `config.js` را باز کنید.
2. `publishableKey` را با Supabase Publishable key پروژه خود جایگزین کنید.
3. `functionUrl` باید به تابع `sparkle-chat` پروژه Supabase شما اشاره کند.
4. هرگز Gemini/Groq/OpenRouter API Key، Supabase Secret/Service Role key یا رمز دیتابیس را اینجا قرار ندهید.

## انتشار

1. فایل‌های این پوشه را در ریشه یک مخزن GitHub قرار دهید.
2. مخزن را باز کنید و به **Settings → Pages** بروید.
3. در **Build and deployment** گزینه **Deploy from a branch** را انتخاب کنید.
4. شاخه `main` و پوشه `/(root)` را انتخاب و ذخیره کنید.
5. پس از انتشار، آدرس GitHub Pages را باز کنید.

## اتصال Supabase

در تابع Edge Function با نام `sparkle-chat`، مقدار مجاز CORS باید شامل Origin سایت GitHub Pages شما باشد (فقط scheme + host، بدون مسیر مخزن). برای مثال اگر آدرس سایت `https://OWNER.github.io/REPO/` باشد، مقدار Origin برابر `https://OWNER.github.io` است. `http://localhost:3000` را نیز برای تست محلی نگه دارید.

پس از تغییر CORS، تابع را دوباره Deploy کنید.

## امنیت

- فقط Supabase Publishable key می‌تواند در `config.js` باشد؛ این کلید عمومی است و باید دسترسی جداول با RLS محافظت شود.
- کلیدهای Groq، OpenRouter و Gemini باید فقط در Supabase Edge Function Secrets بمانند.
- `.env`، `server.js`، پوشه `node_modules` و کلیدهای خصوصی را در مخزن عمومی آپلود نکنید.
