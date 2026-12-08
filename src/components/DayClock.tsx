import { DAY_CLOCK_VIEW_LABEL, type DayClockView } from "@/data/dayClockView";

interface DayClockProps {
  clock: string;
  label: string;
  view: DayClockView;
  onToggle: () => void;
}

export default function DayClock({
  clock,
  label,
  view,
  onToggle,
}: DayClockProps) {
  const showingLabel = view === DAY_CLOCK_VIEW_LABEL;

  return (
    <section
      data-tour="day-clock"
      className="flex flex-1 flex-col items-center justify-center pt-4 pb-1 min-h-60"
    >
      <p className="text-xs font-medium tracking-[0.32em] text-neutral-500 uppercase">
        {showingLabel ? "Day label" : "Day clock"}
      </p>
      <button
        type="button"
        onClick={onToggle}
        aria-label={showingLabel ? "Show day clock" : "Show day label"}
        title={showingLabel ? "Show day clock" : "Show day label"}
        className="mt-5 rounded-lg text-center text-neutral-50 transition-colors hover:text-neutral-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600"
      >
        {showingLabel ? (
          <span className="block text-3xl text-[clamp(3.5rem,16vw,5rem)] leading-tight font-semibold tracking-tight">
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
