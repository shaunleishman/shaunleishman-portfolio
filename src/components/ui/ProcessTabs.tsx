"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { processSteps } from "@/content/projects";
import { processIcons } from "@/lib/icon-maps";
import { ProcessIllustration } from "@/components/illustrations/ProcessIllustration";
import { IconBadge } from "@/components/ui/IconBadge";

const PROCESS_PANEL_ID = "process-panel";

function nextProcessIndex(current: number, key: string, count: number) {
  switch (key) {
    case "ArrowDown":
    case "ArrowRight":
      return (current + 1) % count;
    case "ArrowUp":
    case "ArrowLeft":
      return (current - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

export function ProcessTabs() {
  const [active, setActive] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const onTabListKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const next = nextProcessIndex(active, event.key, processSteps.length);
    if (next === null) return;
    // Stop the testimonial window listener from changing slides on the same key.
    event.preventDefault();
    event.stopPropagation();
    setActive(next);
    tabRefs.current[next]?.focus({ preventScroll: true });
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-16 items-start">
      <div
        role="tablist"
        aria-orientation="vertical"
        aria-label="Design process steps"
        className="flex flex-col divide-y divide-[var(--color-border)]"
        onKeyDown={onTabListKeyDown}
      >
        {processSteps.map((step, index) => {
          const isSelected = active === index;
          const Icon = processIcons[index];
          return (
            <button
              key={step.number}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              role="tab"
              type="button"
              id={`process-tab-${index}`}
              aria-selected={isSelected}
              aria-controls={PROCESS_PANEL_ID}
              tabIndex={isSelected ? 0 : -1}
              className={cn(
                "flex cursor-pointer gap-4 py-6 text-left transition-colors duration-200 min-h-[44px]",
                isSelected
                  ? "text-[var(--color-text-primary)]"
                  : "text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]",
              )}
              onClick={() => setActive(index)}
            >
              {Icon && (
                <IconBadge
                  icon={Icon}
                  size="md"
                  variant={isSelected ? "accent" : "muted"}
                  className={cn(
                    "mt-0.5 motion-safe:transition-transform motion-safe:duration-300",
                    isSelected && "motion-safe:scale-105",
                  )}
                />
              )}
              <span className="flex gap-4 flex-1 min-w-0">
                <span className="text-h3 font-light tabular-nums shrink-0 w-8">
                  {step.number}
                </span>
                <span className="min-w-0">
                  <span className="block text-h4 font-semibold mb-2">{step.title}</span>
                  <span
                    aria-hidden={isSelected ? undefined : true}
                    className={cn(
                      "block text-body text-[var(--color-text-secondary)] lg:hidden motion-safe:transition-all motion-safe:duration-300",
                      // h-0 stays on without a motion-safe prefix so reduced motion
                      // still hides the unselected mobile descriptions.
                      isSelected ? "motion-safe:opacity-100" : "h-0 overflow-hidden motion-safe:opacity-0",
                    )}
                  >
                    {step.description}
                  </span>
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={PROCESS_PANEL_ID}
        aria-labelledby={`process-tab-${active}`}
        className="rounded-2xl bg-white border border-[var(--color-border)] p-6 lg:p-8 min-h-[280px] hidden lg:block"
      >
        <div className="motion-safe:animate-[fade-in_0.35s_ease-out]">
          <ProcessIllustration
            key={active}
            step={active}
            className="w-full mb-6 rounded-xl overflow-hidden"
          />
          <p className="text-label text-[var(--color-text-muted)] mb-3">
            Step {processSteps[active].number}
          </p>
          <h3 className="text-h3 font-semibold mb-3">{processSteps[active].title}</h3>
          <p className="text-body-lg text-[var(--color-text-secondary)]">
            {processSteps[active].description}
          </p>
        </div>
      </div>
    </div>
  );
}
