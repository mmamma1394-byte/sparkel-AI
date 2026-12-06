const form = document.getElementById('chatForm');
const input = document.getElementById('messageInput');
const messagesEl = document.getElementById('messages');
const welcomeEl = document.getElementById('welcome');
const sendBtn = document.getElementById('sendBtn');
const newChatBtn = document.getElementById('newChatBtn');
const sidebar = document.getElementById('sidebar');
const mobileMenuBtn = document.getElementById('mobileMenuBtn');
const sidebarCloseBtn = document.getElementById('sidebarCloseBtn');
const mobileScrim = document.getElementById('mobileScrim');
const toast = document.getElementById('toast');
const openImageStudioBtn = document.getElementById('openImageStudioBtn');
const imageStudioModal = document.getElementById('imageStudioModal');
const closeImageStudioBtn = document.getElementById('closeImageStudioBtn');
const imagePromptInput = document.getElementById('imagePromptInput');
const generateImageBtn = document.getElementById('generateImageBtn');
const imageResult = document.getElementById('imageResult');
const generatedImage = document.getElementById('generatedImage');
const imageStatus = document.getElementById('imageStatus');
const downloadGeneratedImageBtn = document.getElementById('downloadGeneratedImageBtn');
let imageBusy = false;

const SPARKLE_CONFIG = window.SPARKLE_CONFIG || {};
const SUPABASE_FUNCTION_URL = SPARKLE_CONFIG.functionUrl || '';
const SUPABASE_PUBLISHABLE_KEY = SPARKLE_CONFIG.publishableKey || '';
const IMAGE_FUNCTION_URL = SPARKLE_CONFIG.imageFunctionUrl || '';
const PLACEHOLDER_KEY = 'PASTE_YOUR_SUPABASE_PUBLISHABLE_KEY_HERE';
const MODEL_STORAGE_KEY = 'sparkle-ai-selected-model-v2';
const RATE_STATUS_STORAGE_KEY = 'sparkle-ai-model-rate-status-v1';
const LEGACY_STORAGE_KEY = 'sparkle-ai-messages-v1';
const VALID_MODELS = ['sparkle1', 'sparkle2', 'sparkle3'];
const MODEL_INFO = {
  sparkle1: { name: 'Sparkle 1', provider: 'Groq', color: 'groq', internalModel: 'openai/gpt-oss-120b' },
  sparkle2: { name: 'Sparkle 2', provider: 'OpenRouter', color: 'router', internalModel: 'nvidia/nemotron-3-ultra-550b-a55b:free' },
  sparkle3: { name: 'Sparkle 3', provider: 'Gemini', color: 'gemini', internalModel: 'gemini-3.8-flash' }
};

let selectedModel = loadSelectedModel();
let conversations = loadConversations();
let busy = false;
let modelRateStatus = loadModelRateStatus();
const rateStatusTimers = new Map();

function loadModelRateStatus() {
  try {
    const parsed = JSON.parse(localStorage.getItem(RATE_STATUS_STORAGE_KEY) || '{}');
    const result = {};
    for (const model of VALID_MODELS) {
      const item = parsed?.[model];
      if (item && (item.until === null || (Number.isFinite(item.until) && item.until > Date.now()))) {
        result[model] = { until: item.until ?? null, detectedAt: Number(item.detectedAt) || Date.now() };
      }
    }
    return result;
  } catch {
    return {};
  }
}

function saveModelRateStatus() {
  try { localStorage.setItem(RATE_STATUS_STORAGE_KEY, JSON.stringify(modelRateStatus)); }
  catch { /* status badges still work for this page session */ }
}

function updateModelStatusUI() {
  const now = Date.now();
  for (const model of VALID_MODELS) {
    const status = modelRateStatus[model];
    if (status?.until && status.until <= now) {
      delete modelRateStatus[model];
      const timer = rateStatusTimers.get(model);
      if (timer) window.clearTimeout(timer);
      rateStatusTimers.delete(model);
    }
  }
  saveModelRateStatus();
  document.querySelectorAll('[data-model-status]').forEach(element => {
    const model = element.dataset.modelStatus;
    element.hidden = !Boolean(modelRateStatus[model]);
    element.title = modelRateStatus[model]?.until
      ? `زمان تقریبی رفع محدودیت: ${new Date(modelRateStatus[model].until).toLocaleTimeString('fa-IR')}`
      : 'پس از دریافت پاسخ موفق، این وضعیت خودکار پاک می‌شود.';
  });
}

function markModelLimited(model, retryAfterMs) {
  const duration = Number(retryAfterMs);
  const until = Number.isFinite(duration) && duration > 0
    ? Date.now() + Math.min(duration, 7 * 24 * 60 * 60 * 1000)
    : null;

  modelRateStatus[model] = { until, detectedAt: Date.now() };
  saveModelRateStatus();
  updateModelStatusUI();

  const oldTimer = rateStatusTimers.get(model);
  if (oldTimer) window.clearTimeout(oldTimer);
  if (until) {
    const delay = Math.max(0, until - Date.now());
    const timer = window.setTimeout(() => {
      delete modelRateStatus[model];
      rateStatusTimers.delete(model);
      updateModelStatusUI();
    }, Math.min(delay + 50, 2147483000));
    rateStatusTimers.set(model, timer);
  }
}

function clearModelLimited(model) {
  if (!modelRateStatus[model]) return;
  delete modelRateStatus[model];
  const timer = rateStatusTimers.get(model);
  if (timer) window.clearTimeout(timer);
  rateStatusTimers.delete(model);
  updateModelStatusUI();
}

function restoreModelRateStatusTimers() {
  for (const model of VALID_MODELS) {
    const status = modelRateStatus[model];
    if (status?.until) {
      const delay = status.until - Date.now();
      if (delay <= 0) {
        delete modelRateStatus[model];
      } else {
        const timer = window.setTimeout(() => {
          delete modelRateStatus[model];
          rateStatusTimers.delete(model);
          updateModelStatusUI();
        }, Math.min(delay + 50, 2147483000));
        rateStatusTimers.set(model, timer);
      }
    }
  }
  updateModelStatusUI();
}

function loadSelectedModel() {
  const saved = localStorage.getItem(MODEL_STORAGE_KEY);
  return VALID_MODELS.includes(saved) ? saved : 'sparkle3';
}

function loadConversations() {
  const result = {};
  for (const model of VALID_MODELS) {
    try {
      const saved = JSON.parse(localStorage.getItem(`sparkle-ai-history-${model}`) || '[]');
      result[model] = Array.isArray(saved)
        ? saved.filter(m => ['user', 'assistant'].includes(m.role) && typeof m.content === 'string').slice(-30)
        : [];
    } catch { result[model] = []; }
  }
  // Migrate the previous single chat history into Sparkle 3 once.
  if (!result.sparkle3.length) {
    try {
      const legacy = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY) || '[]');
      if (Array.isArray(legacy)) {
        result.sparkle3 = legacy.filter(m => ['user', 'assistant'].includes(m.role) && typeof m.content === 'string').slice(-30);
        if (result.sparkle3.length) {
          try { localStorage.setItem('sparkle-ai-history-sparkle3', JSON.stringify(result.sparkle3)); } catch { /* ignore */ }
        }
      }
    } catch { /* ignore old/corrupt history */ }
  }
  return result;
}

function currentMessages() {
  return conversations[selectedModel] || (conversations[selectedModel] = []);
}

function saveConversation(model = selectedModel) {
  try { localStorage.setItem(`sparkle-ai-history-${model}`, JSON.stringify((conversations[model] || []).slice(-30))); }
  catch { showToast('ذخیره تاریخچه در مرورگر ممکن نشد.'); }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove('show'), 3000);
}

function setSidebar(open) {
  sidebar.classList.toggle('open', open);
  mobileScrim.classList.toggle('visible', open);
}

function updateModelUI() {
  const model = MODEL_INFO[selectedModel];
  document.querySelectorAll('[data-model]').forEach(button => {
    const active = button.dataset.model === selectedModel;
    button.classList.toggle('selected', active);
    button.setAttribute('aria-pressed', String(active));
  });
  const name = document.getElementById('welcomeModelName');
  const label = document.getElementById('composerModelLabel');
  const dot = document.getElementById('composerModelDot');
  if (name) name.textContent = model.name;
  if (label) label.textContent = `در حال گفتگو با ${model.name}`;
  if (dot) dot.className = `composer-model-dot ${model.color}`;
  updateModelStatusUI();
  const pill = document.querySelector('.secure-pill');
  if (pill) pill.innerHTML = '<span class="secure-dot"></span> اتصال از طریق Supabase';
}

function addMessage(role, content, options = {}) {
  const row = document.createElement('article');
  row.className = `message ${role}${options.pending ? ' pending' : ''}`;
  const avatar = document.createElement('div');
  avatar.className = `message-avatar ${role === 'assistant' ? MODEL_INFO[selectedModel].color : 'user-avatar'}`;
  avatar.textContent = role === 'assistant' ? '✦' : 'ش';
  const body = document.createElement('div');
  body.className = 'message-body';
  const meta = document.createElement('div');
  meta.className = 'message-meta';
  const author = document.createElement('strong');
  author.textContent = role === 'assistant' ? MODEL_INFO[selectedModel].name : 'شما';
  const time = document.createElement('span');
  time.textContent = new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit' }).format(new Date());
  meta.append(author, time);
  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  if (options.pending) {
    const label = document.createElement('span');
    label.textContent = `${MODEL_INFO[selectedModel].name} در حال فکر کردنه`;
    const dots = document.createElement('span');
    dots.className = 'thinking-dots';
    for (let i = 0; i < 3; i++) dots.append(document.createElement('i'));
    bubble.append(label, dots);
  } else {
    bubble.textContent = content;
  }
  body.append(meta, bubble);
  row.append(avatar, body);
  messagesEl.append(row);
  scrollToBottom();
  return row;
}

function scrollToBottom() {
  const area = document.getElementById('chatArea');
  area.scrollTop = area.scrollHeight;
}

function renderMessages() {
  messagesEl.replaceChildren();
  const messages = currentMessages();
  welcomeEl.hidden = messages.length > 0;
  for (const message of messages) addMessage(message.role, message.content);
  updateModelUI();
  scrollToBottom();
}

function resizeInput() {
  input.style.height = 'auto';
  input.style.height = `${Math.min(input.scrollHeight, 160)}px`;
}

function providerFriendlyError(status, data, model) {
  // Prefer the server's classified message (daily quota vs short rate limit).
  const message = typeof data?.error === 'string' ? data.error.trim() :
    (typeof data?.message === 'string' ? data.message.trim() : '');
  if (message) return message;
  if (status === 401 || status === 403) return `دسترسی ${MODEL_INFO[model].provider} پذیرفته نشد. کلید API یا مجوز پروژه را بررسی کن.`;
  if (status === 402) return 'اعتبار یا وضعیت پرداخت سرویس انتخاب‌شده کافی نیست.';
  if (status === 429) return '۳۰ ثانیه دیگر دوباره امتحان کن.';
  if (status === 404) return 'مدل انتخاب‌شده در سرویس پیدا نشد؛ شناسه مدل را در تنظیمات تابع بررسی کن.';
  return `در ارتباط با ${MODEL_INFO[model].provider} مشکلی رخ داد (کد ${status}).`;
}

async function sendMessage(text) {
  const content = text.trim();
  if (!content || busy) return;
  if (!SUPABASE_FUNCTION_URL) return showToast('آدرس تابع Supabase در public/config.js تنظیم نشده است.');
  if (!SUPABASE_PUBLISHABLE_KEY || SUPABASE_PUBLISHABLE_KEY === PLACEHOLDER_KEY) {
    return showToast('کلید Publishable سوپابیس را در public/config.js وارد کن.');
  }

  busy = true;
  sendBtn.disabled = true;
  welcomeEl.hidden = true;
  const conversation = currentMessages();
  conversation.push({ role: 'user', content });
  addMessage('user', content);
  saveConversation();
  input.value = '';
  resizeInput();
  const pendingRow = addMessage('assistant', '', { pending: true });
  const requestModel = selectedModel;
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 65000);

  try {
    const response = await fetch(SUPABASE_FUNCTION_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SUPABASE_PUBLISHABLE_KEY
      },
      body: JSON.stringify({ model: requestModel, messages: conversation.slice(-16) }),
      signal: controller.signal
    });
    const data = await response.json().catch(() => ({}));
    // Show the model-button badge only for daily quota exhaustion.
    // Short RPM/TPM limits are reported inline with the retry delay instead.
    if (data?.limitType === 'daily') {
      markModelLimited(requestModel, data?.retryAfterMs);
    }
    if (!response.ok) throw new Error(providerFriendlyError(response.status, data, requestModel));
    if (typeof data.answer !== 'string' || !data.answer.trim()) throw new Error('پاسخ معتبری از مدل دریافت نشد.');
    clearModelLimited(requestModel);
    pendingRow.remove();
    // The user may have changed the visible model while this request was running.
    const targetConversation = conversations[requestModel];
    targetConversation.push({ role: 'assistant', content: data.answer });
    saveConversation(requestModel);
    if (selectedModel === requestModel) addMessage('assistant', data.answer);
    showToast(`پاسخ از ${MODEL_INFO[requestModel].name} دریافت شد.`);
  } catch (error) {
    pendingRow.remove();
    let message = error.message || 'ارتباط با سرور برقرار نشد.';
    if (error.name === 'AbortError') message = 'پاسخ بیش از ۶۵ ثانیه طول کشید؛ دوباره تلاش کن.';
    if (selectedModel === requestModel) addMessage('assistant', `⚠️ ${message}`);
    else showToast(message);
  } finally {
    window.clearTimeout(timeoutId);
    busy = false;
    sendBtn.disabled = false;
    input.focus();
  }
}

function selectModel(model) {
  if (!VALID_MODELS.includes(model) || model === selectedModel) return;
  selectedModel = model;
  localStorage.setItem(MODEL_STORAGE_KEY, selectedModel);
  renderMessages();
  showToast(`${MODEL_INFO[model].name} انتخاب شد.`);
  if (window.innerWidth <= 760) setSidebar(false);
}

function openImageStudio() {
  if (!imageStudioModal) return;
  imageStudioModal.hidden = false;
  document.body.classList.add('modal-open');
  window.setTimeout(() => imagePromptInput?.focus(), 40);
}

function closeImageStudio() {
  if (!imageStudioModal || imageBusy) return;
  imageStudioModal.hidden = true;
  document.body.classList.remove('modal-open');
}

function setImageStatus(message, kind = 'info') {
  if (!imageStatus) return;
  imageStatus.textContent = message;
  imageStatus.dataset.kind = kind;
  imageStatus.hidden = !message;
}

async function generateSparkleImage() {
  const prompt = imagePromptInput?.value.trim() || '';
  if (!prompt) {
    setImageStatus('اول توضیح تصویر را بنویس.', 'error');
    imagePromptInput?.focus();
    return;
  }
  if (prompt.length > 2048) {
    setImageStatus('توضیح تصویر باید حداکثر ۲۰۴۸ نویسه باشد.', 'error');
    return;
  }
  if (!IMAGE_FUNCTION_URL) {
    setImageStatus('آدرس تابع تصویرسازی در config.js تنظیم نشده است.', 'error');
    return;
  }
  if (!SUPABASE_PUBLISHABLE_KEY || SUPABASE_PUBLISHABLE_KEY === PLACEHOLDER_KEY) {
    setImageStatus('کلید Publishable سوپابیس در config.js تنظیم نشده است.', 'error');
    return;
  }

  imageBusy = true;
  generateImageBtn.disabled = true;
  generateImageBtn.textContent = 'در حال ساخت تصویر…';
  setImageStatus('در حال ارتباط با Sparkle Image و ساخت تصویر هستیم. ممکن است کمی طول بکشد.', 'info');
  imageResult.hidden = true;
  generatedImage.removeAttribute('src');
  downloadGeneratedImageBtn.hidden = true;

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 120000);
  try {
    const response = await fetch(IMAGE_FUNCTION_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SUPABASE_PUBLISHABLE_KEY
      },
      body: JSON.stringify({ prompt }),
      signal: controller.signal
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      if (data.code === 'DAILY_LIMIT') {
        setImageStatus('سهمیه روزانه تولید تصویر تمام شده است. پس از بازنشانی سهمیه دوباره امتحان کن.', 'limit');
      } else if (data.code === 'TEMPORARY_CAPACITY' || data.code === 'TEMPORARY_PROVIDER_ERROR' || data.code === 'IMAGE_TIMEOUT') {
        setImageStatus(data.error || 'سرویس تصویرسازی موقتاً در دسترس نیست. ۳۰ ثانیه دیگر دوباره امتحان کن.', 'warning');
      } else {
        setImageStatus(data.error || `تولید تصویر انجام نشد (کد ${response.status}).`, 'error');
      }
      return;
    }

    const imageData = data.image || data.dataURI;
    if (typeof imageData !== 'string' || !imageData.startsWith('data:image/')) {
      setImageStatus('پاسخ سرویس تصویرسازی معتبر نبود.', 'error');
      return;
    }
    generatedImage.src = imageData;
    imageResult.hidden = false;
    downloadGeneratedImageBtn.href = imageData;
    downloadGeneratedImageBtn.download = `sparkle-image-${new Date().toISOString().slice(0,10)}.jpg`;
    downloadGeneratedImageBtn.hidden = false;
    setImageStatus('تصویر با موفقیت ساخته شد!', 'success');
  } catch (error) {
    const message = error?.name === 'AbortError'
      ? 'ساخت تصویر بیش از دو دقیقه طول کشید. دوباره امتحان کن.'
      : 'ارتباط با سرویس تصویرسازی برقرار نشد. اتصال و تنظیمات Supabase را بررسی کن.';
    setImageStatus(message, 'error');
  } finally {
    window.clearTimeout(timeoutId);
    imageBusy = false;
    generateImageBtn.disabled = false;
    generateImageBtn.textContent = 'ساخت تصویر';
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  sendMessage(input.value);
});
input.addEventListener('input', resizeInput);
input.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});
document.querySelectorAll('[data-model]').forEach(button => button.addEventListener('click', () => selectModel(button.dataset.model)));
document.querySelectorAll('[data-prompt]').forEach(button => button.addEventListener('click', () => sendMessage(button.dataset.prompt)));
newChatBtn.addEventListener('click', () => {
  if (busy) return showToast('اول صبر کن پاسخ فعلی تمام شود.');
  conversations[selectedModel] = [];
  saveConversation();
  renderMessages();
  input.value = '';
  resizeInput();
  setSidebar(false);
  input.focus();
});
mobileMenuBtn.addEventListener('click', () => setSidebar(true));
sidebarCloseBtn.addEventListener('click', () => setSidebar(false));
mobileScrim.addEventListener('click', () => setSidebar(false));
document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    newChatBtn.click();
  }
  if (event.key === 'Escape') setSidebar(false);
});

document.querySelectorAll('[data-model]').forEach(button => button.addEventListener('keydown', event => {
  if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); button.click(); }
}));

openImageStudioBtn?.addEventListener('click', openImageStudio);
closeImageStudioBtn?.addEventListener('click', closeImageStudio);
imageStudioModal?.addEventListener('click', event => {
  if (event.target === imageStudioModal) closeImageStudio();
});
generateImageBtn?.addEventListener('click', generateSparkleImage);
imagePromptInput?.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') generateSparkleImage();
});
restoreModelRateStatusTimers();
updateModelUI();
renderMessages();
