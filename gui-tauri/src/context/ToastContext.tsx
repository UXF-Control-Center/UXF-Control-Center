import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type ToastTone = "lime" | "red" | "cyan";

export interface ToastInput {
  tone: ToastTone;
  kaomoji: string;
  message: string;
  durationMs?: number;
}

interface ToastItem extends ToastInput {
  id: number;
  leaving: boolean;
  paused: boolean;
  remainingMs: number;
  lastStartedAt: number;
}

interface ToastContextValue {
  showToast: (toast: ToastInput) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const MAX_TOASTS = 3;
const FADE_OUT_MS = 150;

const TONE_EDGE_BORDER: Record<ToastTone, string> = {
  lime: "border-l-[var(--accent-bright)]",
  red: "border-l-[#FF4D4D]",
  cyan: "border-l-[#00C8D4]",
};

const TONE_KAOMOJI_COLOR: Record<ToastTone, string> = {
  lime: "text-[var(--accent-bright)]",
  red: "text-[#FF4D4D]",
  cyan: "text-[#00C8D4]",
};

function prefersReducedMotionNow(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextIdRef = useRef(1);
  const timersRef = useRef<Map<number, number>>(new Map());
  const removeTimersRef = useRef<Map<number, number>>(new Map());

  const clearTimersFor = useCallback((id: number) => {
    const stay = timersRef.current.get(id);
    if (stay !== undefined) {
      window.clearTimeout(stay);
      timersRef.current.delete(id);
    }
    const rem = removeTimersRef.current.get(id);
    if (rem !== undefined) {
      window.clearTimeout(rem);
      removeTimersRef.current.delete(id);
    }
  }, []);

  const beginDismiss = useCallback(
    (id: number) => {
      clearTimersFor(id);
      if (prefersReducedMotionNow()) {
        setToasts((prev) => prev.filter((t) => t.id !== id));
        return;
      }
      setToasts((prev) =>
        prev.map((t) => (t.id === id ? { ...t, leaving: true } : t))
      );
      const remTimer = window.setTimeout(() => {
        removeTimersRef.current.delete(id);
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, FADE_OUT_MS);
      removeTimersRef.current.set(id, remTimer);
    },
    [clearTimersFor]
  );

  const scheduleStayTimer = useCallback(
    (id: number, ms: number) => {
      clearTimersFor(id);
      const timer = window.setTimeout(() => {
        timersRef.current.delete(id);
        beginDismiss(id);
      }, Math.max(0, ms));
      timersRef.current.set(id, timer);
    },
    [beginDismiss, clearTimersFor]
  );

  const showToast = useCallback(
    ({ tone, kaomoji, message, durationMs }: ToastInput) => {
      const stayMs = durationMs ?? (tone === "red" ? 4000 : 2500);
      const id = nextIdRef.current++;
      const now = performance.now();

      setToasts((prev) => {
        const trimmed = prev.length >= MAX_TOASTS ? prev.slice(-(MAX_TOASTS - 1)) : prev;
        const droppedIds = new Set(
          prev
            .filter((old) => !trimmed.includes(old))
            .map((old) => old.id)
        );
        droppedIds.forEach((dropId) => clearTimersFor(dropId));
        return [
          ...trimmed,
          {
            id,
            tone,
            kaomoji,
            message,
            durationMs: stayMs,
            leaving: false,
            paused: false,
            remainingMs: stayMs,
            lastStartedAt: now,
          },
        ];
      });

      scheduleStayTimer(id, stayMs);
    },
    [clearTimersFor, scheduleStayTimer]
  );

  const pauseToast = useCallback(
    (id: number) => {
      const now = performance.now();
      setToasts((prev) =>
        prev.map((t) => {
          if (t.id !== id || t.leaving || t.paused) return t;
          clearTimersFor(id);
          const elapsed = Math.max(0, now - t.lastStartedAt);
          return {
            ...t,
            paused: true,
            remainingMs: Math.max(150, t.remainingMs - elapsed),
          };
        })
      );
    },
    [clearTimersFor]
  );

  const resumeToast = useCallback(
    (id: number) => {
      const now = performance.now();
      let resumeDelay: number | null = null;
      setToasts((prev) =>
        prev.map((t) => {
          if (t.id !== id || t.leaving || !t.paused) return t;
          resumeDelay = t.remainingMs;
          return {
            ...t,
            paused: false,
            lastStartedAt: now,
          };
        })
      );
      if (resumeDelay !== null) {
        scheduleStayTimer(id, resumeDelay);
      }
    },
    [scheduleStayTimer]
  );

  useEffect(() => {
    const stayMap = timersRef.current;
    const remMap = removeTimersRef.current;
    return () => {
      stayMap.forEach((t) => window.clearTimeout(t));
      stayMap.clear();
      remMap.forEach((t) => window.clearTimeout(t));
      remMap.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      {toasts.length > 0 && (
        <div
          aria-live="polite"
          aria-atomic="false"
          className="pointer-events-none fixed right-[30px] bottom-[30px] z-[90] flex flex-col items-end gap-[8px]"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              role={toast.tone === "red" ? "alert" : "status"}
              onMouseEnter={() => pauseToast(toast.id)}
              onMouseLeave={() => resumeToast(toast.id)}
              className={`uxf-box-lines-dark pointer-events-auto flex max-w-[440px] items-center gap-3 rounded-none border border-[#242D28] border-l-[3px] bg-[#0B110C] px-4 py-3 text-[#F2F2F2] transition-colors duration-[var(--uxf-dur-panel)] ${
                TONE_EDGE_BORDER[toast.tone]
              } ${toast.leaving ? "uxf-toast-out" : "uxf-toast-in"}`}
            >
              <span
                className={`shrink-0 font-mono text-[15px] font-medium ${TONE_KAOMOJI_COLOR[toast.tone]}`}
              >
                {toast.kaomoji}
              </span>
              <span className="text-[17px] leading-snug font-medium text-[#F2F2F2]">
                {toast.message}
              </span>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: () => {},
    };
  }
  return ctx;
}
