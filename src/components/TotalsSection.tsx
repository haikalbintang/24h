import { useState } from "react";
import { DAY_MS, formatClock, formatCompactDayLabel } from "@/domain/day";
import {
  UNACCOUNTED_MARKER_CLASS,
  UNACCOUNTED_VISUAL_COLOUR,
  getLabelColour,
  isLabelArchived,
  isUnaccountedLabelId,
} from "@/domain/labels";
import type { Block } from "@/domain/blocks";
import type { Label, LabelId } from "@/domain/labels";
import {
  labelTotalsForDay,
  sevenDayTotals,
  timelineSegmentsForDay,
  unaccountedMsForDay,
} from "@/domain/totals";
import {
  TOTALS_CHART_MODE_CHRONOLOGICAL,
  TOTALS_CHART_MODE_TOTALS,
  TOTALS_CHART_SPAN_12H,
  TOTALS_CHART_SPAN_24H,
  type TotalsChartMode,
  type TotalsChartSpan,
} from "@/data/totalsChart";

function formatScale(ms: number): string {
  const totalMinutes = Math.round(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h${minutes}m`;
}

const chartSelectClass =
  "min-h-8 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-neutral-200 transition-colors hover:border-neutral-500 focus:border-neutral-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600";

function totalsBackground(
  labels: Label[],
  totals: Map<LabelId, number>,
  unaccounted: number,
  windowMs: number,
): string | undefined {
  if (windowMs <= 0) return undefined;

  const sortedLabels = labels
    .filter(
      (label) => !isUnaccountedLabelId(label.id) && !isLabelArchived(label),
    )
    .sort((a, b) => (totals.get(b.id) ?? 0) - (totals.get(a.id) ?? 0));

  const stops: string[] = [];
  let cumulative = 0;

  for (const label of sortedLabels) {
    const ms = totals.get(label.id) ?? 0;
    if (ms <= 0) continue;
    const startPct = (cumulative / windowMs) * 100;
    cumulative += ms;
    const endPct = (cumulative / windowMs) * 100;
    stops.push(
      `${getLabelColour(label.colourId).value} ${startPct}% ${endPct}%`,
    );
  }

  if (unaccounted > 0) {
    const startPct = (cumulative / windowMs) * 100;
    cumulative += unaccounted;
    const endPct = (cumulative / windowMs) * 100;
    stops.push(`${UNACCOUNTED_VISUAL_COLOUR} ${startPct}% ${endPct}%`);
  }

  if (cumulative < windowMs) {
    const endPct = (cumulative / windowMs) * 100;
    stops.push(`transparent ${endPct}% 100%`);
  }

  return stops.length > 0 ? `conic-gradient(${stops.join(", ")})` : undefined;
}

function chronologicalBackground(
  blocks: Block[],
  labels: Label[],
  windowStart: number,
  windowEnd: number,
  now: number,
): string | undefined {
  const windowMs = windowEnd - windowStart;
  if (windowMs <= 0) return undefined;

  const labelsById = new Map(labels.map((label) => [label.id, label]));
  const segments = timelineSegmentsForDay(
    blocks,
    windowStart,
    windowEnd,
    now,
    labels,
  );
  const stops: string[] = [];
  let cursor = 0;

  for (const segment of segments) {
    const segmentStart = Math.min(
      100,
      Math.max(cursor, ((segment.start - windowStart) / windowMs) * 100),
    );
    const segmentEnd = Math.min(
      100,
      ((segment.end - windowStart) / windowMs) * 100,
    );

    if (segmentEnd <= segmentStart) continue;

    if (segmentStart > cursor) {
      stops.push(`transparent ${cursor}% ${segmentStart}%`);
    }

    const label = segment.labelId ? labelsById.get(segment.labelId) : undefined;
    const colour = isUnaccountedLabelId(segment.labelId)
      ? UNACCOUNTED_VISUAL_COLOUR
      : label
        ? getLabelColour(label.colourId).value
        : "transparent";

    stops.push(`${colour} ${segmentStart}% ${segmentEnd}%`);
    cursor = segmentEnd;
  }

  if (cursor < 100) {
    stops.push(`transparent ${cursor}% 100%`);
  }

  return stops.length > 0 ? `conic-gradient(${stops.join(", ")})` : undefined;
}

export interface TotalsSectionProps {
  labels: Label[];
  activeLabelId?: LabelId | null;
  blocks: Block[];
  anchor: number;
  now: number;
  dayStart: number;
  dayEnd: number;
  chartMode: TotalsChartMode;
  chartSpan: TotalsChartSpan;
  onChartModeChange: (mode: TotalsChartMode) => void;
  onChartSpanChange: (span: TotalsChartSpan) => void;
}

export default function TotalsSection(props: TotalsSectionProps) {
  const [isSevenDayOpen, setIsSevenDayOpen] = useState(false);
  const totals = labelTotalsForDay(
    props.blocks,
    props.dayStart,
    props.dayEnd,
    props.now,
    props.labels,
  );
  const unaccounted = unaccountedMsForDay(
    props.blocks,
    props.dayStart,
    props.dayEnd,
    props.now,
    props.labels,
  );
  const selectedDayIndex = Math.round((props.dayStart - props.anchor) / DAY_MS);
  const seven = sevenDayTotals(
    props.blocks,
    props.anchor,
    selectedDayIndex,
    props.now,
    props.labels,
  );
  const dayHeaders = seven.map((day) => ({
    dayIndex: day.dayIndex,
    label: formatCompactDayLabel(
      props.anchor + day.dayIndex * DAY_MS + DAY_MS / 2,
    ),
  }));

  type SevenDayRow = {
    key: string;
    name: string;
    colourId?: Label["colourId"];
    unaccounted?: boolean;
    dailyMs: number[];
    totalMs: number;
  };

  const byLabel = new Map<LabelId, number[]>();
  for (let i = 0; i < seven.length; i++) {
    for (const [labelId, ms] of seven[i].totals.entries()) {
      if (!ms) continue;
      let arr = byLabel.get(labelId);
      if (!arr) {
        arr = Array(seven.length).fill(0) as number[];
        byLabel.set(labelId, arr);
      }
      arr[i] = ms;
    }
  }

  const labelRows: SevenDayRow[] = Array.from(byLabel.entries())
    .map(([labelId, dailyMs]) => {
      const label = props.labels.find((l) => l.id === labelId);
      return {
        key: labelId,
        name: label?.name ?? labelId,
        colourId: label?.colourId,
        dailyMs,
        totalMs: dailyMs.reduce((a, b) => a + b, 0),
      };
    })
    .sort((a, b) => b.totalMs - a.totalMs);

  const unaccountedDaily = seven.map((d) => d.unaccounted);
  const unaccountedRow: SevenDayRow = {
    key: "unaccounted",
    name: "Unaccounted",
    unaccounted: true,
    dailyMs: unaccountedDaily,
    totalMs: unaccountedDaily.reduce((a, b) => a + b, 0),
  };

  const runningLabelId =
    props.activeLabelId !== undefined
      ? props.activeLabelId
      : (props.blocks.find((block) => block.end === null)?.labelId ?? null);

  // Sort labels descending by total duration
  const sortedLabels = props.labels
    .filter(
      (label) => !isUnaccountedLabelId(label.id) && !isLabelArchived(label),
    )
    .sort((a, b) => {
      const totalA = totals.get(a.id) ?? 0;
      const totalB = totals.get(b.id) ?? 0;
      return totalB - totalA;
    });

  const isSplit = props.chartSpan === TOTALS_CHART_SPAN_12H;
  const halfDayMs = (props.dayEnd - props.dayStart) / 2;
  const chartWindows = isSplit
    ? [
        {
          key: "first",
          start: props.dayStart,
          end: props.dayStart + halfDayMs,
          label: "First 12 hours",
        },
        {
          key: "second",
          start: props.dayStart + halfDayMs,
          end: props.dayEnd,
          label: "Second 12 hours",
        },
      ]
    : [
        {
          key: "day",
          start: props.dayStart,
          end: props.dayEnd,
          label: "Selected day",
        },
      ];

  const chartViews = chartWindows.map((window) => {
    const background =
      props.chartMode === TOTALS_CHART_MODE_CHRONOLOGICAL
        ? chronologicalBackground(
            props.blocks,
            props.labels,
            window.start,
            window.end,
            props.now,
          )
        : totalsBackground(
            props.labels,
            labelTotalsForDay(
              props.blocks,
              window.start,
              window.end,
              props.now,
              props.labels,
            ),
            unaccountedMsForDay(
              props.blocks,
              window.start,
              window.end,
              props.now,
              props.labels,
            ),
            window.end - window.start,
          );

    const ariaLabel =
      props.chartMode === TOTALS_CHART_MODE_CHRONOLOGICAL
        ? isSplit
          ? `${window.label} chronological pie chart`
          : "Selected day chronological pie chart"
        : isSplit
          ? `${window.label} pie chart`
          : "Selected day pie chart";

    return { ...window, background, ariaLabel };
  });

  return (
    <section
      aria-labelledby="totals-heading"
      className="mt-6 border-t border-neutral-800 pt-6"
    >
      <h2
        id="totals-heading"
        className="text-xs font-semibold tracking-[0.28em] text-neutral-400 uppercase"
      >
        Totals
      </h2>

      <div id="totals-panel" data-tour="totals">
        <div
          className={`mt-4 grid gap-4 rounded-xl border border-neutral-800 bg-neutral-900/60 p-8 sm:px-8 ${
            isSplit
              ? "grid-cols-1 sm:grid-cols-3"
              : "grid-cols-1 sm:grid-cols-2"
          }`}
        >
          <div className="col-span-full flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-neutral-400">
              <span>View</span>
              <select
                aria-label="Totals chart view"
                value={props.chartMode}
                onChange={(event) =>
                  props.onChartModeChange(event.target.value as TotalsChartMode)
                }
                className={chartSelectClass}
              >
                <option value={TOTALS_CHART_MODE_CHRONOLOGICAL}>
                  Chronological
                </option>
                <option value={TOTALS_CHART_MODE_TOTALS}>Totals</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-xs text-neutral-400">
              <span>Range</span>
              <select
                aria-label="Totals chart range"
                value={props.chartSpan}
                onChange={(event) =>
                  props.onChartSpanChange(event.target.value as TotalsChartSpan)
                }
                className={chartSelectClass}
              >
                <option value={TOTALS_CHART_SPAN_12H}>12h</option>
                <option value={TOTALS_CHART_SPAN_24H}>24h</option>
              </select>
            </label>
          </div>
          {chartViews.map((chart) => (
            <div
              key={chart.key}
              className="flex min-w-0 flex-col items-center justify-center gap-1.5 mt-1.5"
            >
              {isSplit ? (
                <p className="text-xs font-medium text-neutral-400 mb-1.5">
                  {chart.label}
                </p>
              ) : null}
              <div
                role="img"
                aria-label={chart.ariaLabel}
                className={`aspect-square w-full shrink-0 rounded-full border border-neutral-700 bg-neutral-950 shadow-inner forced-color-adjust-none ${
                  isSplit
                    ? "max-w-48 sm:h-40 sm:w-40 sm:max-w-none md:h-48 md:w-48 lg:h-64 lg:w-64"
                    : "max-w-64 sm:h-56 sm:w-56 sm:max-w-none md:h-72 md:w-72 lg:h-86 lg:w-86"
                }`}
                style={{ backgroundImage: chart.background }}
              />
            </div>
          ))}
          <div className="grid min-w-0 gap-2 pl-1.5">
            <div className="flex items-center justify-between gap-3 px-3 text-[11px] font-medium tracking-wider text-neutral-500 uppercase">
              <span>Labels</span>
              <span>Duration</span>
            </div>
            <ul aria-label="Selected day totals" className="grid gap-2">
              {sortedLabels.map((label) => {
                const isActive = label.id === runningLabelId;

                return (
                  <li
                    key={label.id}
                    data-active={isActive ? "true" : undefined}
                    className={`flex items-center justify-between gap-3 py-1.5 text-sm ${
                      isActive
                        ? "rounded-lg border border-neutral-700 bg-neutral-800/80 px-3 font-medium text-neutral-50"
                        : "text-neutral-200 px-3"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="h-3 w-3 shrink-0 rounded-full forced-color-adjust-none"
                        style={{
                          backgroundColor: getLabelColour(label.colourId).value,
                        }}
                      />
                      <span className="truncate">{label.name}: </span>
                    </span>
                    <span className="shrink-0 font-mono text-xs tabular-nums sm:text-sm">
                      {formatClock(totals.get(label.id) ?? 0)}
                    </span>
                  </li>
                );
              })}
              <li className="px-3 flex items-center justify-between gap-3 border-t border-neutral-800 pt-3 text-sm text-neutral-400">
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`h-3 w-3 shrink-0 forced-color-adjust-none ${UNACCOUNTED_MARKER_CLASS}`}
                  />
                  <span className="truncate">Unaccounted: </span>
                </span>
                <span className="shrink-0 font-mono text-xs tabular-nums sm:text-sm">
                  {formatClock(unaccounted)}
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-4 grid gap-3 rounded-xl border border-neutral-800 bg-neutral-900/60 p-5">
          <h3 className="text-sm font-semibold text-neutral-200">
            <button
              type="button"
              aria-expanded={isSevenDayOpen}
              aria-controls="seven-day-totals-panel"
              onClick={() => setIsSevenDayOpen((open) => !open)}
              className="flex min-h-6 w-full items-center gap-2 py-1 text-left hover:text-neutral-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600"
            >
              <span
                aria-hidden="true"
                className={`inline-block motion-safe:transition-transform ${isSevenDayOpen ? "rotate-90" : ""}`}
              >
                ▸
              </span>
              Seven day totals
            </button>
          </h3>
          {isSevenDayOpen ? (
            <div
              id="seven-day-totals-panel"
              tabIndex={0}
              className="overflow-x-auto overflow-y-hidden rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600"
            >
              <div
                aria-label="Seven day totals"
                role="table"
                className="grid min-w-[36rem] gap-3 text-sm"
              >
                <div
                  role="row"
                  className="grid items-end gap-2 text-[11px] font-medium text-neutral-500"
                  style={{
                    gridTemplateColumns:
                      "minmax(6rem, 1.2fr) minmax(3rem, auto) repeat(7, minmax(2.25rem, 1fr)) minmax(3.5rem, auto) minmax(3.5rem, auto)",
                  }}
                >
                  <span role="columnheader">Label</span>
                  <span role="columnheader" className="text-right">
                    Scale
                  </span>
                  {dayHeaders.map((day) => (
                    <span
                      key={day.dayIndex}
                      role="columnheader"
                      className="text-center"
                      title={day.label}
                    >
                      {day.label}
                    </span>
                  ))}
                  <span role="columnheader" className="pl-2 text-right">
                    Avg
                  </span>
                  <span role="columnheader" className="pl-2 text-right">
                    Total
                  </span>
                </div>
                {[...labelRows, unaccountedRow].map((row) => {
                  const maxDailyMs = Math.max(...row.dailyMs, 0);

                  return (
                    <div
                      key={row.key}
                      role="row"
                      className="grid items-center gap-2 border-t border-neutral-800 pt-3"
                      style={{
                        gridTemplateColumns:
                          "minmax(6rem, 1.2fr) minmax(3rem, auto) repeat(7, minmax(2.25rem, 1fr)) minmax(3.5rem, auto) minmax(3.5rem, auto)",
                      }}
                    >
                      <span
                        role="cell"
                        className="flex min-w-0 items-center gap-2 text-neutral-200"
                      >
                        <span
                          aria-hidden="true"
                          className={
                            row.unaccounted
                              ? `h-3 w-3 shrink-0 forced-color-adjust-none ${UNACCOUNTED_MARKER_CLASS}`
                              : "h-3 w-3 shrink-0 rounded-full forced-color-adjust-none"
                          }
                          style={
                            row.unaccounted || !row.colourId
                              ? undefined
                              : {
                                  backgroundColor: getLabelColour(row.colourId)
                                    .value,
                                }
                          }
                        />
                        <span className="truncate">{row.name}</span>
                      </span>
                      <span
                        role="cell"
                        aria-label={`${row.name} scale: 0 to ${formatClock(maxDailyMs)}`}
                        className="flex h-40 flex-col justify-between border-r border-neutral-800 pr-2 text-right font-sans text-[11px] font-medium leading-none tabular-nums text-neutral-500 sm:font-mono sm:text-xs sm:font-normal"
                      >
                        <span aria-hidden="true">
                          {formatScale(maxDailyMs)}
                        </span>
                        <span aria-hidden="true">
                          {formatScale(maxDailyMs / 2)}
                        </span>
                        <span aria-hidden="true">0</span>
                      </span>
                      {row.dailyMs.map((ms, i) => {
                        const heightPct =
                          maxDailyMs > 0
                            ? Math.max(
                                0,
                                Math.min(100, (ms / maxDailyMs) * 100),
                              )
                            : 0;
                        // Text fits inside the bar once it is at least ~1/5 of the column height.
                        const labelInside = heightPct >= 20;
                        const totalMinutes = Math.round(ms / 60000);
                        const hours = Math.floor(totalMinutes / 60);
                        const minutes = totalMinutes % 60;

                        return (
                          <span
                            key={dayHeaders[i].dayIndex}
                            role="cell"
                            aria-label={`${dayHeaders[i].label}: ${formatClock(ms)}`}
                            className="relative h-40 w-11/12 justify-self-center rounded-sm bg-neutral-950/80"
                            title={`${dayHeaders[i].label}: ${formatClock(ms)}`}
                          >
                            <span
                              aria-hidden="true"
                              className="absolute inset-x-0 bottom-0 rounded-sm forced-color-adjust-none"
                              style={{
                                height: `${heightPct}%`,
                                minHeight: ms > 0 ? "2px" : undefined,
                                backgroundColor: row.unaccounted
                                  ? UNACCOUNTED_VISUAL_COLOUR
                                  : row.colourId
                                    ? getLabelColour(row.colourId).value
                                    : undefined,
                              }}
                            />
                            {ms > 0 ? (
                              <span
                                aria-hidden="true"
                                className={`absolute inset-x-0 flex justify-center font-sans text-[11px] font-medium leading-tight tabular-nums sm:font-mono sm:text-xs sm:font-normal sm:leading-none ${
                                  labelInside
                                    ? "bottom-1 text-neutral-50 [text-shadow:0_1px_2px_rgba(0,0,0,0.9)]"
                                    : "text-neutral-400"
                                }`}
                                style={
                                  labelInside
                                    ? undefined
                                    : {
                                        bottom: `calc(${heightPct}% + 0.25rem)`,
                                      }
                                }
                              >
                                {hours > 0 && minutes > 0 ? (
                                  <span className="flex flex-col items-center leading-tight sm:flex-row sm:justify-center sm:leading-none">
                                    <span>{hours}h</span>
                                    <span>{minutes}m</span>
                                  </span>
                                ) : (
                                  <span>{formatScale(ms)}</span>
                                )}
                              </span>
                            ) : null}
                          </span>
                        );
                      })}
                      <span
                        role="cell"
                        className="pl-2 text-right font-mono text-xs tabular-nums text-neutral-400"
                      >
                        {formatClock(Math.round(row.totalMs / seven.length))}
                      </span>
                      <span
                        role="cell"
                        className="pl-2 text-right font-mono text-xs tabular-nums text-neutral-200"
                      >
                        {formatClock(row.totalMs)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
