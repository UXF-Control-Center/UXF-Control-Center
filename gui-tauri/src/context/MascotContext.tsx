import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  readInitialShowSplash,
  SHOW_SPLASH_STORAGE_KEY,
} from "../utils/themeStorage";
import {
  isMascotWorried,
  resolveGlobalMascotEmotion,
  type MascotEmotion,
} from "../utils/mascotState";

export type { MascotEmotion };

interface MascotContextValue {
  emotion: MascotEmotion;
  isWorried: boolean;
  isHopping: boolean;
  isWindowHidden: boolean;
  prefersReducedMotion: boolean;
  showSplashScreen: boolean;
  setShowSplashScreen: (enabled: boolean) => void;
  setWorriedCondition: (key: string, active: boolean) => void;
  triggerTransientError: () => void;
  triggerWink: () => void;
  triggerHop: () => void;
}

const MascotContext = createContext<MascotContextValue | null>(null);

export function MascotProvider({ children }: { children: ReactNode }) {
  const [worriedMap, setWorriedMap] = useState<Record<string, boolean>>({});
  const [transientWorried, setTransientWorried] = useState(false);
  const [isWinking, setIsWinking] = useState(false);
  const [isHopping, setIsHopping] = useState(false);
  const [showSplashScreen, setShowSplashScreenState] = useState<boolean>(
    () => readInitialShowSplash()
  );
  const [isWindowHidden, setIsWindowHidden] = useState<boolean>(() =>
    typeof document !== "undefined" ? document.visibilityState === "hidden" : false
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false
  );

  const winkTimerRef = useRef<number | null>(null);
  const hopTimerRef = useRef<number | null>(null);
  const errorTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const syncVisibility = () => {
      const hidden = document.visibilityState === "hidden";
      setIsWindowHidden(hidden);
      if (hidden) {
        document.documentElement.setAttribute("data-window-hidden", "true");
      } else {
        document.documentElement.removeAttribute("data-window-hidden");
      }
    };
    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    return () => {
      document.removeEventListener("visibilitychange", syncVisibility);
      document.documentElement.removeAttribute("data-window-hidden");
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setPrefersReducedMotion(mq.matches);
    onChange();
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  useEffect(() => {
    return () => {
      if (winkTimerRef.current !== null) window.clearTimeout(winkTimerRef.current);
      if (hopTimerRef.current !== null) window.clearTimeout(hopTimerRef.current);
      if (errorTimerRef.current !== null) window.clearTimeout(errorTimerRef.current);
    };
  }, []);

  const setShowSplashScreen = useCallback((enabled: boolean) => {
    setShowSplashScreenState(enabled);
    try {
      window.localStorage.setItem(SHOW_SPLASH_STORAGE_KEY, enabled ? "true" : "false");
    } catch {
      // ignore storage failures in restricted contexts
    }
  }, []);

  const setWorriedCondition = useCallback((key: string, active: boolean) => {
    setWorriedMap((prev) => {
      if (Boolean(prev[key]) === active) return prev;
      if (!active) {
        const { [key]: _removed, ...rest } = prev;
        return rest;
      }
      return { ...prev, [key]: true };
    });
  }, []);

  const triggerTransientError = useCallback(() => {
    setTransientWorried(true);
    if (errorTimerRef.current !== null) {
      window.clearTimeout(errorTimerRef.current);
    }
    errorTimerRef.current = window.setTimeout(() => {
      setTransientWorried(false);
      errorTimerRef.current = null;
    }, 3000);
  }, []);

  const triggerWink = useCallback(() => {
    setIsWinking(true);
    if (winkTimerRef.current !== null) {
      window.clearTimeout(winkTimerRef.current);
    }
    winkTimerRef.current = window.setTimeout(() => {
      setIsWinking(false);
      winkTimerRef.current = null;
    }, 2000);
  }, []);

  const triggerHop = useCallback(() => {
    if (prefersReducedMotion) return;
    setIsHopping(false);
    window.requestAnimationFrame(() => {
      setIsHopping(true);
    });
    if (hopTimerRef.current !== null) {
      window.clearTimeout(hopTimerRef.current);
    }
    hopTimerRef.current = window.setTimeout(() => {
      setIsHopping(false);
      hopTimerRef.current = null;
    }, 520);
  }, [prefersReducedMotion]);

  const isWorried = isMascotWorried(worriedMap, transientWorried);

  // Strict priority: WORRIED > WINK (and hop) > HAPPY
  const emotion = resolveGlobalMascotEmotion({
    worriedMap,
    transientWorried,
    isWinking,
  });

  const effectiveHopping = !isWorried && !prefersReducedMotion && isHopping;

  const value = useMemo<MascotContextValue>(
    () => ({
      emotion,
      isWorried,
      isHopping: effectiveHopping,
      isWindowHidden,
      prefersReducedMotion,
      showSplashScreen,
      setShowSplashScreen,
      setWorriedCondition,
      triggerTransientError,
      triggerWink,
      triggerHop,
    }),
    [
      effectiveHopping,
      emotion,
      isWindowHidden,
      isWorried,
      prefersReducedMotion,
      setShowSplashScreen,
      setWorriedCondition,
      showSplashScreen,
      triggerHop,
      triggerTransientError,
      triggerWink,
    ]
  );

  return (
    <MascotContext.Provider value={value}>{children}</MascotContext.Provider>
  );
}

export function useMascot(): MascotContextValue {
  const ctx = useContext(MascotContext);
  if (!ctx) {
    return {
      emotion: "happy",
      isWorried: false,
      isHopping: false,
      isWindowHidden: false,
      prefersReducedMotion: false,
      showSplashScreen: true,
      setShowSplashScreen: () => {},
      setWorriedCondition: () => {},
      triggerTransientError: () => {},
      triggerWink: () => {},
      triggerHop: () => {},
    };
  }
  return ctx;
}
