import { useId } from "react";
import { useTheme } from "../../context/ThemeContext";
import { useAnimatedNumber } from "../../hooks/useAnimatedNumber";

interface MiniRadialGaugeProps {
  percent: number | null;
  title: string;
  subtitle: string;
  numericValue?: { value: number | null; unit: string };
  warning?: boolean;
}

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number
) {
  const start = polar(cx, cy, r, startDeg);
  const end = polar(cx, cy, r, endDeg);
  const largeArc = Math.abs(endDeg - startDeg) <= 180 ? "0" : "1";
  const sweep = endDeg >= startDeg ? "1" : "0";
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} ${sweep} ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export function MiniRadialGauge({
  percent,
  title,
  subtitle,
  numericValue,
  warning = false,
}: MiniRadialGaugeProps) {
  const { theme } = useTheme();
  const isLight = theme === "light";

  const filterId = `mini-gauge-${useId().replace(/:/g, "")}`;
  const isAvailable = percent !== null && Number.isFinite(percent);
  const isWarning = isAvailable && warning;
  const animPercent = useAnimatedNumber(isAvailable ? percent : null, 750);
  const animNumeric = useAnimatedNumber(numericValue?.value ?? null, 750);

  const clampedFloat =
    animPercent !== null && Number.isFinite(animPercent)
      ? Math.max(0, Math.min(100, animPercent))
      : 0;
  const clamped = Math.round(clampedFloat);
  const displaySubtitle =
    numericValue && animNumeric !== null && Number.isFinite(animNumeric)
      ? `${Math.round(animNumeric)} ${numericValue.unit}`
      : subtitle;

  const cx = 36;
  const cy = 36;
  const startDeg = 180;
  const angleDeg = startDeg + (clampedFloat / 100) * 320;
  const arcRadius = 26.5;
  const needleInner = polar(cx, cy, 19, angleDeg);
  const needleOuter = polar(cx, cy, 34.5, angleDeg);
  const tickInner = polar(cx, cy, 24, angleDeg);
  const tickOuter = polar(cx, cy, 34.5, angleDeg);

  const outerFill = isLight
    ? !isAvailable
      ? "#f1f5f9"
      : isWarning
        ? "#fffbeb"
        : "var(--uxf-gauge-outer)"
    : !isAvailable
      ? "#0a0c10"
      : isWarning
        ? "#2b1e06"
        : "var(--uxf-gauge-outer)";

  const outerStroke = isLight
    ? !isAvailable
      ? "#cbd5e1"
      : isWarning
        ? "#E5A000"
        : "var(--uxf-gauge-stroke)"
    : !isAvailable
      ? "#374151"
      : isWarning
        ? "#E5A000"
        : "var(--uxf-gauge-stroke)";

  const trackStroke = isLight
    ? !isAvailable
      ? "#e5e7eb"
      : isWarning
        ? "#fde68a"
        : "var(--uxf-gauge-track)"
    : !isAvailable
      ? "#1f242d"
      : isWarning
        ? "#4D370D"
        : "var(--uxf-gauge-track)";

  const sweepStroke = isLight
    ? isWarning
      ? "#E5A000"
      : "var(--uxf-gauge-sweep)"
    : isWarning
      ? "#E5A000"
      : "var(--uxf-gauge-sweep)";

  const innerFill = isLight ? "#ffffff" : "#000000";
  const innerStroke = isLight
    ? !isAvailable
      ? "#cbd5e1"
      : isWarning
        ? "#D97706"
        : "var(--uxf-gauge-inner-stroke)"
    : !isAvailable
      ? "#374151"
      : isWarning
        ? "#B88000"
        : "var(--uxf-gauge-inner-stroke)";

  const needleStroke = isLight
    ? isWarning
      ? "#D97706"
      : "var(--uxf-gauge-needle)"
    : isWarning
      ? "#FFC247"
      : "var(--uxf-gauge-needle)";

  const endpointTickStroke = isLight ? "#111827" : "#ffffff";
  const valFill = !isAvailable ? (isLight ? "#9ca3af" : "#6b7280") : isLight ? "#111827" : "#f1f5f9";
  const pctFill = !isAvailable ? (isLight ? "#9ca3af" : "#6b7280") : isLight ? "#4b5563" : "#cbd5e1";

  return (
    <div className="flex min-w-0 items-center gap-2.5 select-none 2xl:gap-3.5">
      <svg
        viewBox="0 0 72 72"
        style={{
          width: "clamp(62px, 9.2vh, 96px)",
          height: "clamp(62px, 9.2vh, 96px)",
        }}
        className="shrink-0"
        role="img"
        aria-label={
          isAvailable
            ? `${title}: ${clamped}% (${subtitle})`
            : `${title}: unavailable`
        }
      >
        <defs>
          <filter
            id={filterId}
            x="-45%"
            y="-45%"
            width="190%"
            height="190%"
          >
            <feGaussianBlur stdDeviation={isLight ? "1.2" : "2.4"} result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Outer boundary circle */}
        <circle
          cx={cx}
          cy={cy}
          r="34"
          fill={outerFill}
          fillOpacity={isLight ? "1" : isAvailable ? "0.78" : "0.65"}
          stroke={outerStroke}
          strokeOpacity={isLight ? "0.9" : "0.85"}
          strokeWidth="1.25"
        />

        {/* Thick background track ring */}
        <circle
          cx={cx}
          cy={cy}
          r={arcRadius}
          fill="none"
          stroke={trackStroke}
          strokeWidth="11"
        />

        {/* Progress arc sweep (or Acer Golden Amber warning arc when over threshold) */}
        {isAvailable && clampedFloat > 0.2 && (
          <path
            d={describeArc(cx, cy, arcRadius, startDeg, angleDeg)}
            fill="none"
            stroke={sweepStroke}
            strokeOpacity={isLight ? (isWarning ? "0.88" : "0.82") : isWarning ? "0.78" : "0.68"}
            strokeWidth="11"
          />
        )}

        {/* Inner concentric ring separating numeric readout */}
        <circle
          cx={cx}
          cy={cy}
          r="19.5"
          fill={innerFill}
          stroke={innerStroke}
          strokeOpacity="0.9"
          strokeWidth="1.15"
        />

        {isAvailable && (
          <>
            {/* Active radial indicator */}
            <line
              x1={needleInner.x}
              y1={needleInner.y}
              x2={needleOuter.x}
              y2={needleOuter.y}
              stroke={needleStroke}
              strokeWidth="4.4"
              strokeLinecap="butt"
              filter={isLight ? undefined : `url(#${filterId})`}
            />

            {/* Crisp radial endpoint tick on active arc edge */}
            <line
              x1={tickInner.x}
              y1={tickInner.y}
              x2={tickOuter.x}
              y2={tickOuter.y}
              stroke={endpointTickStroke}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Prominent centered percentage value */}
        <text
          x={cx}
          y={cy - 2.5}
          fill={valFill}
          fontFamily="var(--font-mono)"
          fontSize="17"
          fontWeight="500"
          textAnchor="middle"
          dominantBaseline="central"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {isAvailable ? clamped : "--"}
        </text>

        {/* Compact % sign */}
        <text
          x={cx}
          y={cy + 12.5}
          fill={pctFill}
          fontFamily="var(--font-mono)"
          fontSize="8.5"
          fontWeight="500"
          textAnchor="middle"
        >
          %
        </text>
      </svg>

      <div className="min-w-0 leading-snug">
        <div
          className={`truncate text-[13px] font-medium transition-colors duration-[var(--uxf-dur-micro)] 2xl:text-[15px] ${
            !isAvailable
              ? "text-[var(--uxf-text-dim)]"
              : isWarning
                ? isLight
                  ? "text-[#92400E]"
                  : "text-[var(--uxf-accent-amber)]"
                : "text-[var(--uxf-text-secondary)]"
          }`}
        >
          {title}
        </div>
        <div
          className={`mt-0.5 truncate font-mono text-[12.5px] font-medium tracking-tight tabular-nums transition-colors duration-[var(--uxf-dur-micro)] 2xl:text-[14.5px] ${
            !isAvailable
              ? "text-[var(--uxf-text-dim)]"
              : isWarning
                ? "text-[var(--uxf-accent-amber-text)]"
                : "text-[var(--uxf-text-primary)]"
          }`}
        >
          {displaySubtitle}
        </div>
      </div>
    </div>
  );
}
