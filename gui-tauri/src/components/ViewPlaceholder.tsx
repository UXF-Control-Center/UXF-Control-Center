import type { NavSection } from "../types/navigation";
import { Panel, StatusDot } from "./ui";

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
          className="text-[21px] font-semibold tracking-tight text-[var(--uxf-text-primary)] xl:text-[23px]"
        >
          {section.label}
        </h2>
        <div className="mt-3 flex items-center">
          <div className="h-[2px] w-24 bg-[var(--uxf-accent-cyan)]" />
          <div className="h-[1px] flex-1 bg-[var(--uxf-border-divider)]" />
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center">
        <Panel className="w-full max-w-xl p-7 xl:p-8">
          <div className="mb-4 flex items-center justify-between gap-3 border-b border-[var(--uxf-border-divider)] pb-3.5">
            <span className="uxf-label-micro text-[var(--uxf-accent-cyan)]">
              {section.label}
            </span>
            <span className="inline-flex items-center border border-[var(--uxf-badge-passed-border)] bg-[var(--uxf-badge-passed-bg)] px-3 py-1">
              <StatusDot tone="lime" label="COMING SOON" />
            </span>
          </div>

          <p className="text-[18px] font-semibold text-[var(--uxf-text-primary)] xl:text-[20px]">
            {section.placeholderHeading}
          </p>
          <p className="mt-2.5 text-[14.5px] leading-relaxed text-[var(--uxf-text-muted)] xl:text-[15.5px]">
            {section.placeholderNote}
          </p>
        </Panel>
      </div>
    </section>
  );
}
