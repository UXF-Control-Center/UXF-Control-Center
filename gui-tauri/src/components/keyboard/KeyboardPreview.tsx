import type { CSSProperties } from "react";
import { Panel } from "../ui";

interface KeyCapDef {
  label: string;
  secondary?: string;
  span?: number;
  alignLeft?: boolean;
  icon?: "backspace" | "enter" | "menu" | "up" | "down" | "left" | "right";
}

const MAIN_FN_ROW: readonly KeyCapDef[] = [
  { label: "Esc" },
  { label: "F1" },
  { label: "F2" },
  { label: "F3" },
  { label: "F4" },
  { label: "F5" },
  { label: "F6" },
  { label: "F7" },
  { label: "F8" },
  { label: "F9" },
  { label: "F10" },
  { label: "F11" },
  { label: "F12" },
  { label: "PrtSc" },
  { label: "Pause" },
  { label: "Del" },
];

const NUMPAD_FN_ROW: readonly KeyCapDef[] = [
  { label: "Home" },
  { label: "End" },
  { label: "PgUp" },
  { label: "PgDn" },
];

const MAIN_BODY_ROWS: readonly (readonly KeyCapDef[])[] = [
  [
    { label: "`", secondary: "~", span: 1 },
    { label: "1", span: 1 },
    { label: "2", span: 1 },
    { label: "3", span: 1 },
    { label: "4", span: 1 },
    { label: "5", span: 1 },
    { label: "6", span: 1 },
    { label: "7", span: 1 },
    { label: "8", span: 1 },
    { label: "9", span: 1 },
    { label: "0", span: 1 },
    { label: "-", secondary: "_", span: 1 },
    { label: "=", secondary: "+", span: 1 },
    { label: "Backspace", icon: "backspace", span: 2 },
  ],
  [
    { label: "Tab", secondary: "⇄", span: 1.5, alignLeft: true },
    { label: "Q", span: 1 },
    { label: "W", span: 1 },
    { label: "E", span: 1 },
    { label: "R", span: 1 },
    { label: "T", span: 1 },
    { label: "Y", span: 1 },
    { label: "U", span: 1 },
    { label: "I", span: 1 },
    { label: "O", span: 1 },
    { label: "P", span: 1 },
    { label: "[", secondary: "{", span: 1 },
    { label: "]", secondary: "}", span: 1 },
    { label: "\\", secondary: "|", span: 1.5 },
  ],
  [
    { label: "Caps Lock", span: 1.75, alignLeft: true },
    { label: "A", span: 1 },
    { label: "S", span: 1 },
    { label: "D", span: 1 },
    { label: "F", span: 1 },
    { label: "G", span: 1 },
    { label: "H", span: 1 },
    { label: "J", span: 1 },
    { label: "K", span: 1 },
    { label: "L", span: 1 },
    { label: ";", secondary: ":", span: 1 },
    { label: "'", secondary: "\"", span: 1 },
    { label: "Enter", icon: "enter", span: 2.25 },
  ],
  [
    { label: "⇧ Shift", span: 2.25, alignLeft: true },
    { label: "Z", span: 1 },
    { label: "X", span: 1 },
    { label: "C", span: 1 },
    { label: "V", span: 1 },
    { label: "B", span: 1 },
    { label: "N", span: 1 },
    { label: "M", span: 1 },
    { label: ",", secondary: "<", span: 1 },
    { label: ".", secondary: ">", span: 1 },
    { label: "/", secondary: "?", span: 1 },
    { label: "⇧ Shift", span: 1.75 },
    { label: "↑", icon: "up", span: 1 },
  ],
  [
    { label: "Ctrl", span: 1.25 },
    { label: "Fn", span: 1 },
    { label: "SUP", span: 1.15 },
    { label: "Alt", span: 1.1 },
    { label: "", span: 5.0 },
    { label: "Alt", span: 1 },
    { label: "Menu", icon: "menu", span: 1 },
    { label: "Ctrl", span: 1.5 },
    { label: "←", icon: "left", span: 1 },
    { label: "↓", icon: "down", span: 1 },
  ],
];

const NUMPAD_ROW_2: readonly KeyCapDef[] = [
  { label: "NumLk" },
  { label: "/" },
  { label: "*" },
  { label: "-" },
];

function renderKeyIcon(icon: KeyCapDef["icon"]) {
  switch (icon) {
    case "backspace":
      return (
        <svg viewBox="0 0 18 10" className="h-3 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 5H3M6 2L2.5 5 6 8" />
        </svg>
      );
    case "enter":
      return (
        <svg viewBox="0 0 18 12" className="h-3.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M15 2v5H3.5M6.5 4.2L3 7l3.5 2.8" />
        </svg>
      );
    case "menu":
      return (
        <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.2">
          <rect x="2" y="1.5" width="8" height="9" />
          <path d="M4 4.2h4M4 6.2h4M4 8.2h2.5" strokeLinecap="round" />
        </svg>
      );
    case "up":
      return <span className="text-[8px] leading-none">▲</span>;
    case "down":
      return <span className="text-[8px] leading-none">▼</span>;
    case "left":
      return <span className="text-[8px] leading-none">◀</span>;
    case "right":
      return <span className="text-[8px] leading-none">▶</span>;
    default:
      return null;
  }
}

const KEYCAP_VAR_STYLE: CSSProperties = {
  borderColor: "var(--uxf-kbd-border, rgba(55, 65, 81, 0.48))",
  color: "var(--uxf-kbd-text, rgba(107, 114, 128, 0.68))",
  background:
    "var(--uxf-kbd-key-bg, linear-gradient(180deg, rgba(16, 20, 27, 0.96) 0%, rgba(10, 12, 17, 0.98) 100%))",
  boxShadow: "var(--uxf-kbd-key-shadow, inset 0 1px 0 rgba(255, 255, 255, 0.03))",
};

function renderKeyContent(key: KeyCapDef, compactFn = false) {
  if (key.icon) {
    return renderKeyIcon(key.icon);
  }
  if (key.secondary) {
    return (
      <span className="flex flex-col items-center justify-center leading-[1.06]">
        <span className="text-[7.5px] opacity-85 xl:text-[8.5px]">{key.secondary}</span>
        <span className="text-[9px] xl:text-[10.5px]">{key.label}</span>
      </span>
    );
  }
  const textClass = compactFn
    ? "text-[7.5px] font-medium tracking-tight xl:text-[9px]"
    : key.label === "SUP"
      ? "text-[8px] font-semibold tracking-tight xl:text-[9.5px]"
      : key.label.length > 3
        ? "text-[8px] font-medium tracking-tight xl:text-[9.5px]"
        : "text-[9.5px] font-medium xl:text-[11px]";
  return <span className={textClass}>{key.label}</span>;
}

const KEY_BASE_CLASS =
  "relative flex select-none items-center overflow-hidden rounded-none border";

const KEY_HEIGHT_CLASS = "h-[33px] lg:h-[38px] xl:h-[45px] 2xl:h-[50px]";
const FN_HEIGHT_CLASS = "h-[20px] lg:h-[23px] xl:h-[27px] 2xl:h-[30px]";

function renderKey(
  keyId: string,
  key: KeyCapDef,
  extraClass: string,
  style?: CSSProperties,
  compactFn = false
) {
  return (
    <div
      key={keyId}
      style={{
        ...KEYCAP_VAR_STYLE,
        ...style,
      }}
      className={`${KEY_BASE_CLASS} ${
        key.alignLeft ? "justify-start px-1.5 xl:px-2" : "justify-center px-0.5"
      } ${extraClass}`}
    >
      {renderKeyContent(key, compactFn)}
    </div>
  );
}

/**
 * Full laptop keyboard preview styled phase-accurately from daemon CSS variables.
 */
export function KeyboardPreview() {
  return (
    <Panel className="mx-auto w-full max-w-[980px] overflow-visible p-2.5 lg:p-3.5 xl:max-w-[1120px] xl:p-4">
      <div
        aria-label="Visual backlit laptop keyboard preview"
        className="flex items-stretch gap-2 xl:gap-2.5"
      >
        {/* Left Main Block (~15u proportional width) */}
        <div className="flex min-w-0 flex-[15] flex-col gap-[3.5px] xl:gap-[4.5px]">
          <div className="grid grid-cols-16 gap-[3.5px] xl:gap-[4.5px]">
            {MAIN_FN_ROW.map((k, idx) =>
              renderKey(`mfn-${idx}`, k, FN_HEIGHT_CLASS, undefined, true)
            )}
          </div>

          {MAIN_BODY_ROWS.map((row, rIdx) => (
            <div key={`mrow-${rIdx}`} className="flex gap-[3.5px] xl:gap-[4.5px]">
              {row.map((k, cIdx) =>
                renderKey(
                  `m-${rIdx}-${cIdx}`,
                  k,
                  `${KEY_HEIGHT_CLASS} min-w-0`,
                  { flexGrow: k.span ?? 1, flexBasis: 0 }
                )
              )}
            </div>
          ))}
        </div>

        {/* Right Numpad Block (~4u proportional width) */}
        <div className="flex min-w-0 flex-[4] flex-col gap-[3.5px] xl:gap-[4.5px]">
          <div className="grid grid-cols-4 gap-[3.5px] xl:gap-[4.5px]">
            {NUMPAD_FN_ROW.map((k, idx) =>
              renderKey(`nfn-${idx}`, k, FN_HEIGHT_CLASS, undefined, true)
            )}
          </div>

          <div className="grid grid-cols-4 gap-[3.5px] xl:gap-[4.5px]">
            {NUMPAD_ROW_2.map((k, idx) =>
              renderKey(`nr2-${idx}`, k, KEY_HEIGHT_CLASS)
            )}
          </div>

          <div className="grid grid-cols-4 grid-rows-2 gap-[3.5px] xl:gap-[4.5px]">
            {renderKey("n-7", { label: "7" }, KEY_HEIGHT_CLASS)}
            {renderKey("n-8", { label: "8" }, KEY_HEIGHT_CLASS)}
            {renderKey("n-9", { label: "9" }, KEY_HEIGHT_CLASS)}
            {renderKey("n-plus", { label: "+" }, "row-span-2 h-full")}
            {renderKey("n-4", { label: "4" }, KEY_HEIGHT_CLASS)}
            {renderKey("n-5", { label: "5" }, KEY_HEIGHT_CLASS)}
            {renderKey("n-6", { label: "6" }, KEY_HEIGHT_CLASS)}
          </div>

          <div className="grid grid-cols-4 grid-rows-2 gap-[3.5px] xl:gap-[4.5px]">
            {renderKey("n-1", { label: "1" }, KEY_HEIGHT_CLASS)}
            {renderKey("n-2", { label: "2" }, KEY_HEIGHT_CLASS)}
            {renderKey("n-3", { label: "3" }, KEY_HEIGHT_CLASS)}
            {renderKey("n-ent", { label: "Enter" }, "row-span-2 h-full")}
            {renderKey("n-right", { label: "→", icon: "right" }, KEY_HEIGHT_CLASS)}
            {renderKey("n-0", { label: "0" }, KEY_HEIGHT_CLASS)}
            {renderKey("n-dot", { label: "." }, KEY_HEIGHT_CLASS)}
          </div>
        </div>
      </div>
    </Panel>
  );
}
