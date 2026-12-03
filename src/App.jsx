import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, Reorder, motion, useDragControls } from 'framer-motion';
import {
  Archive,
  ArrowDownUp,
  ArrowLeft,
  Check,
  CheckCheck,
  ChevronDown,
  Clock3,
  GripVertical,
  ListChecks,
  KeyRound,
  Mic,
  MicOff,
  Moon,
  Eye,
  EyeOff,
  Settings as SettingsIcon,
  Plus,
  RotateCcw,
  Sparkles,
  Sun,
  WandSparkles,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  FILTERS,
  generateMicroSteps,
  loadTheme,
  loadThoughts,
  loadDirectApiKey,
  saveDirectApiKey,
  makeThought,
  organizeThoughtsWithAI,
  saveTheme,
  saveThoughts,
} from './domain';

const SPRING = { type: 'spring', stiffness: 350, damping: 25 };

const CATEGORY_STYLES = {
  work: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/55 dark:text-blue-200 dark:border-blue-900',
  studies: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/55 dark:text-indigo-200 dark:border-indigo-900',
  health: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/55 dark:text-rose-200 dark:border-rose-900',
  finance: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/70 dark:text-slate-200 dark:border-slate-700',
  home: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/55 dark:text-emerald-200 dark:border-emerald-900',
  shopping: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/55 dark:text-orange-200 dark:border-orange-900',
  relationship: 'bg-pink-50 text-pink-700 border-pink-200 dark:bg-pink-950/55 dark:text-pink-200 dark:border-pink-900',
  social: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/55 dark:text-amber-200 dark:border-amber-900',
  leisure: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/55 dark:text-teal-200 dark:border-teal-900',
  ideas: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/55 dark:text-purple-200 dark:border-purple-900',
};

function getCategory(id) {
  return CATEGORIES.find((category) => category.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
}

function formatTime(value) {
  try {
    return new Intl.DateTimeFormat('he-IL', { hour: '2-digit', minute: '2-digit' }).format(new Date(value));
  } catch {
    return '';
  }
}

function Waveform() {
  return (
    <div className="waveform" aria-label="ההקלטה פעילה" role="img">
      {Array.from({ length: 17 }, (_, index) => (
        <motion.span
          key={index}
          animate={{ scaleY: [0.28, 0.6 + ((index * 7) % 5) / 5, 0.35, 0.9, 0.28] }}
          transition={{ duration: 0.82 + (index % 4) * 0.13, repeat: Infinity, delay: index * 0.035, ease: 'easeInOut' }}
        />
      ))}
    </div>
  );
}

function SettingsDialog({ open, onClose }) {
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [serverConfigured, setServerConfigured] = useState(null);
  const [testState, setTestState] = useState({ status: 'idle', message: '' });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    setApiKey(loadDirectApiKey());
    setSaved(false);
    setTestState({ status: 'idle', message: '' });
    let cancelled = false;
    fetch('/api/health')
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('לא זמין')))
      .then((data) => { if (!cancelled) setServerConfigured(Boolean(data.aiConfigured)); })
      .catch(() => { if (!cancelled) setServerConfigured(false); });
    const onKeyDown = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const saveKey = () => {
    saveDirectApiKey(apiKey);
    setSaved(true);
    setTestState({ status: 'idle', message: '' });
  };

  const testConnection = async () => {
    setTestState({ status: 'loading', message: 'בודק מול Gemini…' });
    try {
      const response = await fetch('/api/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(apiKey.trim() ? { apiKey: apiKey.trim() } : {}) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) throw new Error(data.error || 'בדיקת החיבור נכשלה');
      setTestState({ status: 'success', message: `החיבור ל־${data.provider || 'Gemini'} אומת בהצלחה מול ${data.model}.` });
    } catch (error) { setTestState({ status: 'error', message: error.message }); }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="settings-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
        >
          <motion.section
            className="settings-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-title"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={SPRING}
          >
            <div className="settings-heading">
              <div className="settings-heading-icon"><SettingsIcon size={19} /></div>
              <div>
                <h2 id="settings-title">הגדרות AI</h2>
                <p>סיווג, פיצול ופירוק משימות לפי ההקשר</p>
              </div>
              <button className="settings-close" type="button" onClick={onClose} aria-label="סגירה"><X size={18} /></button>
            </div>

            <div className="ai-status-row">
              <span className={`ai-status-dot ${testState.status === 'success' ? 'connected' : ''}`} />
              <div>
                <strong>{apiKey.trim() ? 'מפתח אישי מוגדר בכרטיסייה' : serverConfigured === null ? 'בודק הגדרות שרת…' : serverConfigured ? 'מפתח שרת נמצא · טרם אומת' : 'לא זוהה מפתח AI'}</strong>
                <p>{apiKey.trim() ? 'בקשות AI יועברו לשרת האפליקציה עם המפתח האישי שלך. יש לבצע בדיקת חיבור.' : serverConfigured ? 'נמצא ערך GEMINI_API_KEY ב־.env. עדיין לא נבדק אם המפתח תקף או שהמודל זמין.' : 'אפשר להגדיר מפתח בשרת או להזין מפתח אישי כאן.'}</p>
              </div>
            </div>

            <label className="settings-field-label" htmlFor="gemini-key">מפתח Gemini אישי (אופציונלי)</label>
            <div className="api-key-input-wrap">
              <KeyRound size={17} />
              <input
                id="gemini-key"
                type={showKey ? 'text' : 'password'}
                autoComplete="off"
                spellCheck="false"
                dir="ltr"
                value={apiKey}
                onChange={(event) => { setApiKey(event.target.value); setSaved(false); }}
                placeholder="מפתח Gemini"
              />
              <button type="button" onClick={() => setShowKey((visible) => !visible)} aria-label={showKey ? 'הסתרת מפתח' : 'הצגת מפתח'}>
                {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <p className="settings-help">המפתח נשמר ב־sessionStorage של הכרטיסייה ונמחק בסגירתה. הוא מועבר לשרת האפליקציה בכל בקשת AI ואינו נשלח בחבילת הקוד; עם זאת, הוא נגיש בכרטיסייה ובכלי הפיתוח של הדפדפן.</p>
            <div className="settings-warning">
              <strong>לשימוש קבוע ומאובטח יותר:</strong> הגדירו <code>GEMINI_API_KEY</code> בקובץ <code>.env</code> בצד השרת. כך אין צורך לשמור או להעביר מפתח מהדפדפן.
            </div>
            <button className="settings-save" type="button" onClick={testConnection} disabled={testState.status === 'loading'}>{testState.status === 'loading' ? 'בודק חיבור…' : 'בדיקת חיבור אמיתית ל־Gemini'}</button>
            {testState.message && <p className="settings-saved" role="status">{testState.message}</p>}
            <div className="settings-actions">
              <button className="settings-save" type="button" onClick={saveKey}>שמירת מפתח בכרטיסייה</button>
              <button className="settings-clear" type="button" onClick={() => { setApiKey(''); saveDirectApiKey(''); setSaved(true); }}>ניקוי</button>
            </div>
            {saved && <p className="settings-saved" role="status">ההגדרה עודכנה. בקשות AI חדשות ישתמשו בה.</p>}
            <p className="settings-footnote">סיווג מחשבות מחייב תשובת AI תקינה. אם החיבור נכשל, המחשבה לא תישמר בסיווג חלופי שקט והטקסט יישאר בשדה הקלט.</p>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function SparkleBurst() {
  return (
    <div className="sparkle-burst" aria-hidden="true">
      {Array.from({ length: 8 }, (_, index) => {
        const angle = (Math.PI * 2 * index) / 8;
        const distance = 22 + (index % 3) * 9;
        return (
          <motion.span
            key={index}
            initial={{ opacity: 0, x: 0, y: 0, scale: 0.4, rotate: 0 }}
            animate={{
              opacity: [0, 1, 0],
              x: Math.cos(angle) * distance,
              y: Math.sin(angle) * distance,
              scale: [0.4, 1, 0.2],
              rotate: 80,
            }}
            transition={{ duration: 0.62, ease: 'easeOut' }}
          >
            {index % 2 === 0 ? '✦' : '·'}
          </motion.span>
        );
      })}
    </div>
  );
}

function CategoryPicker({ value, onChange, onClose }) {
  return (
    <motion.div
      className="category-menu"
      initial={{ opacity: 0, y: -5, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -4, scale: 0.96 }}
      transition={{ duration: 0.16 }}
      role="menu"
      aria-label="בחירת קטגוריה"
    >
      {CATEGORIES.map((category) => (
        <button
          className={`category-option ${value === category.id ? 'selected' : ''}`}
          key={category.id}
          type="button"
          role="menuitemradio"
          aria-checked={value === category.id}
          onClick={() => {
            onChange(category.id);
            onClose();
          }}
        >
          <span className="category-option-emoji">{category.emoji}</span>
          <span>{category.label}</span>
          {value === category.id && <Check size={15} aria-hidden="true" />}
        </button>
      ))}
    </motion.div>
  );
}

function ThoughtCard({
  thought,
  onComplete,
  onDelete,
  onCategoryChange,
  onToggleStep,
  onGenerateSteps,
  onRestore,
  celebrating,
  busySteps,
}) {
  const controls = useDragControls();
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [stepsOpen, setStepsOpen] = useState(false);
  const category = getCategory(thought.category);
  const completedSteps = thought.steps?.filter((step) => step.done).length ?? 0;

  return (
    <Reorder.Item
      as="article"
      value={thought}
      id={thought.id}
      dragListener={false}
      dragControls={controls}
      layout
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: celebrating ? 1.025 : 1 }}
      exit={{ opacity: 0, y: -9, scale: 0.96, transition: { duration: 0.2 } }}
      transition={SPRING}
      className={`thought-card ${thought.done ? 'thought-card-done' : ''} ${celebrating ? 'is-celebrating' : ''}`}
      whileDrag={{ scale: 1.025, boxShadow: '0 18px 48px rgba(31, 41, 55, 0.16)', zIndex: 20 }}
    >
      <div className="card-main">
        <button
          className={`complete-button ${thought.done ? 'completed' : ''}`}
          type="button"
          aria-label={thought.done ? 'החזרה לרשימה הפעילה' : 'סימון המחשבה כהושלמה'}
          onClick={() => (thought.done ? onRestore(thought.id) : onComplete(thought.id))}
        >
          {thought.done ? <Check size={17} strokeWidth={2.7} /> : <span />}
        </button>
        <div className="thought-content">
          <p className={`thought-text ${thought.done ? 'line-through' : ''}`}>{thought.text}</p>
          <div className="card-meta">
            <div className="category-anchor">
              <button
                className={`category-tag ${CATEGORY_STYLES[thought.category]}`}
                type="button"
                aria-expanded={categoryOpen}
                aria-label={`קטגוריה: ${category.label}. לחצו לשינוי`}
                onClick={() => setCategoryOpen((open) => !open)}
              >
                <span>{category.emoji}</span>
                <span>{category.label}</span>
                <ChevronDown size={12} />
              </button>
              <AnimatePresence>
                {categoryOpen && (
                  <CategoryPicker
                    value={thought.category}
                    onChange={(nextCategory) => onCategoryChange(thought.id, nextCategory)}
                    onClose={() => setCategoryOpen(false)}
                  />
                )}
              </AnimatePresence>
            </div>
            <span className="time-label"><Clock3 size={12} /> {formatTime(thought.createdAt)}</span>
            {thought.steps?.length > 0 && (
              <button className="steps-summary" type="button" onClick={() => setStepsOpen((open) => !open)}>
                <ListChecks size={13} /> {completedSteps}/{thought.steps.length}
              </button>
            )}
          </div>
          <AnimatePresence initial={false}>
            {stepsOpen && thought.steps?.length > 0 && (
              <motion.div
                className="micro-steps"
                initial={{ height: 0, opacity: 0, y: -4 }}
                animate={{ height: 'auto', opacity: 1, y: 0 }}
                exit={{ height: 0, opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
              >
                {thought.steps.map((step) => (
                  <label className={`micro-step ${step.done ? 'step-done' : ''}`} key={step.id}>
                    <input type="checkbox" checked={step.done} onChange={() => onToggleStep(thought.id, step.id)} />
                    <span className="custom-check"><Check size={11} /></span>
                    <span>{step.label}</span>
                  </label>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="card-actions">
          {!thought.done && (
            <button
              className={`icon-action magic-action ${busySteps ? 'loading' : ''}`}
              type="button"
              title="פירוק לצעדים קטנים"
              aria-label="פירוק לצעדים קטנים"
              disabled={busySteps}
              onClick={() => {
                if (thought.steps?.length) setStepsOpen((open) => !open);
                else {
                  onGenerateSteps(thought.id);
                  setStepsOpen(true);
                }
              }}
            >
              <WandSparkles size={17} />
            </button>
          )}
          {!thought.done && (
            <button
              className="icon-action drag-handle"
              type="button"
              title="גרירה לשינוי הסדר"
              aria-label="גרירה לשינוי הסדר"
              onPointerDown={(event) => controls.start(event)}
            >
              <GripVertical size={18} />
            </button>
          )}
          <button
            className="icon-action delete-action"
            type="button"
            title="מחיקת מחשבה"
            aria-label="מחיקת מחשבה"
            onClick={() => onDelete(thought.id)}
          >
            <X size={16} />
          </button>
        </div>
      </div>
      {celebrating && <SparkleBurst />}
      {busySteps && <span className="card-loading-line" aria-label="מכין צעדים" />}
    </Reorder.Item>
  );
}

function FocusOverlay({ thought, onFinish, onSkip, onClose, remaining }) {
  if (!thought) return null;
  const category = getCategory(thought.category);
  return (
    <motion.div
      className="focus-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="focus-title"
    >
      <div className="focus-topline">
        <div className="focus-mark"><Sparkles size={17} /> מרחב מיקוד</div>
        <button className="focus-close" type="button" onClick={onClose} aria-label="סגירת מצב מיקוד"><X size={20} /></button>
      </div>
      <div className="focus-center">
        <motion.div
          key={thought.id}
          className="focus-card"
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={SPRING}
        >
          <span className={`focus-category ${CATEGORY_STYLES[thought.category]}`}>{category.emoji} {category.label}</span>
          <p className="focus-eyebrow">הדבר הבא שלך</p>
          <h1 id="focus-title">{thought.text}</h1>
          <p className="focus-soft-hint">רק הדבר הזה. כל השאר יכול לחכות.</p>
          <div className="focus-actions">
            <button className="focus-done-button" type="button" onClick={() => onFinish(thought.id)}>
              <CheckCheck size={19} /> סיימתי!
            </button>
            <button className="focus-skip-button" type="button" onClick={onSkip}>
              דלג לבא <ArrowLeft size={16} />
            </button>
          </div>
        </motion.div>
        <div className="focus-progress" aria-label={`${remaining} משימות פתוחות`}>
          <span>{remaining} {remaining === 1 ? 'מחשבה' : 'מחשבות'} ברשימה</span>
          <div className="focus-dots"><i /><i /><i /></div>
        </div>
      </div>
      <p className="focus-footer-note">התקדמות קטנה היא עדיין התקדמות.</p>
    </motion.div>
  );
}

export default function App() {
  const [thoughts, setThoughts] = useState(loadThoughts);
  const [theme, setTheme] = useState(loadTheme);
  const [filter, setFilter] = useState('all');
  const [showCompleted, setShowCompleted] = useState(false);
  const [draft, setDraft] = useState('');
  const [recording, setRecording] = useState(false);
  const [organizing, setOrganizing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [focusIndex, setFocusIndex] = useState(0);
  const [celebratingId, setCelebratingId] = useState(null);
  const [busyStepIds, setBusyStepIds] = useState([]);
  const [toast, setToast] = useState('');
  const recognitionRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const spaceTimerRef = useRef(null);
  const spaceStartedRef = useRef(false);
  const toastTimerRef = useRef(null);
  const draftRef = useRef(null);
  const transcriptRef = useRef('');
  const interimTranscriptRef = useRef('');
  const finalizingRecordingRef = useRef(false);

  useEffect(() => saveThoughts(thoughts), [thoughts]);
  useEffect(() => saveTheme(theme), [theme]);
  useEffect(() => () => {
    recognitionRef.current?.stop?.();
    window.clearTimeout(silenceTimerRef.current);
    window.clearTimeout(spaceTimerRef.current);
    window.clearTimeout(toastTimerRef.current);
  }, []);

  const notify = useCallback((message) => {
    setToast(message);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2600);
  }, []);

  const activeThoughts = useMemo(() => thoughts.filter((thought) => !thought.done), [thoughts]);
  const completedThoughts = useMemo(() => thoughts.filter((thought) => thought.done), [thoughts]);
  const visibleThoughts = useMemo(() => {
    const source = showCompleted ? completedThoughts : activeThoughts;
    return filter === 'all' ? source : source.filter((thought) => thought.category === filter);
  }, [activeThoughts, completedThoughts, filter, showCompleted]);
  const currentFocus = activeThoughts[focusIndex] ?? null;

  const addThoughts = useCallback(async (rawText) => {
    const normalized = rawText.replace(/\s+/g, ' ').trim();
    if (!normalized) return;
    setDraft('');
    setShowCompleted(false);
    setFilter('all');
    setOrganizing(true);
    setToast('מסדר את המחשבה…');
    try {
      const result = await organizeThoughtsWithAI(normalized);
      const additions = result.items.map((item) => makeThought(item.text, item.category));
      setThoughts((current) => [...additions, ...current]);
      if (additions.length > 1) {
        notify(result.aiUsed ? `ה־AI פיצל וסיווג ${additions.length} מחשבות` : `פיצלתי ל־${additions.length} מחשבות · סיווג מקומי`);
      } else {
        notify(result.aiUsed ? 'המחשבה נשמרה וסווגה בעזרת AI' : 'המחשבה נשמרה בסיווג מקומי');
      }
    } catch (error) {
      notify(error.message || 'לא ניתן לסווג את המחשבה. בדוק את חיבור ה־AI ונסה שוב.');
      setDraft(normalized);
    } finally {
      setOrganizing(false);
      draftRef.current?.focus();
    }
  }, [notify]);

  const handleSubmit = (event) => {
    event?.preventDefault?.();
    addThoughts(draft);
  };

  const completeThought = useCallback((id) => {
    setCelebratingId(id);
    window.setTimeout(() => {
      setThoughts((current) => current.map((thought) => thought.id === id
        ? { ...thought, done: true, completedAt: new Date().toISOString() }
        : thought));
      setCelebratingId(null);
      notify('כל הכבוד. עוד דבר אחד ירד מהראש.');
    }, 560);
  }, [notify]);

  const deleteThought = (id) => {
    setThoughts((current) => current.filter((thought) => thought.id !== id));
    notify('המחשבה נמחקה');
  };

  const restoreThought = (id) => {
    setThoughts((current) => current.map((thought) => thought.id === id
      ? { ...thought, done: false, completedAt: undefined }
      : thought));
    setShowCompleted(false);
    notify('המחשבה חזרה לרשימה');
  };

  const changeCategory = (id, category) => {
    setThoughts((current) => current.map((thought) => thought.id === id ? { ...thought, category } : thought));
  };

  const toggleStep = (thoughtId, stepId) => {
    setThoughts((current) => current.map((thought) => thought.id === thoughtId
      ? { ...thought, steps: thought.steps.map((step) => step.id === stepId ? { ...step, done: !step.done } : step) }
      : thought));
  };

  const createSteps = async (id) => {
    const thought = thoughts.find((item) => item.id === id);
    if (!thought) return;
    setBusyStepIds((current) => [...current, id]);
    try {
      const steps = await generateMicroSteps(thought.text);
      setThoughts((current) => current.map((item) => item.id === id ? { ...item, steps } : item));
    } catch {
      notify('לא הצלחתי להכין צעדים כרגע');
    } finally {
      setBusyStepIds((current) => current.filter((value) => value !== id));
    }
  };

  const reorderVisible = (nextVisible) => {
    const visibleIds = new Set(nextVisible.map((thought) => thought.id));
    let nextIndex = 0;
    setThoughts((current) => current.map((thought) => visibleIds.has(thought.id) ? nextVisible[nextIndex++] : thought));
  };

  const finishSpeechRecording = useCallback((stopNative = true) => {
    if (finalizingRecordingRef.current) return;
    finalizingRecordingRef.current = true;
    window.clearTimeout(silenceTimerRef.current);
    const capturedText = [transcriptRef.current, interimTranscriptRef.current]
      .map((part) => part.trim())
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (stopNative && recognition) {
      recognition.onend = null;
      try { recognition.stop(); } catch { /* The browser may already have stopped recognition. */ }
    }
    setRecording(false);
    setToast('');
    transcriptRef.current = '';
    interimTranscriptRef.current = '';
    if (capturedText) {
      void addThoughts(capturedText);
    } else {
      setDraft('');
      notify('לא זיהיתי מילים בהקלטה. אפשר לנסות שוב.');
    }
  }, [addThoughts, notify]);

  const scheduleSilenceSubmit = useCallback(() => {
    window.clearTimeout(silenceTimerRef.current);
    const hasRecognizedSpeech = Boolean(transcriptRef.current.trim() || interimTranscriptRef.current.trim());
    if (!hasRecognizedSpeech) return;
    silenceTimerRef.current = window.setTimeout(() => finishSpeechRecording(true), 1500);
  }, [finishSpeechRecording]);

  const startSpeechRecognition = useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      notify('הדפדפן הזה אינו תומך בזיהוי דיבור בעברית. נסו Safari מעודכן או דפדפן נתמך.');
      return false;
    }
    if (recording) return false;
    try {
      transcriptRef.current = '';
      interimTranscriptRef.current = '';
      finalizingRecordingRef.current = false;
      window.clearTimeout(silenceTimerRef.current);
      setDraft('');
      const recognition = new SpeechRecognition();
      recognition.lang = 'he-IL';
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        let finalText = '';
        let interimText = '';
        for (let index = event.resultIndex; index < event.results.length; index += 1) {
          const transcript = event.results[index][0]?.transcript?.trim() ?? '';
          if (event.results[index].isFinal && transcript) finalText += `${transcript} `;
          else if (transcript) interimText += `${transcript} `;
        }
        if (finalText.trim()) {
          transcriptRef.current = `${transcriptRef.current} ${finalText}`.replace(/\s+/g, ' ').trim();
          interimTranscriptRef.current = '';
        }
        if (interimText.trim()) interimTranscriptRef.current = interimText.trim();
        const preview = [transcriptRef.current, interimTranscriptRef.current].filter(Boolean).join(' ');
        setDraft(preview);
        if (preview) {
          setToast('מקשיב… יישלח אוטומטית אחרי 1.5 שניות של שקט');
          scheduleSilenceSubmit();
        }
      };
      recognition.onspeechend = scheduleSilenceSubmit;
      recognition.onerror = (event) => {
        if (finalizingRecordingRef.current) return;
        window.clearTimeout(silenceTimerRef.current);
        recognitionRef.current = null;
        setRecording(false);
        setToast('');
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          notify('נדרשת הרשאת מיקרופון. פתחו את האתר ב־HTTPS ואשרו גישה למיקרופון.');
        } else if (event.error === 'no-speech') {
          notify('לא זוהה דיבור. אפשר לנסות שוב.');
        } else if (event.error !== 'aborted') {
          notify('ההקלטה נעצרה. אפשר לנסות שוב.');
        }
        finalizingRecordingRef.current = true;
      };
      recognition.onend = () => {
        recognitionRef.current = null;
        if (!finalizingRecordingRef.current) finishSpeechRecording(false);
      };
      recognitionRef.current = recognition;
      recognition.start();
      setRecording(true);
      setToast('מקשיב… דברו בעברית');
      return true;
    } catch {
      setRecording(false);
      notify('לא ניתן להתחיל הקלטה כרגע. בדקו הרשאות מיקרופון וחיבור HTTPS.');
      return false;
    }
  }, [finishSpeechRecording, notify, recording, scheduleSilenceSubmit]);

  const handleMicClick = () => {
    if (recording) finishSpeechRecording(true);
    else startSpeechRecognition();
  };

  useEffect(() => {
    const isTypingTarget = (target) => {
      if (!target) return false;
      const tag = target.tagName?.toLowerCase();
      return ['input', 'textarea', 'select'].includes(tag) || target.isContentEditable;
    };
    const onKeyDown = (event) => {
      if (event.code !== 'Space' || event.repeat || isTypingTarget(event.target) || focusMode) return;
      event.preventDefault();
      spaceTimerRef.current = window.setTimeout(() => {
        if (!recording) {
          spaceStartedRef.current = startSpeechRecognition();
        }
      }, 420);
    };
    const onKeyUp = (event) => {
      if (event.code === 'Space') {
        window.clearTimeout(spaceTimerRef.current);
        if (spaceStartedRef.current) {
          spaceStartedRef.current = false;
          finishSpeechRecording(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [recording, focusMode, finishSpeechRecording, startSpeechRecognition]);

  const startFocus = () => {
    if (activeThoughts.length === 0) {
      notify('הרשימה ריקה. אפשר להוסיף מחשבה חדשה.');
      return;
    }
    setFocusIndex(0);
    setFocusMode(true);
  };

  const finishFocusThought = (id) => {
    completeThought(id);
    // Keep the same index: once the completed item leaves the active list,
    // the next thought naturally moves into its place.
    if (focusIndex >= activeThoughts.length - 1) {
      window.setTimeout(() => setFocusMode(false), 650);
    }
  };

  const skipFocusThought = () => {
    if (focusIndex >= activeThoughts.length - 1) setFocusIndex(0);
    else setFocusIndex((current) => current + 1);
  };

  const switchTheme = () => setTheme((current) => current === 'light' ? 'dark' : 'light');
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  return (
    <MotionConfig reducedMotion="user">
    <div className={theme === 'dark' ? 'dark' : ''} dir="rtl">
      <div className="app-shell">
        <div className="ambient ambient-one" aria-hidden="true" />
        <div className="ambient ambient-two" aria-hidden="true" />
        <main className="app-container">
          <header className="app-header">
            <div className="brand-lockup">
              <img className="brand-logo" src="/brand-logo.webp" alt="עליי!" />
              <div>
                <p className="brand-overline">מרחב אישי ושקט</p>
                <h1>מרחב למחשבות</h1>
              </div>
            </div>
            <div className="header-actions">
              <button className="focus-mode-button" type="button" onClick={startFocus}>
                <Sparkles size={16} /> <span>מצב מיקוד</span>
              </button>
              <button className="theme-button" type="button" onClick={() => setSettingsOpen(true)} aria-label="הגדרות AI">
                <SettingsIcon size={17} />
              </button>
              <button className="theme-button" type="button" onClick={switchTheme} aria-label={theme === 'light' ? 'מעבר למצב כהה' : 'מעבר למצב בהיר'}>
                {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
              </button>
            </div>
          </header>

          <section className="welcome-section">
            <div>
              <p className="welcome-kicker">אפשר להניח כאן הכול</p>
              <h2>מה עובר לך בראש?</h2>
              <p className="welcome-subtitle">לא צריך לסדר, לתעדף או לזכור. פשוט להוציא החוצה.</p>
            </div>
            <div className="thought-counter" aria-label={`${activeThoughts.length} מחשבות פתוחות`}>
              <span className="counter-number">{activeThoughts.length}</span>
              <span className="counter-caption">מחשבות פתוחות</span>
            </div>
          </section>

          <section className="capture-panel" aria-label="הוספת מחשבה">
            <form onSubmit={handleSubmit}>
              <div className="capture-input-wrap">
                <Plus className="capture-plus" size={20} aria-hidden="true" />
                <input
                  ref={draftRef}
                  className="capture-input"
                  type="text"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="משהו שחשוב לי לזכור…"
                  aria-label="כתיבת מחשבה חדשה"
                  autoComplete="off"
                />
                <button className={`capture-submit ${organizing ? 'is-organizing' : ''}`} type="submit" disabled={!draft.trim() || organizing} aria-label={organizing ? 'מעבד מחשבה' : 'הוספת מחשבה'}>
                  <ArrowLeft size={17} />
                </button>
              </div>
              <div className="capture-footer">
                <span className="capture-hint">Enter להוספה · אפשר לכתוב כמה דברים במשפט אחד</span>
                <div className="capture-mic-control">
                  {recording && <Waveform />}
                  <motion.button
                    className={`capture-mic-button ${recording ? 'recording' : ''}`}
                    type="button"
                    onClick={handleMicClick}
                    whileTap={{ scale: 0.94 }}
                    aria-label={recording ? 'עצירת הקלטה ושליחת המחשבה' : 'הקלטת מחשבה קולית'}
                    aria-pressed={recording}
                  >
                    {recording ? <MicOff size={17} /> : <Mic size={17} />}
                    <span>{recording ? 'מקשיב…' : 'הקלטה קולית'}</span>
                  </motion.button>
                </div>
              </div>
            </form>
          </section>

          <section className="list-section" aria-label="רשימת המחשבות">
            <div className="list-heading-row">
              <div>
                <h2>{showCompleted ? 'הדברים שכבר עשית' : 'המחשבות שלך'}</h2>
                <p>{showCompleted ? 'אפשר להחזיר כל דבר לרשימה הפעילה.' : 'דבר אחד בכל פעם. בקצב שלך.'}</p>
              </div>
              <button
                className={`archive-toggle ${showCompleted ? 'active' : ''}`}
                type="button"
                onClick={() => setShowCompleted((current) => !current)}
              >
                {showCompleted ? <RotateCcw size={15} /> : <Archive size={15} />}
                <span>{showCompleted ? 'לרשימה הפעילה' : 'הושלמו'}</span>
                <span className="archive-count">{completedThoughts.length}</span>
              </button>
            </div>

            <div className="filter-row" role="tablist" aria-label="סינון לפי קטגוריה">
              {FILTERS.map((item) => (
                <button
                  key={item.id}
                  className={`filter-pill ${filter === item.id ? 'active' : ''}`}
                  type="button"
                  role="tab"
                  aria-selected={filter === item.id}
                  onClick={() => setFilter(item.id)}
                >
                  {item.emoji && <span>{item.emoji}</span>}
                  <span>{item.label}</span>
                  {filter === item.id && <motion.i layoutId="active-filter" transition={SPRING} />}
                </button>
              ))}
            </div>

            <div className="results-note">
              <span>{visibleThoughts.length === 0 ? 'אין כאן מחשבות כרגע' : `${visibleThoughts.length} ${visibleThoughts.length === 1 ? 'מחשבה' : 'מחשבות'}`}</span>
              {!showCompleted && visibleThoughts.length > 1 && <span className="drag-note"><ArrowDownUp size={12} /> אפשר לגרור כדי לשנות סדר</span>}
            </div>

            <AnimatePresence mode="wait">
              {visibleThoughts.length === 0 ? (
                <motion.div
                  key={`${filter}-${showCompleted}-empty`}
                  className="empty-state"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                >
                  <div className="empty-illustration"><Sparkles size={25} /></div>
                  <h3>{showCompleted ? 'עוד לא סומנו דברים כהושלמו' : filter === 'all' ? 'מרחב נקי, אפשר להתחיל' : 'אין כאן מחשבות עדיין'}</h3>
                  <p>{showCompleted ? 'כשתסיימו משהו, הוא יופיע כאן.' : 'כתבו למעלה כל דבר שעולה. גם מחשבה קטנה נחשבת.'}</p>
                  {!showCompleted && <button type="button" className="empty-add-button" onClick={() => draftRef.current?.focus()}>להוסיף מחשבה <Plus size={15} /></button>}
                </motion.div>
              ) : (
                <motion.div key={`${filter}-${showCompleted}-list`} initial={{ opacity: 0.65 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <Reorder.Group
                    as="div"
                    axis="y"
                    values={visibleThoughts}
                    onReorder={showCompleted ? () => {} : reorderVisible}
                    className="thought-list"
                  >
                    <AnimatePresence initial={false}>
                      {visibleThoughts.map((thought) => (
                        <ThoughtCard
                          key={thought.id}
                          thought={thought}
                          onComplete={completeThought}
                          onDelete={deleteThought}
                          onCategoryChange={changeCategory}
                          onToggleStep={toggleStep}
                          onGenerateSteps={createSteps}
                          onRestore={restoreThought}
                          celebrating={celebratingId === thought.id}
                          busySteps={busyStepIds.includes(thought.id)}
                        />
                      ))}
                    </AnimatePresence>
                  </Reorder.Group>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          <footer className="app-footer">
            <span>נשימה אחת. מחשבה אחת. צעד אחד.</span>
            <span className="footer-dot">✦</span>
            <span>הנתונים נשמרים במכשיר שלך</span>
          </footer>
        </main>



        <AnimatePresence>
          {toast && !focusMode && (
            <motion.div
              className="toast-message"
              role="status"
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
            >
              {recording ? <span className="toast-live-dot" /> : <Sparkles size={15} />}
              {toast}
            </motion.div>
          )}
        </AnimatePresence>

        <SettingsDialog open={settingsOpen} onClose={closeSettings} />

        <AnimatePresence>
          {focusMode && (
            <FocusOverlay
              thought={currentFocus}
              remaining={activeThoughts.length}
              onFinish={finishFocusThought}
              onSkip={skipFocusThought}
              onClose={() => setFocusMode(false)}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
    </MotionConfig>
  );
}
