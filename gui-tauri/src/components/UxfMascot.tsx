import { useEffect, useState } from "react";
import { useMascot, type MascotEmotion } from "../context/MascotContext";
import {
  resolveDisplayedMascotEmotion,
  shouldApplyGlobalMascotHop,
} from "../utils/mascotState";

interface UxfMascotProps {
  size?: number;
  overrideEmotion?: MascotEmotion;
  splashHop?: boolean;
  dance?: boolean;
  className?: string;
}

export function UxfMascot({
  size = 54,
  overrideEmotion,
  splashHop = false,
  dance = false,
  className = "",
}: UxfMascotProps) {
  const {
    emotion: ctxEmotion,
    isHopping,
    isWindowHidden,
    prefersReducedMotion,
  } = useMascot();

  const activeEmotion = resolveDisplayedMascotEmotion(overrideEmotion, ctxEmotion);
  const [isBlinking, setIsBlinking] = useState(false);

  // 2-frame blink every 4-6s when idle happy, visible, and motion enabled
  useEffect(() => {
    if (
      activeEmotion !== "happy" ||
      dance ||
      isWindowHidden ||
      prefersReducedMotion
    ) {
      setIsBlinking(false);
      return;
    }

    let blinkTimeout: number | null = null;
    let openTimeout: number | null = null;
    let active = true;

    const scheduleBlink = () => {
      const delayMs = 4000 + Math.floor(Math.random() * 2000);
      blinkTimeout = window.setTimeout(() => {
        if (!active) return;
        setIsBlinking(true);
        openTimeout = window.setTimeout(() => {
          if (!active) return;
          setIsBlinking(false);
          scheduleBlink();
        }, 140);
      }, delayMs);
    };

    scheduleBlink();

    return () => {
      active = false;
      if (blinkTimeout !== null) window.clearTimeout(blinkTimeout);
      if (openTimeout !== null) window.clearTimeout(openTimeout);
    };
  }, [activeEmotion, dance, isWindowHidden, prefersReducedMotion]);

  const outlineColor =
    activeEmotion === "worried"
      ? "#FF4D4D"
      : activeEmotion === "wink"
        ? "#00C8D4"
        : "var(--accent)";

  let motionClass = "";
  if (!prefersReducedMotion) {
    if (dance) {
      motionClass = "uxf-mascot-dance";
    } else if (splashHop) {
      motionClass = "uxf-mascot-splash-hop";
    } else if (shouldApplyGlobalMascotHop(overrideEmotion, isHopping, activeEmotion)) {
      motionClass = "uxf-mascot-hop";
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label={`UXF mascot (${activeEmotion})`}
      className={`shrink-0 select-none ${motionClass} ${className}`}
    >
      {/* Antenna stem + square tip */}
      <line
        x1="32"
        y1="18"
        x2="32"
        y2="9"
        stroke={outlineColor}
        strokeWidth="2.5"
        strokeLinecap="square"
      />
      <rect x="29.5" y="4.5" width="5" height="5" fill={outlineColor} />

      {/* Side ear plates */}
      <rect
        x="3"
        y="29"
        width="5"
        height="14"
        fill="#0B110C"
        stroke={outlineColor}
        strokeWidth="2"
      />
      <rect
        x="56"
        y="29"
        width="5"
        height="14"
        fill="#0B110C"
        stroke={outlineColor}
        strokeWidth="2"
      />

      {/* Main square head (48x36, 3px radius, 2.5px outline, #0B110C fill) */}
      <rect
        x="8"
        y="18"
        width="48"
        height="36"
        rx="3"
        fill="#0B110C"
        stroke={outlineColor}
        strokeWidth="2.5"
      />

      {/* Emotion state: HAPPY */}
      <g display={activeEmotion === "happy" ? undefined : "none"}>
        {/* Pink blush marks (#FF6FA5 at 70%) */}
        <rect x="13" y="38.5" width="6" height="3" fill="#FF6FA5" fillOpacity="0.7" />
        <rect x="45" y="38.5" width="6" height="3" fill="#FF6FA5" fillOpacity="0.7" />

        {/* 2-frame blink sprite swap */}
        {isBlinking ? (
          <>
            <line
              x1="17.5"
              y1="32"
              x2="26.5"
              y2="32"
              stroke="#F2F2F2"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <line
              x1="37.5"
              y1="32"
              x2="46.5"
              y2="32"
              stroke="#F2F2F2"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <path
              d="M 18 33.5 L 22 28.5 L 26 33.5"
              stroke="#F2F2F2"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 38 33.5 L 42 28.5 L 46 33.5"
              stroke="#F2F2F2"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}

        {/* Happy smile */}
        <path
          d="M 24 41.5 Q 32 48 40 41.5"
          stroke="#F2F2F2"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </g>

      {/* Emotion state: WINK (^ left eye, > right eye, open smile, pink blush) */}
      <g display={activeEmotion === "wink" ? undefined : "none"}>
        <rect x="13" y="38.5" width="6" height="3" fill="#FF6FA5" fillOpacity="0.7" />
        <rect x="45" y="38.5" width="6" height="3" fill="#FF6FA5" fillOpacity="0.7" />

        <path
          d="M 18 33.5 L 22 28.5 L 26 33.5"
          stroke="#F2F2F2"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 38 28 L 45 31.5 L 38 35"
          stroke="#F2F2F2"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Open smile */}
        <path
          d="M 24 40.5 H 40 Q 38 48 32 48 Q 26 48 24 40.5 Z"
          fill="#F2F2F2"
          fillOpacity="0.18"
          stroke="#F2F2F2"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </g>

      {/* Emotion state: WORRIED (round eyes, slanted brows, wavy mouth, cyan sweat drop) */}
      <g display={activeEmotion === "worried" ? undefined : "none"}>
        {/* Slanted brows */}
        <line
          x1="17"
          y1="26"
          x2="25.5"
          y2="24"
          stroke="#F2F2F2"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <line
          x1="47"
          y1="26"
          x2="38.5"
          y2="24"
          stroke="#F2F2F2"
          strokeWidth="1.9"
          strokeLinecap="round"
        />

        {/* Round eyes */}
        <circle cx="22" cy="32.5" r="3.8" stroke="#F2F2F2" strokeWidth="2.2" />
        <circle cx="22" cy="32.5" r="1.3" fill="#F2F2F2" />
        <circle cx="42" cy="32.5" r="3.8" stroke="#F2F2F2" strokeWidth="2.2" />
        <circle cx="42" cy="32.5" r="1.3" fill="#F2F2F2" />

        {/* Wavy mouth */}
        <path
          d="M 22 44 Q 25.5 40.5 29 44 T 36 44 T 42 44"
          stroke="#F2F2F2"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Cyan sweat drop (#00C8D4) */}
        <path
          d="M 50.5 21 C 50.5 21 53.5 25 53.5 27.2 A 3 3 0 1 1 47.5 27.2 C 47.5 25 50.5 21 50.5 21 Z"
          fill="#00C8D4"
        />
      </g>
    </svg>
  );
}
