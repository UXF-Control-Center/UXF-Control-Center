import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Tracks 7 rapid clicks on the UXF Mascot logo to trigger the 2-second dance Easter egg.
 */
export function useMascotDance(prefersReducedMotion: boolean) {
  const [isDancing, setIsDancing] = useState(false);
  const clickCountRef = useRef(0);
  const danceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (danceTimerRef.current !== null) {
        window.clearTimeout(danceTimerRef.current);
      }
    };
  }, []);

  const handleLogoClick = useCallback(() => {
    clickCountRef.current += 1;
    if (clickCountRef.current >= 7) {
      clickCountRef.current = 0;
      if (!prefersReducedMotion) {
        setIsDancing(true);
        if (danceTimerRef.current !== null) {
          window.clearTimeout(danceTimerRef.current);
        }
        danceTimerRef.current = window.setTimeout(() => {
          setIsDancing(false);
          danceTimerRef.current = null;
        }, 2000);
      }
    }
  }, [prefersReducedMotion]);

  return { isDancing, handleLogoClick };
}
