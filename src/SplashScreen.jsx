import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

const SPLASH_STORAGE_KEY = 'alay_splash_seen';

export default function SplashScreen() {
  const [visible, setVisible] = useState(() => {
    try {
      return !window.sessionStorage.getItem(SPLASH_STORAGE_KEY);
    } catch {
      return true;
    }
  });
  const [fadingOut, setFadingOut] = useState(false);
  const [muted, setMuted] = useState(true);
  const closingRef = useRef(false);
  const videoRef = useRef(null);
  const fallbackTimerRef = useRef(null);
  const fadeTimerRef = useRef(null);

  const clearTimers = useCallback(() => {
    if (fallbackTimerRef.current) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, []);

  const closeSplash = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    clearTimers();

    try {
      window.sessionStorage.setItem(SPLASH_STORAGE_KEY, '1');
    } catch {
      // התעלמות אם sessionStorage חסום
    }

    setFadingOut(true);
    fadeTimerRef.current = window.setTimeout(() => {
      setVisible(false);
    }, 500);
  }, [clearTimers]);

  const handlePlaying = useCallback(() => {
    clearTimers();
    fallbackTimerRef.current = window.setTimeout(closeSplash, 25000);
  }, [clearTimers, closeSplash]);

  const toggleMute = () => {
    if (!videoRef.current) return;
    const nextMuted = !muted;
    videoRef.current.muted = nextMuted;
    setMuted(nextMuted);
    if (!nextMuted) {
      videoRef.current.play().catch(() => {});
    }
  };

  useEffect(() => {
    return () => {
      clearTimers();
      if (fadeTimerRef.current) {
        window.clearTimeout(fadeTimerRef.current);
      }
    };
  }, [clearTimers]);

  if (!visible) return null;

  return (
    <div
      dir="rtl"
      className={`fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#f3edf7] via-[#ebeef5] to-[#e4eaf5] transition-opacity duration-500 ${
        fadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <video
        ref={videoRef}
        src={`${import.meta.env.BASE_URL}splash.mp4`}
        autoPlay
        muted={muted}
        playsInline
        preload="metadata"
        onPlaying={handlePlaying}
        onEnded={closeSplash}
        onError={closeSplash}
        className="h-full w-full object-cover object-center"
      />

      <button
        type="button"
        onClick={toggleMute}
        aria-label={muted ? 'הפעלת שמע' : 'השתקת שמע'}
        className="absolute bottom-6 right-6 flex items-center gap-2 rounded-full bg-slate-900/60 px-4 py-2 text-sm font-medium text-white backdrop-blur-sm transition hover:bg-slate-900/80"
      >
        {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        <span>{muted ? 'הפעל שמע' : 'השתק'}</span>
      </button>

      <button
        type="button"
        onClick={closeSplash}
        className="absolute bottom-6 left-6 rounded-full bg-slate-900/60 px-4 py-2 text-sm font-medium text-white backdrop-blur-sm transition hover:bg-slate-900/80"
      >
        דלג
      </button>
    </div>
  );
}
