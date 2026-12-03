export const CATEGORIES = [
  { id: 'work', label: 'עבודה', emoji: '💼', color: 'blue' },
  { id: 'studies', label: 'לימודים והשכלה', emoji: '📚', color: 'indigo' },
  { id: 'health', label: 'בריאות וגוף', emoji: '🩺', color: 'rose' },
  { id: 'finance', label: 'בירוקרטיה', emoji: '💳', color: 'slate' },
  { id: 'home', label: 'בית', emoji: '🏠', color: 'emerald' },
  { id: 'shopping', label: 'קניות', emoji: '🛒', color: 'orange' },
  { id: 'relationship', label: 'זוגיות', emoji: '❤️', color: 'pink' },
  { id: 'social', label: 'משפחה וחברים', emoji: '👥', color: 'amber' },
  { id: 'leisure', label: 'פנאי ותרבות', emoji: '🌿', color: 'teal' },
  { id: 'ideas', label: 'רעיונות נוספים', emoji: '💡', color: 'purple' },
];

export const FILTERS = [
  { id: 'all', label: 'הכול', emoji: '' },
  ...CATEGORIES,
];

const CATEGORY_IDS = new Set(CATEGORIES.map(({ id }) => id));
const DIRECT_API_KEY_KEY = 'calm-brain-dump-gemini-key-session';

const SEED_THOUGHTS = [
  { id: 'seed-1', text: 'לשלוח מייל לדנה לגבי הפגישה של יום ראשון', category: 'work', createdAt: '2026-12-02T09:20:00.000Z', done: false, steps: [] },
  { id: 'seed-2', text: 'לקבוע ערב נעים ביחד לסוף השבוע', category: 'relationship', createdAt: '2026-12-02T10:15:00.000Z', done: false, steps: [] },
  { id: 'seed-3', text: 'להפעיל מכונת כביסה ולקפל את הבגדים', category: 'home', createdAt: '2026-12-02T11:05:00.000Z', done: false, steps: [] },
  { id: 'seed-4', text: 'לברר עם המשפחה מה עושים ביום שישי', category: 'social', createdAt: '2026-12-02T12:30:00.000Z', done: false, steps: [] },
  { id: 'seed-5', text: 'לבדוק מסלול הליכה חדש ליד הים', category: 'leisure', createdAt: '2026-12-02T13:10:00.000Z', done: false, steps: [] },
  { id: 'seed-6', text: 'לברר מתי נפתחת ההרשמה לקורס הבא', category: 'studies', createdAt: '2026-12-02T14:00:00.000Z', done: false, steps: [] },
  { id: 'seed-7', text: 'לקבוע תור לרופא ולחדש מרשם', category: 'health', createdAt: '2026-12-02T14:20:00.000Z', done: false, steps: [] },
  { id: 'seed-8', text: 'לבדוק את חיוב הביטוח ולשלם את החשבון', category: 'finance', createdAt: '2026-12-02T14:40:00.000Z', done: false, steps: [] },
  { id: 'seed-9', text: 'להוסיף לרשימת הקניות פירות וקפה', category: 'shopping', createdAt: '2026-12-02T15:00:00.000Z', done: false, steps: [] },
  { id: 'seed-10', text: 'רעיון: לבדוק בעתיד אפשרות לפרויקט צד חדש', category: 'ideas', createdAt: '2026-12-02T15:20:00.000Z', done: false, steps: [] },
];

const STORAGE_KEY = 'calm-brain-dump-v1';
const THEME_KEY = 'calm-brain-dump-theme-v1';

function migrateStoredCategory(text, currentCategory) {
  const value = String(text || '').toLocaleLowerCase('he');
  const has = (...terms) => terms.some((term) => value.includes(term));

  // Upgrade only when the text contains a strong signal for one of the new categories.
  // Otherwise keep the existing category so older personal data is not reclassified speculatively.
  if (has('תור לרופא', 'רופא', 'רופאה', 'בדיקת דם', 'בדיקות רפואיות', 'תרופה', 'מרשם', 'כושר', 'אימון כוח', 'חדר כושר', 'תזונה', 'דיאטה', 'טיפוח', 'רופא שיניים')) return 'health';
  if (has('שכר לימוד', 'קורס', 'לימודים', 'הרצאה', 'מרצה', 'מבחן', 'בחינה', 'מטלה אקדמית', 'עבודת סמינר', 'ללמוד למבחן', 'הכשרה מקצועית', 'ספר מקצועי')) return 'studies';
  if (has('ביטוח', 'מס הכנסה', 'מע״מ', 'ארנונה', 'חשבון בנק', 'העברה בנקאית', 'לשלם חשבון', 'תשלום', 'תקציב', 'טופס', 'חוזה', 'מיסים', 'מסים', 'עמלה', 'הלוואה', 'משכנתא')) return 'finance';
  if (has('רשימת קניות', 'קניות בסופר', 'לקנות', 'קנייה', 'קניה', 'סופר', 'הזמנה אונליין', 'להזמין אונליין', 'בגדים', 'מתנה', 'ציוד לבית', 'מוצר להזמין')) return 'shopping';
  return CATEGORY_IDS.has(currentCategory) ? currentCategory : categorizeThought(value);
}

export function loadThoughts() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored !== null) {
      const parsed = JSON.parse(stored);
      if (!Array.isArray(parsed)) return [...SEED_THOUGHTS];
      return parsed.map((thought) => ({
        ...thought,
        category: migrateStoredCategory(thought?.text, thought?.category),
        steps: Array.isArray(thought?.steps) ? thought.steps : [],
      }));
    }
  } catch (error) {
    console.warn('לא ניתן לקרוא את המחשבות מהאחסון המקומי:', error);
  }
  return [...SEED_THOUGHTS];
}

export function saveThoughts(thoughts) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(thoughts));
  } catch (error) {
    console.warn('לא ניתן לשמור את המחשבות במכשיר:', error);
  }
}

export function loadTheme() {
  try {
    return window.localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme) {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch (error) {
    console.warn('לא ניתן לשמור את ערכת הצבעים:', error);
  }
}

export function loadDirectApiKey() {
  try {
    return window.sessionStorage.getItem(DIRECT_API_KEY_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveDirectApiKey(key) {
  try {
    const trimmed = key.trim();
    if (trimmed) window.sessionStorage.setItem(DIRECT_API_KEY_KEY, trimmed);
    else window.sessionStorage.removeItem(DIRECT_API_KEY_KEY);
  } catch (error) {
    console.warn('לא ניתן לשמור את מפתח ה־API בכרטיסייה:', error);
  }
}

const CATEGORY_RULES = [
  { category: 'studies', keywords: ['לימודים', 'קורס', 'הרצאה', 'מרצה', 'מבחן', 'בחינה', 'מטלה אקדמית', 'עבודת סמינר', 'ללמוד', 'שיעור', 'הכשרה', 'ספר מקצועי'] },
  { category: 'health', keywords: ['רופא', 'רופאה', 'רופא שיניים', 'תור רפואי', 'בדיקת דם', 'בדיקות', 'תרופה', 'מרשם', 'כושר', 'אימון', 'חדר כושר', 'תזונה', 'טיפוח', 'פיזיותרפיה', 'חיסון'] },
  { category: 'finance', keywords: ['בנק', 'העברה בנקאית', 'חשבון בנק', 'לשלם', 'תשלום', 'ביטוח', 'מס הכנסה', 'מיסים', 'מסים', 'ארנונה', 'תקציב', 'טופס', 'חוזה', 'עמלה', 'הלוואה', 'משכנתא', 'חיוב'] },
  { category: 'shopping', keywords: ['רשימת קניות', 'קניות בסופר', 'סופר', 'לקנות', 'קנייה', 'קניה', 'להזמין אונליין', 'הזמנה אונליין', 'בגדים', 'מתנה', 'ציוד לבית', 'קניות'] },
  { category: 'relationship', keywords: ['דייט', 'בן זוג', 'בת זוג', 'זוגיות', 'רוני', 'אהוב', 'אהובה', 'יום נישואין', 'יום שנה', 'בילוי זוגי', 'ערב ביחד', 'חופשה ביחד'] },
  { category: 'social', keywords: ['חברים', 'משפחה', 'אמא', 'אבא', 'אחות', 'אח', 'אחים', 'הורים', 'סבתא', 'סבא', 'יום הולדת', 'חבר', 'חברה', 'שישי אצל', 'אירוח', 'חתונה', 'מפגש', 'להיפגש'] },
  { category: 'home', keywords: ['כלים', 'כביסה', 'לכבס', 'ניקיון', 'לנקות', 'לשטוף', 'מטבח', 'מקרר', 'מדיח', 'בית', 'דירה', 'שואב', 'מצעים', 'מגבות', 'להוריד זבל', 'זבל', 'תיקון', 'אינסטלטור', 'ארון', 'לסדר', 'ברז', 'מטפטף', 'נזילה', 'בישול', 'לבשל', 'רכב', 'טסט לרכב', 'מוסך'] },
  { category: 'work', keywords: ['מייל עבודה', 'מייל ללקוח', 'לקוח', 'לקוחות', 'קולגה', 'צוות', 'מנהלת', 'מנהל', 'בוס', 'משרד', 'פרויקט מקצועי', 'פרויקט בעבודה', 'ישיבת צוות', 'דדליין', 'קידום', 'קריירה', 'עבודה', 'עובד', 'עובדים'] },
  { category: 'leisure', keywords: ['סרט', 'סדרה', 'ספר', 'לקרוא', 'טיול', 'ים', 'חופשה', 'מוזיקה', 'גיטרה', 'תחביב', 'משחק', 'מוזיאון', 'הופעה', 'פנאי', 'מתכון', 'צילום', 'נגרות', 'מסלול הליכה'] },
  { category: 'ideas', keywords: ['רעיון', 'אולי בעתיד', 'לחשוב על', 'לחקור בעתיד', 'יוזמה', 'השראה'] },
];

export function categorizeThought(text) {
  const normalized = String(text || '').toLocaleLowerCase('he').replace(/[״“”]/g, '"');
  const scores = CATEGORY_RULES.map(({ category, keywords }) => ({
    category,
    score: keywords.reduce((sum, keyword) => sum + (normalized.includes(keyword) ? (keyword.includes(' ') ? 2 : 1) : 0), 0),
  }));
  const best = scores.sort((a, b) => b.score - a.score)[0];
  return best && best.score > 0 ? best.category : 'ideas';
}

const ACTION_VERBS = [
  'לשלוח', 'להתקשר', 'לקנות', 'לקבוע', 'לבדוק', 'להכין', 'לסיים', 'לכתוב', 'לפתוח',
  'להזמין', 'לשלם', 'לאסוף', 'לברר', 'לחדש', 'לנקות', 'לכבס', 'להחזיר', 'לקרוא',
  'ללמוד', 'להגיש', 'לעדכן', 'לענות', 'לצלם', 'לערוך', 'להעלות', 'להוריד', 'לסדר',
  'לארגן', 'להיפגש', 'להפעיל', 'להעביר', 'לתאם', 'להדפיס', 'לחתום', 'למלא', 'להתחיל',
  'להמשיך', 'להזכיר', 'לברך', 'לצפות', 'להירשם', 'לקחת', 'למסור', 'להביא', 'לבקש',
  'לארוז', 'להתקין', 'לתקן',
];

export function splitThoughts(input) {
  const text = input.replace(/\s+/g, ' ').trim();
  if (!text) return [];
  const verbs = ACTION_VERBS.join('|');
  const explicitConnectors = /\s+(?:וגם|גם|ואז|ולאחר מכן|לאחר מכן|ובנוסף|בנוסף לכך|בנוסף|וכן)\s+/gi;
  const verbConnector = new RegExp(`\\s+(?=ו(?:${verbs})(?=\\s|$))`, 'gi');
  const chunks = text
    .split(explicitConnectors)
    .flatMap((part) => part.split(verbConnector))
    .map((part) => part.replace(/^[,;.!?\s]+|[,;.!?\s]+$/g, '').replace(/^ו(?=ל)/, '').trim())
    .filter((part) => part.length > 1);
  return chunks.length ? chunks : [text];
}

export function localBreakdownProvider(task) {
  const normalized = task.toLocaleLowerCase('he');
  if (/מייל|אימייל|דוא.?ל|הודעה/.test(normalized)) return ['לפתוח את תיבת ההודעות ולמצוא את הנמען', 'לכתוב שורת נושא או משפט פתיחה', 'לנסח ולשלוח את ההודעה'];
  if (/להתקשר|טלפון|שיחה/.test(normalized)) return ['למצוא את מספר הטלפון או את איש הקשר', 'לרשום במשפט אחד מה חשוב לומר', 'להתקשר ולסכם את הצעד הבא'];
  if (/לקנות|קניות|סופר|להזמין/.test(normalized)) return ['לכתוב בדיוק מה צריך לקנות או להזמין', 'לבדוק איפה הכי נוח להשיג את זה', 'להוסיף לרשימה או לבצע את ההזמנה'];
  if (/לנקות|לסדר|כביסה|כלים|בית|דירה|ברז|נזילה/.test(normalized)) return ['לבחור אזור קטן אחד ולהכין את מה שצריך', 'להקדיש לו חמש דקות בלבד', 'לעצור, לבדוק מה השתנה ולהחליט אם ממשיכים'];
  if (/מצגת|מסמך|עבודה|פרויקט|מטלה|לימוד|ללמוד|להגיש/.test(normalized)) return ['לפתוח את הקובץ או את חומרי העבודה', 'לכתוב כותרת ולרשום את הדבר הראשון שחסר', 'להשלים מקטע אחד קטן לפני שממשיכים'];
  return ['להכין את מה שצריך ולהניח אותו מולך', 'להתחיל בגרסה הקטנה ביותר של המשימה', 'לבדוק מה הצעד הבא — בלי לפתור הכול עכשיו'];
}

async function requestAI(payload) {
  const directKey = loadDirectApiKey();
  const response = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      operation: payload.operation,
      text: payload.text,
      ...(directKey ? { apiKey: directKey } : {}),
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `שירות ה־AI אינו זמין (${response.status})`);
  return data;
}

export async function organizeThoughtsWithAI(input) {
  const text = input.replace(/\s+/g, ' ').trim();
  if (!text) return { items: [], aiUsed: false };
  try {
    const result = await requestAI({
      operation: 'organize',
      text,
    });
    const rawItems = Array.isArray(result.items) ? result.items : [];
    const items = rawItems
      .map((item) => ({
        text: typeof item.text === 'string' ? item.text.trim() : '',
        category: CATEGORY_IDS.has(item.category) ? item.category : null,
      }))
      .filter((item) => item.text.length > 1)
      .slice(0, 15);
    if (!items.length) throw new Error('מודל ה־AI לא החזיר פריטי מחשבה תקינים');
    if (items.some((item) => !item.category)) throw new Error('מודל ה־AI החזיר קטגוריה לא מוכרת. המחשבה לא נשמרה כדי למנוע סיווג שגוי.');
    return { items, aiUsed: true };
  } catch (error) {
    console.error('סיווג AI נכשל:', error);
    throw new Error(`לא ניתן לסווג באמצעות AI: ${error.message}`);
  }
}

export async function generateMicroSteps(task) {
  try {
    const result = await requestAI({
      operation: 'breakdown',
      text: task,
      systemPrompt: 'אתה עוזר לפרק משימות בעברית. צור בדיוק 3 צעדים קצרים, מעשיים וברורים שמאפשרים להתחיל בלי עומס. כל צעד צריך להתחיל בפעולה פשוטה. החזר JSON בלבד במבנה {"steps":["...","...","..."]}.',
      userPrompt: `פרק את המשימה: ${task}`,
    });
    const steps = Array.isArray(result.steps) ? result.steps.filter((step) => typeof step === 'string' && step.trim()).slice(0, 3) : [];
    if (steps.length) {
      return steps.map((label, index) => ({ id: `${Date.now()}-${index}`, label: label.trim(), done: false }));
    }
  } catch (error) {
    console.warn('פירוק AI לא הצליח; נעשה שימוש בתבנית מקומית:', error);
  }
  return localBreakdownProvider(task).map((label, index) => ({ id: `${Date.now()}-${index}`, label, done: false }));
}

export function makeThought(text, category = categorizeThought(text)) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    text,
    category: CATEGORY_IDS.has(category) ? category : categorizeThought(text),
    createdAt: new Date().toISOString(),
    done: false,
    steps: [],
  };
}
