import { useId } from "react";
import { useTheme } from "../../context/ThemeContext";
import { useAnimatedNumber } from "../../hooks/useAnimatedNumber";
import {
  getCpuMeterTheme,
  type PowerModeAccent,
} from "../../utils/dashboardIndicators";

interface CpuTachometerProps {
  clockMhz: number | null;
  maxGhz?: number;
  utilizationPct: number | null;
  tempC: number | null;
  accent?: PowerModeAccent;
  expandedSpace?: boolean;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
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
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  const largeArc = Math.abs(endDeg - startDeg) <= 180 ? "0" : "1";
  const sweep = endDeg >= startDeg ? "1" : "0";
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} ${sweep} ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

const DIAL_START_DEG = -135;
const DIAL_TOP_DEG = 0;
const DIAL_END_DEG = 135;

// Precomputed static gauge geometry so rAF ticks don't reallocate arrays every frame
const DOT_RINGS = [118, 128, 138, 148] as const;
const DOT_ANGLES: number[] = (() => {
  const arr: number[] = [];
  for (let deg = DIAL_START_DEG; deg <= DIAL_END_DEG; deg += 4.5) {
    arr.push(deg);
  }
  return arr;
})();
const MINOR_TICKS: number[] = (() => {
  const arr: number[] = [];
  for (let i = 0; i <= 72; i += 1) {
    arr.push(DIAL_START_DEG + (i / 72) * (DIAL_END_DEG - DIAL_START_DEG));
  }
  return arr;
})();
const SCALE_LABELS = [1, 2, 3, 4, 5] as const;

export function CpuTachometer({
  clockMhz,
  maxGhz = 5,
  utilizationPct,
  tempC,
  accent = "blue",
  expandedSpace = false,
}: CpuTachometerProps) {
  const { theme: uiTheme } = useTheme();
  const isLight = uiTheme === "light";

  const uid = useId().replace(/:/g, "");
  const coreGlowId = `cpu-center-glow-${uid}`;
  const arcHaloId = `cpu-arc-halo-${uid}`;
  const activeGlowId = `cpu-accent-glow-${uid}`;
  const theme = getCpuMeterTheme(accent, uiTheme);

  const cx = 165;
  const cy = 152;
  const animClock = useAnimatedNumber(clockMhz, 750);
  const animUtil = useAnimatedNumber(utilizationPct, 750);
  const animTemp = useAnimatedNumber(tempC, 750);

  const hasClock = animClock !== null && animClock > 0;
  const displayClock = hasClock ? Math.round(animClock) : null;
  const ghz = hasClock ? Math.max(0, Math.min(maxGhz, animClock / 1000)) : 0;
  const needleDeg =
    DIAL_START_DEG + (ghz / maxGhz) * (DIAL_TOP_DEG - DIAL_START_DEG);

  // Static precomputed geometry referenced directly from module scope
  const dotRings = DOT_RINGS;
  const dotAngles = DOT_ANGLES;
  const minorTicks = MINOR_TICKS;
  const labels = SCALE_LABELS;

  // Bottom utilization mini-arc
  const utilStart = 220;
  const utilEnd = 140;
  const utilSpan = 80;
  const utilFloat =
    animUtil === null ? 0 : Math.max(0, Math.min(100, animUtil));
  const utilClamped = Math.round(utilFloat);
  const utilFillEnd = utilStart - (utilFloat / 100) * utilSpan;

  const needleTip = polarToCartesian(cx, cy, 108, needleDeg);
  const needleBase = polarToCartesian(cx, cy, 16, needleDeg);

  // Theme-adapted structural stroke/text colors
  const dimArcStroke = isLight ? "#d1d5db" : "#2d3748";
  const brightArcStroke = isLight ? "#374151" : "#e8eff7";
  const majorTickStroke = isLight ? "#111827" : "#f1f5f9";
  const leftMinorTickStroke = isLight ? "#64748b" : "#a9bed4";
  const rightMinorTickStroke = isLight ? "#cbd5e1" : "#3c4757";
  const topStopStroke = isLight ? "#111827" : "#f8fafc";
  const scaleLabelFill = isLight ? "#1f2937" : "#e2e8f0";
  const wingLineStroke = isLight ? "#9ca3af" : "#cbd5e1";
  const cpuTextFill = isLight ? "#374151" : "#e2e8f0";
  const utilTrackStroke = isLight ? "#e5e7eb" : "#1b2633";
  const primaryValFill = isLight ? "#111827" : "#f1f5f9";
  const unitFill = isLight ? "#4b5563" : "#cbd5e1";
  const subLabelFill = isLight ? "#6b7280" : "#94a3b8";

  return (
    <div className="relative flex h-full min-h-0 w-full flex-col items-center justify-center overflow-hidden select-none">
      <svg
        viewBox="0 0 330 284"
        style={{
          width: expandedSpace
            ? "clamp(340px, 60vh, 720px)"
            : "clamp(300px, 50vh, 620px)",
        }}
        className="h-auto max-h-full max-w-full transition-[width] duration-[180ms] ease-[var(--uxf-ease-out)]"
        role="img"
        aria-label={`CPU telemetry ${clockMhz ?? "--"} MHz, ${utilizationPct !== null ? Math.round(utilizationPct) : "--"}% utilization, ${tempC ?? "--"} degrees Celsius`}
      >
        <defs>
          <radialGradient id={coreGlowId} cx="50%" cy="50%" r="50%">
            <stop
              offset="0%"
              stopColor={theme.primary}
              stopOpacity={isLight ? "0.2" : "0.32"}
            />
            <stop
              offset="52%"
              stopColor={theme.secondary}
              stopOpacity={isLight ? "0.08" : "0.11"}
            />
            <stop offset="100%" stopColor={theme.secondary} stopOpacity="0" />
          </radialGradient>
          <filter id={arcHaloId} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation={isLight ? "3.5" : "5.5"} result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id={activeGlowId} x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation={isLight ? "1.6" : "2.6"} result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Ambient radial core glow */}
        <circle cx={cx} cy={cy} r="144" fill={`url(#${coreGlowId})`} />

        {/* Dotted radial halo */}
        {dotRings.map((r, ringIdx) =>
          dotAngles.map((deg) => {
            const pt = polarToCartesian(cx, cy, r, deg);
            const activeSide = deg <= needleDeg;
            const leftScaleSide = deg <= DIAL_TOP_DEG;
            const opacity = activeSide
              ? (isLight ? 0.65 : 0.56) - ringIdx * 0.11
              : leftScaleSide
                ? (isLight ? 0.42 : 0.34) - ringIdx * 0.06
                : (isLight ? 0.25 : 0.18) - ringIdx * 0.035;
            return (
              <circle
                key={`${r}-${deg}`}
                cx={pt.x}
                cy={pt.y}
                r={ringIdx === 0 ? 1.15 : 1.0}
                fill={
                  activeSide
                    ? theme.primary
                    : leftScaleSide
                      ? theme.leftDimDot
                      : theme.rightDimDot
                }
                opacity={Math.max(0.06, opacity)}
              />
            );
          })
        )}

        {/* Inner concentric rings */}
        <circle
          cx={cx}
          cy={cy}
          r="56"
          fill="none"
          stroke={theme.primary}
          strokeOpacity={isLight ? "0.35" : "0.28"}
          strokeWidth="1.25"
        />
        <circle
          cx={cx}
          cy={cy}
          r="43"
          fill="none"
          stroke={theme.secondary}
          strokeOpacity={isLight ? "0.32" : "0.34"}
          strokeWidth="10"
        />
        <circle
          cx={cx}
          cy={cy}
          r="16"
          fill={theme.hubFill}
          stroke={theme.primary}
          strokeOpacity={isLight ? "0.85" : "0.78"}
          strokeWidth="1.6"
        />

        {/* Soft outer corona along active scale region */}
        <path
          d={describeArc(cx, cy, 108, DIAL_START_DEG, needleDeg + 8)}
          fill="none"
          stroke={theme.primary}
          strokeOpacity={isLight ? "0.26" : "0.42"}
          strokeWidth="6"
          filter={`url(#${arcHaloId})`}
        />

        {/* Dim right-side continuation arc + bright left scale arc */}
        <path
          d={describeArc(cx, cy, 106, DIAL_TOP_DEG, DIAL_END_DEG)}
          fill="none"
          stroke={dimArcStroke}
          strokeWidth="1.5"
        />
        <path
          d={describeArc(cx, cy, 106, DIAL_START_DEG, DIAL_TOP_DEG)}
          fill="none"
          stroke={brightArcStroke}
          strokeWidth="2.4"
        />
        <path
          d={describeArc(cx, cy, 106, DIAL_START_DEG, needleDeg)}
          fill="none"
          stroke={theme.primary}
          strokeWidth="2.8"
          filter={`url(#${activeGlowId})`}
        />

        {/* Graduated inward ticks */}
        {minorTicks.map((deg, idx) => {
          const isLeftActive = deg <= DIAL_TOP_DEG;
          const isMajor = idx % 6 === 0 && isLeftActive;
          const innerR = isMajor ? 89 : 95;
          const outerR = 104;
          const p1 = polarToCartesian(cx, cy, innerR, deg);
          const p2 = polarToCartesian(cx, cy, outerR, deg);
          return (
            <line
              key={deg}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={
                isMajor
                  ? majorTickStroke
                  : isLeftActive
                    ? leftMinorTickStroke
                    : rightMinorTickStroke
              }
              strokeWidth={isMajor ? 1.9 : 1}
              opacity={isLeftActive ? 0.92 : isLight ? 0.8 : 0.65}
            />
          );
        })}

        {/* Bold 12 o'clock top stop tick for 5 GHz ceiling */}
        <line
          x1={cx}
          y1={cy - 107}
          x2={cx}
          y2={cy - 86}
          stroke={topStopStroke}
          strokeWidth="2.4"
        />

        {/* Active accent tick on right dim quadrant */}
        {(() => {
          const p1 = polarToCartesian(cx, cy, 99, 87);
          const p2 = polarToCartesian(cx, cy, 110, 87);
          return (
            <line
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={theme.primary}
              strokeWidth="2.8"
              filter={`url(#${activeGlowId})`}
            />
          );
        })()}

        {/* Numeric GHz scale labels (1..5) */}
        {labels.map((val) => {
          const deg =
            val === 5
              ? -8
              : DIAL_START_DEG + (val / maxGhz) * (DIAL_TOP_DEG - DIAL_START_DEG);
          const pos = polarToCartesian(cx, cy, 78, deg);
          return (
            <text
              key={val}
              x={pos.x}
              y={pos.y}
              fill={scaleLabelFill}
              fontFamily="var(--font-mono)"
              fontSize="11.5"
              fontWeight="600"
              textAnchor="middle"
              dominantBaseline="central"
            >
              {val}
            </text>
          );
        })}

        {/* Glowing speedometer needle */}
        <line
          x1={needleBase.x}
          y1={needleBase.y}
          x2={needleTip.x}
          y2={needleTip.y}
          stroke={theme.primary}
          strokeWidth="2.8"
          strokeLinecap="round"
          filter={`url(#${activeGlowId})`}
        />
        <circle cx={cx} cy={cy} r="4.5" fill={theme.primary} opacity="0.95" />

        {/* Angled reference wing frame & callout underlines with centered "CPU" label */}
        <polyline
          points="10,254 86,254 128,210 144,210"
          fill="none"
          stroke={wingLineStroke}
          strokeWidth="1.25"
          strokeOpacity="0.88"
          strokeLinejoin="round"
        />
        <polyline
          points="186,210 202,210 244,254 318,254"
          fill="none"
          stroke={wingLineStroke}
          strokeWidth="1.25"
          strokeOpacity="0.88"
          strokeLinejoin="round"
        />
        <text
          x={cx}
          y="210"
          fill={cpuTextFill}
          fontFamily="var(--font-ui)"
          fontSize="14"
          fontWeight="600"
          letterSpacing="1.6"
          textAnchor="middle"
          dominantBaseline="central"
        >
          CPU
        </text>

        {/* Bottom Utilization curved progress arc */}
        <path
          d={describeArc(cx, cy, 78, utilEnd, utilStart)}
          fill="none"
          stroke={utilTrackStroke}
          strokeWidth="5.2"
          strokeLinecap="butt"
        />
        {utilFloat > 0.2 && (
          <path
            d={describeArc(cx, cy, 78, utilFillEnd, utilStart)}
            fill="none"
            stroke={theme.primary}
            strokeWidth="5.2"
            strokeLinecap="butt"
            filter={`url(#${activeGlowId})`}
          />
        )}
        <text
          x={cx}
          y="249"
          fill={primaryValFill}
          fontFamily="var(--font-mono)"
          fontSize="16"
          fontWeight="500"
          textAnchor="middle"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {animUtil === null ? "--" : `${utilClamped}%`}
        </text>
        <text
          x={cx}
          y="267"
          fill={subLabelFill}
          fontFamily="var(--font-ui)"
          fontSize="11.5"
          fontWeight="500"
          textAnchor="middle"
        >
          Utilization
        </text>

        {/* Bottom-left Clock callout */}
        <text
          x="61"
          y="246"
          fill={primaryValFill}
          fontFamily="var(--font-mono)"
          fontSize="25.5"
          fontWeight="500"
          textAnchor="end"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {displayClock !== null ? displayClock : "--"}
        </text>
        <text
          x="65"
          y="246"
          fill={unitFill}
          fontFamily="var(--font-mono)"
          fontSize="11.5"
          textAnchor="start"
        >
          MHz
        </text>
        <g transform="translate(27, 263)" stroke={subLabelFill} fill="none">
          <path d="M2 8a6 6 0 0 1 12 0" strokeWidth="1.2" />
          <path d="M8 8l3-3" strokeWidth="1.2" strokeLinecap="round" />
        </g>
        <text
          x="61"
          y="272"
          fill={subLabelFill}
          fontFamily="var(--font-ui)"
          fontSize="11.5"
          fontWeight="500"
          textAnchor="middle"
        >
          Clock
        </text>

        {/* Bottom-right Temperature callout */}
        <text
          x="291"
          y="246"
          fill={primaryValFill}
          fontFamily="var(--font-mono)"
          fontSize="25.5"
          fontWeight="500"
          textAnchor="end"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {animTemp === null ? "--" : Math.round(animTemp)}
        </text>
        <text
          x="295"
          y="236"
          fill={unitFill}
          fontFamily="var(--font-mono)"
          fontSize="11.5"
          textAnchor="start"
        >
          °C
        </text>
        <g transform="translate(240, 262)" stroke={subLabelFill} fill="none">
          <path d="M5 2v7.2a2 2 0 1 0 2.5 0V2a1.25 1.25 0 0 0-2.5 0Z" strokeWidth="1.15" />
        </g>
        <text
          x="286"
          y="272"
          fill={subLabelFill}
          fontFamily="var(--font-ui)"
          fontSize="11.5"
          fontWeight="500"
          textAnchor="middle"
        >
          Temperature
        </text>
      </svg>
    </div>
  );
}
