import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

function loadEnvironmentFile() {
  const envPath = resolve('.env');
  if (!existsSync(envPath)) return;
  const lines = readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const separator = trimmed.indexOf('=');
    if (separator < 1) continue;
    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\\$/, '');
    }
    if (key && process.env[key] === undefined) process.env[key] = value;
  }
}

loadEnvironmentFile();

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0';
const DIST_DIR = resolve('dist');
const MAX_BODY_BYTES = 64 * 1024;
const VALID_CATEGORIES = new Set(['work', 'studies', 'health', 'finance', 'home', 'shopping', 'relationship', 'social', 'leisure', 'ideas']);

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(JSON.stringify(payload));
}

async function readJsonBody(request) {
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (Buffer.byteLength(body) > MAX_BODY_BYTES) {
      const error = new Error('הבקשה גדולה מדי');
      error.statusCode = 413;
      throw error;
    }
  }
  try {
    return JSON.parse(body || '{}');
  } catch {
    const error = new Error('גוף הבקשה אינו JSON תקין');
    error.statusCode = 400;
    throw error;
  }
}

function createPrompts(operation, text) {
  if (operation === 'breakdown') {
    return {
      system: 'אתה עוזר לפרק משימות בעברית. צור בדיוק 3 צעדים קצרים, מעשיים וברורים שמאפשרים להתחיל בלי עומס. כל צעד צריך להתחיל בפעולה פשוטה. החזר JSON בלבד במבנה {"steps":["...","...","..."]}.',
      user: `פרק את המשימה: ${text}`,
    };
  }

  return {
    system: `אתה מסווג מחשבות ומשימות בעברית. סווג כל פריט לקטגוריה אחת בלבד לפי המשמעות והכוונה, לא לפי מילת מפתח בודדת. יש עשר קטגוריות מוגדרות, ואין להמציא מזהים אחרים:
work = עבודה: מקום העבודה, פרויקטים מקצועיים, קולגות, לקוחות והתפתחות תעסוקתית.
studies = לימודים והשכלה: קורסים, הכשרות, ספרים מקצועיים, הרצאות ולמידה עצמית.
health = בריאות וגוף: תורים לרופאים, בדיקות, תרופות, פעילות גופנית, תזונה וטיפוח.
finance = בירוקרטיה: בנק, תשלומים, ביטוחים, מיסים, חוזים, טפסים ומעקב תקציב.
home = בית: ניקיון, כביסה, בישול, תיקונים, רכב וניהול שוטף של משק הבית.
shopping = קניות: רשימת סופר, הזמנות אונליין, ציוד לבית, בגדים ומתנות.
relationship = זוגיות: זמן איכות, דייטים, שיחות ותוכניות משותפות עם בן/בת הזוג.
social = משפחה וחברים: קשר עם הורים, אחים, ילדים, מפגשים חברתיים ואירועים.
leisure = פנאי ותרבות: תחביבים, סרטים, סדרות, טיולים, חופשות ומנוחה.
ideas = רעיונות נוספים: השראה, יוזמות עתידיות, מחשבות אקראיות ודברים לחקור בעתיד שאינם משימה מעשית לביצוע.
כללי הכרעה למניעת חפיפה: תשלום חשבון/טיפול בביטוח/בנקאות = finance; קנייה או הזמנת מוצר = shopping; תחזוקה או ביצוע עבודה בבית = home; פעילות ספורטיבית או תזונה למען הגוף = health, אך טיול/בילוי/תחביב = leisure; לימודים וקורסים = studies, גם אם הם קשורים להתפתחות מקצועית, ואילו משימות במקום העבודה = work; מפגש עם משפחה או חברים = social, וזמן זוגי מפורש = relationship. רעיון שהוא למעשה משימה לביצוע יסווג לפי תחום הפעולה ולא ל־ideas. אל תשתמש ב־ideas כברירת מחדל כשלא בטוחים; בחר את התחום הסביר ביותר.
דוגמאות: "לקנות פירות" = shopping; "לנקות את המטבח" = home; "לשלם חשבון חשמל" = finance; "לקבוע תור לרופא" = health; "להתכונן למבחן" = studies; "לשלוח ללקוח הצעת מחיר" = work; "לצאת לדייט" = relationship; "להתקשר לאמא" = social; "לבדוק מסלול טיול" = leisure; "אולי אפתח בעתיד מיזם חדש" = ideas.
חלק את הטקסט למספר פריטים רק כאשר הוא מכיל פעולות עצמאיות; אל תפצל מטרה אחת. שמור על ניסוח מקורי ככל האפשר. החזר JSON בלבד במבנה {"items":[{"text":"...","category":"work"}]}. אל תוסיף הסברים.`,
    user: `ארגן את המחשבה הבאה: ${text}`,
  };
}

function getGeminiConfig(requestApiKey = '') {
  const apiKey = requestApiKey || process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-flash-latest';
  return { apiKey, model };
}

async function callSingleGeminiModel({ apiKey, model, system, user, temperature, json }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const upstream = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-goog-api-key': apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: {
        temperature,
        ...(json ? { responseMimeType: 'application/json' } : {}),
      },
    }),
  });
  const payload = await upstream.json().catch(() => ({}));
  if (!upstream.ok) {
    const detail = payload.error?.message || `Gemini החזיר שגיאה ${upstream.status}`;
    const error = new Error(
      upstream.status === 400 || upstream.status === 404
        ? `בקשת Gemini נדחתה. בדקו את שם המודל וההגדרות: ${detail}`
        : upstream.status === 401 || upstream.status === 403
          ? `מפתח Gemini אינו תקף או שאין לו הרשאה: ${detail}`
          : upstream.status === 429
            ? `מכסת Gemini או מגבלת קצב: ${detail}`
            : detail
    );
    error.statusCode = 502;
    error.upstreamStatus = upstream.status;
    throw error;
  }
  const text = payload.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || '')
    .join('')
    .trim();
  if (!text) {
    const reason = payload.promptFeedback?.blockReason;
    throw new Error(reason ? `Gemini חסם את הבקשה (${reason}).` : 'Gemini הגיב אך לא החזיר תוכן.');
  }
  return text;
}

async function callGemini({ apiKey, model, system, user, temperature = 0.2, json = true }) {
  const modelsToTry = Array.from(
    new Set([model, 'gemini-2.5-flash-lite', 'gemini-2.0-flash'].filter(Boolean))
  );
  let lastError;

  for (const currentModel of modelsToTry) {
    try {
      return await callSingleGeminiModel({
        apiKey,
        model: currentModel,
        system,
        user,
        temperature,
        json,
      });
    } catch (error) {
      lastError = error;
      const isTemporaryOverload = error.upstreamStatus === 503 || error.upstreamStatus === 429;
      if (!isTemporaryOverload) {
        throw error;
      }
    }
  }

  throw lastError;
}
async function handleAiRequest(request, response) {
  if (request.method !== 'POST') {
    sendJson(response, 405, { error: 'Method Not Allowed' });
    return;
  }
  try {
    const body = await readJsonBody(request);
    const requestApiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
    const { apiKey, model } = getGeminiConfig(requestApiKey);
    if (!apiKey) {
      sendJson(response, 503, { error: 'לא הוגדר מפתח Gemini. הוסיפו GEMINI_API_KEY לקובץ .env או הזינו מפתח בהגדרות.' });
      return;
    }
    const operation = body.operation === 'breakdown' ? 'breakdown' : 'organize';
    const text = typeof body.text === 'string' ? body.text.trim().slice(0, 4000) : '';
    if (!text) {
      sendJson(response, 400, { error: 'נדרש טקסט לעיבוד' });
      return;
    }

    const prompts = createPrompts(operation, text);
    const content = await callGemini({ apiKey, model, system: prompts.system, user: prompts.user });
    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch {
      sendJson(response, 502, { error: 'Gemini החזיר מבנה JSON לא תקין. המחשבה לא נשמרה.' });
      return;
    }

    if (operation === 'breakdown') {
      const steps = Array.isArray(parsed.steps)
        ? parsed.steps.filter((step) => typeof step === 'string' && step.trim()).slice(0, 3)
        : [];
      if (!steps.length) {
        sendJson(response, 502, { error: 'Gemini לא החזיר צעדים תקינים.' });
        return;
      }
      sendJson(response, 200, { steps, aiUsed: true, model, provider: 'Gemini' });
      return;
    }

    const rawItems = Array.isArray(parsed.items) ? parsed.items
      .filter((item) => item && typeof item.text === 'string' && item.text.trim().length > 1)
      .slice(0, 15) : [];
    if (!rawItems.length || rawItems.some((item) => !VALID_CATEGORIES.has(item.category))) {
      sendJson(response, 502, { error: 'Gemini החזיר קטגוריה חסרה או לא מוכרת. המחשבה לא נשמרה.' });
      return;
    }
    const items = rawItems.map((item) => ({ text: item.text.trim().slice(0, 500), category: item.category }));
    sendJson(response, 200, { items, aiUsed: true, model, provider: 'Gemini' });
  } catch (error) {
    sendJson(response, error.statusCode || 502, { error: error.message || 'שגיאה בתקשורת עם Gemini' });
  }
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.webp': 'image/webp',
};

function serveStatic(request, response) {
  if (!existsSync(DIST_DIR)) {
    sendJson(response, 404, { error: 'תיקיית dist לא נמצאה. הריצו npm run build.' });
    return;
  }
  const urlPath = decodeURIComponent(new URL(request.url, `http://${request.headers.host || 'localhost'}`).pathname);
  const safePath = normalize(urlPath).replace(/^([/\\]|\.\.(?:[/\\]|$))+/, '');
  let filePath = resolve(join(DIST_DIR, safePath || 'index.html'));
  if (!filePath.startsWith(`${DIST_DIR}/`) && filePath !== join(DIST_DIR, 'index.html')) {
    sendJson(response, 403, { error: 'Forbidden' });
    return;
  }
  if (!existsSync(filePath) || !statSync(filePath).isFile()) filePath = join(DIST_DIR, 'index.html');
  try {
    const content = readFileSync(filePath);
    response.writeHead(200, {
      'Content-Type': MIME_TYPES[extname(filePath)] || 'application/octet-stream',
      'Cache-Control': filePath.endsWith('index.html') ? 'no-cache' : 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(content);
  } catch {
    sendJson(response, 500, { error: 'לא ניתן לקרוא את קובץ האתר' });
  }
}

async function handleAiTest(request, response) {
  if (request.method !== 'POST') { sendJson(response, 405, { ok: false, error: 'Method Not Allowed' }); return; }
  let body;
  try { body = await readJsonBody(request); } catch (error) { sendJson(response, error.statusCode || 400, { ok: false, error: error.message }); return; }
  const requestApiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
  const { apiKey, model } = getGeminiConfig(requestApiKey);
  if (!apiKey) { sendJson(response, 503, { ok: false, error: 'לא הוגדר GEMINI_API_KEY בקובץ .env' }); return; }
  try {
    const result = await callGemini({
      apiKey,
      model,
      system: 'ענה במילה אחת בלבד.',
      user: 'כתוב: תקין',
      temperature: 0,
      json: false,
    });
    sendJson(response, 200, { ok: true, model, provider: 'Gemini', sample: result.slice(0, 40) });
  } catch (error) {
    sendJson(response, 502, { ok: false, error: error.message || 'לא ניתן להגיע ל־Gemini' });
  }
}

const server = createServer(async (request, response) => {
  const pathname = new URL(request.url, `http://${request.headers.host || 'localhost'}`).pathname;
  if (pathname === '/api/health' && request.method === 'GET') {
    sendJson(response, 200, { aiConfigured: Boolean(process.env.GEMINI_API_KEY), aiVerified: false, provider: 'Gemini', model: process.env.GEMINI_MODEL || 'gemini-flash-latest' });
    return;
  }
  if (pathname === '/api/test') { await handleAiTest(request, response); return; }
  if (pathname === '/api/ai') {
    await handleAiRequest(request, response);
    return;
  }
  if (request.method === 'GET' || request.method === 'HEAD') {
    serveStatic(request, response);
    return;
  }
  sendJson(response, 405, { error: 'Method Not Allowed' });
});

server.listen(PORT, HOST, () => {
  console.log(`Brain Dump API listening on http://${HOST}:${PORT}`);
  if (!process.env.GEMINI_API_KEY) console.log('Gemini is not configured. Add GEMINI_API_KEY to .env to enable server-side AI.');
});
