import { DAY_MS } from "./day";
import type { Block } from "./blocks";
import { isLabelArchived, isUnaccountedLabelId } from "./labels";
import type { Label, LabelId } from "./labels";

export interface DayTotals {
  dayIndex: number;
  totals: Map<LabelId, number>;
  unaccounted: number;
}

export interface TimelineSegment {
  labelId: LabelId | null;
  start: number;
  end: number;
}

function getArchivedLabelIds(labels: Label[]): Set<LabelId> {
  const set = new Set<LabelId>();
  for (const label of labels) {
    if (isLabelArchived(label)) {
      set.add(label.id);
    }
  }
  return set;
}

export function dayBounds(anchor: number, dayIndex: number) {
  const dayStart = anchor + dayIndex * DAY_MS;
  return { dayStart, dayEnd: dayStart + DAY_MS };
}

export function elapsedMsForDay(dayStart: number, dayEnd: number, now: number) {
  return Math.max(0, Math.min(now, dayEnd) - dayStart);
}

export function blocksInDay(
  blocks: Block[],
  dayStart: number,
  dayEnd: number
): Block[] {
  return blocks.filter(
    (block) => block.start < dayEnd && (block.end ?? Infinity) > dayStart
  );
}

export function clippedBlockMs(
  block: Block,
  dayStart: number,
  dayEnd: number,
  now: number
): number {
  const end = Math.min(block.end ?? now, dayEnd, now);
  const start = Math.max(block.start, dayStart);
  return Math.max(0, end - start);
}

export function accountedMsForDay(
  blocks: Block[],
  dayStart: number,
  dayEnd: number,
  now: number,
  labels: Label[]
): number {
  const archivedLabelIds = getArchivedLabelIds(labels);
  let total = 0;
  for (const block of blocksInDay(blocks, dayStart, dayEnd)) {
    if (isUnaccountedLabelId(block.labelId) || archivedLabelIds.has(block.labelId)) {
      continue;
    }
    total += clippedBlockMs(block, dayStart, dayEnd, now);
  }
  return total;
}

export function labelTotalsForDay(
  blocks: Block[],
  dayStart: number,
  dayEnd: number,
  now: number,
  labels: Label[]
): Map<LabelId, number> {
  const archivedLabelIds = getArchivedLabelIds(labels);
  const totals = new Map<LabelId, number>();

  for (const block of blocksInDay(blocks, dayStart, dayEnd)) {
    if (isUnaccountedLabelId(block.labelId) || archivedLabelIds.has(block.labelId)) {
      continue;
    }

    const ms = clippedBlockMs(block, dayStart, dayEnd, now);
    totals.set(block.labelId, (totals.get(block.labelId) ?? 0) + ms);
  }

  return totals;
}

export function unaccountedMsForDay(
  blocks: Block[],
  dayStart: number,
  dayEnd: number,
  now: number,
  labels: Label[]
): number {
  const elapsed = elapsedMsForDay(dayStart, dayEnd, now);
  return Math.max(
    0,
    elapsed - accountedMsForDay(blocks, dayStart, dayEnd, now, labels)
  );
}

export function sevenDayTotals(
  blocks: Block[],
  anchor: number,
  selectedDayIndex: number,
  now: number,
  labels: Label[]
): DayTotals[] {
  const result: DayTotals[] = [];

  for (let offset = 6; offset >= 0; offset--) {
    const dayIndex = selectedDayIndex - offset;
    const { dayStart, dayEnd } = dayBounds(anchor, dayIndex);

    result.push({
      dayIndex,
      totals: labelTotalsForDay(blocks, dayStart, dayEnd, now, labels),
      unaccounted: unaccountedMsForDay(blocks, dayStart, dayEnd, now, labels),
    });
  }

  return result;
}

export interface TimelineWindow {
  start: number;
  end: number;
}

/**
 * The slice of a Day shown by the Timeline. The window is centred on `center`
 * (normally the current second) and clamped to the Day.
 */
export function timelineWindowAround(
  dayStart: number,
  dayEnd: number,
  center: number,
  visibleMs: number
): TimelineWindow {
  const dayMs = dayEnd - dayStart;
  const span = Math.max(0, Math.min(visibleMs, dayMs));

  if (span >= dayMs) {
    return { start: dayStart, end: dayEnd };
  }

  const clampedCenter = Math.min(Math.max(center, dayStart), dayEnd);
  let start = clampedCenter - span / 2;
  let end = clampedCenter + span / 2;

  if (start < dayStart) {
    start = dayStart;
    end = dayStart + span;
  }

  if (end > dayEnd) {
    end = dayEnd;
    start = dayEnd - span;
  }

  return { start, end };
}

/**
 * The Timeline window centred on the current second. Zooming keeps that second
 * in the middle whenever the Day boundaries allow it.
 */
export function timelineWindowForDay(
  dayStart: number,
  dayEnd: number,
  now: number,
  visibleMs: number
): TimelineWindow {
  return timelineWindowAround(dayStart, dayEnd, now, visibleMs);
}

export function timelineSegmentsForDay(
  blocks: Block[],
  dayStart: number,
  dayEnd: number,
  now: number,
  labels: Label[]
): TimelineSegment[] {
  const archivedLabelIds = getArchivedLabelIds(labels);
  const segments = blocksInDay(blocks, dayStart, dayEnd)
    .filter((block) => !archivedLabelIds.has(block.labelId))
    .map((block) => ({
      labelId: block.labelId,
      start: Math.max(block.start, dayStart),
      end: Math.min(block.end ?? now, dayEnd, now),
    }))
    .filter((segment) => segment.end > segment.start)
    .sort((a, b) => a.start - b.start);

  return segments;
}
