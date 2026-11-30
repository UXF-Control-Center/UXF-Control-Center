import type { NavSection } from "../types/navigation";

interface ViewPlaceholderProps {
  section: NavSection;
}

export function ViewPlaceholder({ section }: ViewPlaceholderProps) {
  return (
    <section
      aria-labelledby="section-heading"
      className="flex h-full flex-col"
    >
      <div className="mb-6">
        <h2
          id="section-heading"
          className="text-lg font-medium tracking-wide text-[var(--uxf-text-primary)]"
        >
          {section.label}
        </h2>
        <div className="mt-2.5 flex items-center">
          <div className="h-[2px] w-20 bg-[#00d8ff]" />
          <div className="h-[1px] flex-1 bg-[var(--uxf-border)]" />
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center">
        <div className="w-full max-w-lg rounded border border-[var(--uxf-border-card)] bg-[var(--uxf-bg-card)] p-6 shadow-[var(--uxf-card-shadow)]">
          <div className="mb-3 flex items-center justify-between gap-3 border-b border-[var(--uxf-border-divider)] pb-3">
            <span className="text-[11px] font-semibold tracking-[0.16em] text-[var(--uxf-accent-sky)] uppercase">
              {section.label}
            </span>
            <span className="rounded border border-[var(--uxf-border)] bg-[var(--uxf-bg-subtle)] px-2.5 py-0.5 font-mono text-[10px] tracking-[0.08em] text-[var(--uxf-accent-lime)] uppercase">
              Coming Soon
            </span>
          </div>

          <p className="text-base font-semibold text-[var(--uxf-text-primary)]">
            {section.placeholderHeading}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uxf-text-muted)]">
            {section.placeholderNote}
          </p>
        </div>
      </div>
    </section>
  );
}
