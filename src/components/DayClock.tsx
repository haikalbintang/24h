import { useLayoutEffect, useRef } from "react";
import { DAY_CLOCK_VIEW_LABEL, type DayClockView } from "@/data/dayClockView";

interface DayClockProps {
  clock: string;
  label: string;
  view: DayClockView;
  onToggle: () => void;
}

const MIN_LABEL_FONT_PX = 28;
const MAX_LABEL_FONT_PX = 112;

export default function DayClock({
  clock,
  label,
  view,
  onToggle,
}: DayClockProps) {
  const showingLabel = view === DAY_CLOCK_VIEW_LABEL;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (!showingLabel) {
      return;
    }

    const button = buttonRef.current;
    const labelEl = labelRef.current;

    if (!button || !labelEl) {
      return;
    }

    const fit = () => {
      const available = button.getBoundingClientRect().width;

      if (available <= 0) {
        return;
      }

      labelEl.style.fontSize = "10px";
      const needed = labelEl.getBoundingClientRect().width;

      if (needed <= 0) {
        labelEl.style.fontSize = "";
        return;
      }

      const nextSize = Math.max(
        MIN_LABEL_FONT_PX,
        Math.min(MAX_LABEL_FONT_PX, (10 * available) / needed),
      );

      labelEl.style.fontSize = `${nextSize}px`;
    };

    fit();

    if (typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(fit);
    observer.observe(button);

    return () => {
      observer.disconnect();
    };
  }, [label, showingLabel]);

  return (
    <section
      data-tour="day-clock"
      className="flex flex-1 flex-col items-center justify-center pt-4 pb-1 min-h-60"
    >
      <p className="text-xs font-medium tracking-[0.32em] text-neutral-500 uppercase">
        {showingLabel ? "Day label" : "Day clock"}
      </p>
      <button
        ref={buttonRef}
        type="button"
        onClick={onToggle}
        aria-label={showingLabel ? "Show day clock" : "Show day label"}
        title={showingLabel ? "Show day clock" : "Show day label"}
        className="mt-5 w-full max-w-full rounded-lg text-center text-neutral-50 transition-colors hover:text-neutral-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600"
      >
        {showingLabel ? (
          <span
            ref={labelRef}
            className="inline-block whitespace-nowrap leading-none font-semibold tracking-tight"
          >
            {label}
          </span>
        ) : (
          <span
            role="timer"
            aria-live="off"
            aria-label="Day clock"
            className="block font-mono text-[clamp(3.5rem,16vw,10rem)] leading-none font-semibold tracking-tight tabular-nums"
          >
            {clock}
          </span>
        )}
      </button>
    </section>
  );
}
