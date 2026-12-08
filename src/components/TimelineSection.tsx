import { useState } from "react";
import { formatClock } from "@/domain/day";
import {
  UNACCOUNTED_VISUAL_COLOUR,
  getLabelColour,
  isUnaccountedLabelId,
} from "@/domain/labels";
import type { Block } from "@/domain/blocks";
import type { Label } from "@/domain/labels";
import {
  labelTotalsForDay,
  timelineSegmentsForDay,
  timelineWindowAround,
  unaccountedMsForDay,
} from "@/domain/totals";

const HOUR_MS = 60 * 60 * 1000;
const MIN_VISIBLE_HOURS = 1;
const MAX_VISIBLE_HOURS = 24;
const TICK_COUNT = 5;

function formatMinutes(ms: number): string {
  const minutes = Math.round(ms / 60000);
  return `${minutes} minute${minutes === 1 ? "" : "s"}`;
}

function formatHoursMinutes(ms: number): string {
  const totalMinutes = Math.round(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

export interface TimelineSectionProps {
  labels: Label[];
  blocks: Block[];
  now: number;
  dayStart: number;
  dayEnd: number;
}

export default function TimelineSection({
  labels,
  blocks,
  now,
  dayStart,
  dayEnd,
}: TimelineSectionProps) {
  const [visibleHours, setVisibleHours] = useState(MAX_VISIBLE_HOURS);
  // Panning freezes the window's centre; switching Days or zooming releases it
  // so the window follows the current second again.
  const [pannedCenter, setPannedCenter] = useState<{
    dayStart: number;
    at: number | null;
  }>({ dayStart, at: null });
  const center =
    pannedCenter.dayStart === dayStart ? pannedCenter.at : null;

  const window = timelineWindowAround(
    dayStart,
    dayEnd,
    center ?? now,
    visibleHours * HOUR_MS,
  );
  const windowMs = window.end - window.start;
  const canPanEarlier = window.start > dayStart;
  const canPanLater = window.end < dayEnd;

  const panBy = (fraction: number) => {
    setPannedCenter({
      dayStart,
      at: window.start + windowMs * (0.5 + fraction),
    });
  };

  const segments = timelineSegmentsForDay(blocks, dayStart, dayEnd, now, labels)
    .map((segment) => ({
      ...segment,
      start: Math.max(segment.start, window.start),
      end: Math.min(segment.end, window.end),
    }))
    .filter((segment) => segment.end > segment.start);

  const dayTotals = labelTotalsForDay(blocks, dayStart, dayEnd, now, labels);
  const dayUnaccounted = unaccountedMsForDay(
    blocks,
    dayStart,
    dayEnd,
    now,
    labels,
  );

  const futureStart = Math.min(now, dayEnd);
  const showFuture = futureStart < window.end;
  const futureFrom = Math.max(futureStart, window.start);

  const ticks = Array.from(
    { length: TICK_COUNT },
    (_, index) => window.start + (index / (TICK_COUNT - 1)) * windowMs,
  );

  return (
    <section
      data-tour="timeline"
      aria-labelledby="timeline-heading"
      className="grid gap-3 border-t border-neutral-800 py-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2
          id="timeline-heading"
          className="text-xs font-semibold tracking-[0.28em] text-neutral-400 uppercase"
        >
          Timeline
        </h2>
        <label
          htmlFor="timeline-zoom"
          className="flex items-center gap-2 text-xs text-neutral-400"
        >
          <span>Zoom</span>
          <input
            id="timeline-zoom"
            type="range"
            min={MIN_VISIBLE_HOURS}
            max={MAX_VISIBLE_HOURS}
            step={1}
            value={MAX_VISIBLE_HOURS + MIN_VISIBLE_HOURS - visibleHours}
            onChange={(event) => {
              setVisibleHours(
                MAX_VISIBLE_HOURS +
                  MIN_VISIBLE_HOURS -
                  Number(event.target.value),
              );
              setPannedCenter({ dayStart, at: null });
            }}
            aria-label="Timeline zoom"
            aria-valuetext={`${visibleHours} hour${visibleHours === 1 ? "" : "s"} visible`}
            className="w-28 accent-neutral-300 sm:w-36"
          />
          <span
            aria-hidden="true"
            className="w-8 text-right font-mono tabular-nums"
          >
            {visibleHours}h
          </span>
        </label>
      </div>

      <div className="flex items-start gap-2">
        <button
          type="button"
          aria-label="Show earlier time"
          disabled={!canPanEarlier}
          onClick={() => panBy(-0.25)}
          className="flex h-10 w-8 shrink-0 items-center justify-center rounded-lg border border-neutral-700 text-lg text-neutral-200 hover:border-neutral-500 hover:text-neutral-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <span aria-hidden="true">&lsaquo;</span>
        </button>
        <div className="grid min-w-0 flex-1 gap-3">
          <ul
            aria-label="Timeline"
            className="relative h-10 w-full overflow-hidden rounded-lg border border-neutral-700 bg-neutral-950"
          >
            {segments.map((segment) => {
              const label = segment.labelId
                ? labels.find(
                    (candidate) => candidate.id === segment.labelId,
                  )
                : undefined;
              const left =
                ((segment.start - window.start) / windowMs) * 100;
              const width =
                ((segment.end - segment.start) / windowMs) * 100;
              const backgroundColor = isUnaccountedLabelId(segment.labelId)
                ? UNACCOUNTED_VISUAL_COLOUR
                : label
                  ? getLabelColour(label.colourId).value
                  : undefined;
              const segmentName = isUnaccountedLabelId(segment.labelId)
                ? "Unaccounted"
                : (label?.name ?? "Unknown");
              const segmentMs = segment.end - segment.start;
              const dayTotal = isUnaccountedLabelId(segment.labelId)
                ? dayUnaccounted
                : segment.labelId
                  ? (dayTotals.get(segment.labelId) ?? 0)
                  : 0;
              const segmentSummary = [
                `${segmentName}: ${formatClock(segment.start - dayStart)} - ${formatClock(segment.end - dayStart)}`,
                formatMinutes(segmentMs),
                `Day total: ${formatHoursMinutes(dayTotal)}`,
              ].join("\n");

              return (
                <li
                  key={`${segment.labelId}-${segment.start}`}
                  data-label={segment.labelId ?? undefined}
                  aria-label={segmentSummary}
                  title={segmentSummary}
                  className="absolute top-0 h-full forced-color-adjust-none"
                  style={{
                    left: `${left}%`,
                    width: `${width}%`,
                    backgroundColor,
                  }}
                />
              );
            })}
            {showFuture ? (
              <li
                data-future="true"
                aria-label="Future"
                className="absolute top-0 h-full forced-color-adjust-none"
                style={{
                  left: `${((futureFrom - window.start) / windowMs) * 100}%`,
                  width: `${((window.end - futureFrom) / windowMs) * 100}%`,
                  backgroundImage:
                    "repeating-linear-gradient(135deg, #404040 0 2px, transparent 2px 8px)",
                  opacity: 0.6,
                }}
              />
            ) : null}
          </ul>
          <div
            aria-hidden="true"
            className="flex justify-between font-mono text-xs text-neutral-500"
          >
            {ticks.map((tick) => (
              <span key={tick}>
                {formatClock(tick - dayStart).slice(0, 5)}
              </span>
            ))}
          </div>
        </div>
        <button
          type="button"
          aria-label="Show later time"
          disabled={!canPanLater}
          onClick={() => panBy(0.25)}
          className="flex h-10 w-8 shrink-0 items-center justify-center rounded-lg border border-neutral-700 text-lg text-neutral-200 hover:border-neutral-500 hover:text-neutral-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <span aria-hidden="true">&rsaquo;</span>
        </button>
      </div>
    </section>
  );
}
