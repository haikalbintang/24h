import { useEffect, useRef, useState } from "react";
import { formatClock, parseClock } from "@/domain/day";
import { getBlockDuration } from "@/domain/blocks";
import type { Block } from "@/domain/blocks";
import {
  UNACCOUNTED_MARKER_CLASS,
  compareLabels,
  getLabelColour,
  isLabelArchived,
  isUnaccountedLabel,
  isUnaccountedLabelId,
} from "@/domain/labels";
import type { Label, LabelId } from "@/domain/labels";
import BlockMenu from "./BlockMenu";

function formatSplitClockInput(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 6);

  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}:${digits.slice(2)}`;
  return `${digits.slice(0, 2)}:${digits.slice(2, 4)}:${digits.slice(4)}`;
}

function getEditLabelOptions(block: Block, labels: Label[]): Label[] {
  const selectable = labels.filter(
    (option) => block.end !== null || !isLabelArchived(option),
  );

  if (block.end === null) {
    return [...selectable].sort(compareLabels);
  }

  const active = selectable.filter(
    (option) => !isLabelArchived(option) && !isUnaccountedLabel(option),
  );
  const archived = selectable.filter(
    (option) => isLabelArchived(option) && !isUnaccountedLabel(option),
  );
  const unaccounted = selectable.filter(isUnaccountedLabel);

  const byName = (a: Label, b: Label) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

  return [...active.sort(byName), ...archived.sort(byName), ...unaccounted];
}

function Icon({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {children}
    </svg>
  );
}

const ChevronIcon = ({ open }: { open: boolean }) => (
  <Icon
    className={`shrink-0 transition-transform duration-200 motion-reduce:transition-none ${
      open ? "rotate-180" : ""
    }`}
  >
    <path d="m6 9 6 6 6-6" />
  </Icon>
);

const PencilIcon = () => (
  <Icon>
    <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
    <path d="m15 5 4 4" />
  </Icon>
);

const ScissorsIcon = () => (
  <Icon>
    <circle cx="6" cy="6" r="3" />
    <path d="M8.12 8.12 12 12" />
    <path d="M20 4 8.12 15.88" />
    <circle cx="6" cy="18" r="3" />
    <path d="M14.8 14.8 20 20" />
  </Icon>
);

interface BlocksSectionProps {
  blocks: Block[];
  labels: Label[];
  now: number;
  dayStart: number;
  dayEnd: number;
  onRelabelBlock: (id: string, labelId: LabelId) => string | null;
  onSplitBlock: (id: string, at: number) => string | null;
}

export default function BlocksSection({
  blocks,
  labels,
  now,
  dayStart,
  dayEnd,
  onRelabelBlock,
  onSplitBlock,
}: BlocksSectionProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [splittingId, setSplittingId] = useState<string | null>(null);
  const [splitText, setSplitText] = useState("");
  const [splitError, setSplitError] = useState<string | null>(null);
  const [labelId, setLabelId] = useState<LabelId>("");
  const [error, setError] = useState<string | null>(null);
  const [showEarlier, setShowEarlier] = useState(false);
  const splitInputRef = useRef<HTMLInputElement | null>(null);
  const editLabelRef = useRef<HTMLSelectElement | null>(null);

  const labelMap = new Map(labels.map((label) => [label.id, label]));

  useEffect(() => {
    if (splittingId === null) return;
    splitInputRef.current?.focus();
  }, [splittingId]);

  useEffect(() => {
    if (editingId === null) return;
    editLabelRef.current?.focus();
  }, [editingId]);

  const todaysBlocks = blocks
    .filter((block) => block.start >= dayStart && block.start < dayEnd)
    .sort((a, b) => a.start - b.start);

  const activeBlock = todaysBlocks.find((block) => block.end === null) ?? null;
  const earlierBlocks = activeBlock
    ? todaysBlocks.filter((block) => block !== activeBlock)
    : [];
  const hasEarlier = earlierBlocks.length > 0;
  const visibleBlocks =
    hasEarlier && !showEarlier && activeBlock ? [activeBlock] : todaysBlocks;
  const earlierDuration = earlierBlocks.reduce(
    (total, block) => total + getBlockDuration(block, now),
    0,
  );

  const startEditing = (block: Block) => {
    setEditingId(block.id);
    setLabelId(block.labelId);
    setError(null);
  };

  const startSplitting = (block: Block) => {
    let splitAt: number;
    if (block.end === null) {
      splitAt = Math.max(0, now - dayStart);
    } else {
      const midpoint = block.start + Math.floor((block.end - block.start) / 2);
      const min = block.start + 1;
      const max = block.end - 1;
      const clampedAt = Math.min(Math.max(midpoint, min), Math.max(min, max));
      splitAt = clampedAt - dayStart;
    }

    setSplittingId(block.id);
    setSplitText(formatClock(splitAt));
    setSplitError(null);
  };

  const saveSplit = (event: React.FormEvent<HTMLFormElement>, block: Block) => {
    event.preventDefault();

    const offset = parseClock(splitText);

    if (offset === null) {
      setSplitError("Enter times as HH:MM:SS.");
      return;
    }

    const result = onSplitBlock(block.id, dayStart + offset);

    if (result) {
      setSplitError(result);
      return;
    }

    setSplittingId(null);
    setSplitError(null);
  };

  const saveBlock = (event: React.FormEvent<HTMLFormElement>, block: Block) => {
    event.preventDefault();

    const result = onRelabelBlock(block.id, labelId);

    if (result) {
      setError(result);
      return;
    }

    setEditingId(null);
    setError(null);
  };

  return (
    <section
      aria-labelledby="blocks-heading"
      className="grid gap-6 border-t border-neutral-800 py-6"
    >
      <h2
        id="blocks-heading"
        className="text-xs font-semibold tracking-[0.28em] text-neutral-400 uppercase"
      >
        Blocks
      </h2>
      <div id="blocks-panel" data-tour="blocks" className="grid gap-3">
        {todaysBlocks.length === 0 ? (
          <p className="text-sm text-neutral-400">No blocks yet.</p>
        ) : (
          <>
            {hasEarlier ? (
              <button
                type="button"
                aria-expanded={showEarlier}
                aria-controls="blocks-list"
                onClick={() => setShowEarlier((current) => !current)}
                className="flex w-full items-center justify-between gap-3 rounded-lg border border-neutral-800 bg-neutral-900/30 px-3 py-2 text-left text-sm text-neutral-300 transition-colors hover:border-neutral-700 hover:bg-neutral-900/60 focus:border-neutral-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600 sm:px-4"
              >
                <span className="flex items-center gap-2">
                  <ChevronIcon open={showEarlier} />
                  <span className="text-xs font-medium text-neutral-200">
                    {showEarlier
                      ? "Hide earlier blocks"
                      : "Show earlier blocks"}
                  </span>
                </span>
                <span className="shrink-0 text-xs tabular-nums text-neutral-500">
                  {earlierBlocks.length}{" "}
                  {earlierBlocks.length === 1 ? "block" : "blocks"}
                </span>
              </button>
            ) : null}
            <ul id="blocks-list" aria-label="Blocks" className="grid gap-2">
              {visibleBlocks.map((block) => {
                const label = labelMap.get(block.labelId);
                const colour = label ? getLabelColour(label.colourId) : null;
                const startLabel = formatClock(block.start - dayStart);
                const endLabel =
                  block.end === null
                    ? "Ongoing"
                    : formatClock(block.end - dayStart);
                const duration = formatClock(getBlockDuration(block, now));

                const compactStartLabel = formatClock(
                  block.start - dayStart,
                ).slice(0, 5);
                const compactEndLabel =
                  block.end === null
                    ? "Now"
                    : formatClock(block.end - dayStart).slice(0, 5);

                return (
                  <li
                    key={block.id}
                    aria-describedby={`block-${block.id}-colour`}
                    className={`rounded-lg border px-3 py-2 transition-colors sm:px-4 ${
                      block.end === null
                        ? "border-neutral-700 bg-neutral-900/70 shadow-lg shadow-black/25 ring-1 ring-inset ring-white/5"
                        : "border-neutral-800 bg-neutral-900/40"
                    }`}
                  >
                    <div className="flex min-w-0 items-center justify-between gap-2 text-xs sm:flex-wrap sm:gap-3 sm:text-sm">
                      <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-initial sm:shrink-0">
                        {colour ? (
                          isUnaccountedLabelId(block.labelId) ? (
                            <span
                              aria-hidden="true"
                              className={`h-3 w-3 shrink-0 forced-color-adjust-none ${UNACCOUNTED_MARKER_CLASS}`}
                            />
                          ) : (
                            <span
                              aria-hidden="true"
                              className="relative flex h-3 w-3 shrink-0 forced-color-adjust-none"
                            >
                              {block.end === null ? (
                                <span
                                  className="absolute inline-flex h-full w-full rounded-full opacity-75 motion-safe:animate-ping"
                                  style={{ backgroundColor: colour.value }}
                                />
                              ) : null}
                              <span
                                className="relative inline-flex h-3 w-3 rounded-full"
                                style={{ backgroundColor: colour.value }}
                              />
                            </span>
                          )
                        ) : null}
                        <span className="truncate text-sm font-medium text-neutral-100">
                          {label ? label.name : "Unknown"}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 text-neutral-400 sm:flex-wrap sm:gap-3">
                        <span className="tabular-nums">
                          <span className="sm:hidden">
                            {compactStartLabel}–{compactEndLabel}
                          </span>
                          <span className="hidden sm:inline">
                            {startLabel} – {endLabel}
                          </span>
                        </span>
                        <span
                          className={`font-mono tabular-nums ${
                            block.end === null
                              ? "font-medium text-neutral-100"
                              : ""
                          }`}
                        >
                          {duration}
                        </span>
                        <BlockMenu
                          items={[
                            {
                              label: "Split",
                              icon: <ScissorsIcon />,
                              onSelect: () => startSplitting(block),
                            },
                            {
                              label: "Edit",
                              icon: <PencilIcon />,
                              onSelect: () => startEditing(block),
                            },
                          ]}
                        />
                      </div>
                    </div>
                    {splittingId === block.id ? (
                      <form
                        aria-label="Split block"
                        onSubmit={(event) => saveSplit(event, block)}
                        className="grid w-full gap-3 pt-2"
                      >
                        <label
                          htmlFor={`split-at-${block.id}`}
                          className="grid gap-1 text-xs text-neutral-400"
                        >
                          Split at
                          <input
                            id={`split-at-${block.id}`}
                            name="split-at"
                            autoComplete="off"
                            ref={splitInputRef}
                            value={splitText}
                            aria-invalid={splitError !== null}
                            aria-describedby={
                              splitError ? `split-error-${block.id}` : undefined
                            }
                            inputMode="numeric"
                            placeholder="HH:MM:SS"
                            maxLength={8}
                            onChange={(event) => {
                              setSplitText(
                                formatSplitClockInput(event.target.value),
                              );
                              setSplitError(null);
                            }}
                            className="rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-1.5 font-mono text-sm text-neutral-100 focus:border-neutral-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600"
                          />
                        </label>
                        {splitError ? (
                          <p
                            id={`split-error-${block.id}`}
                            role="alert"
                            className="text-sm text-red-400"
                          >
                            {splitError}
                          </p>
                        ) : null}
                        <div className="flex gap-2">
                          <button
                            type="submit"
                            className="rounded-lg bg-neutral-100 px-4 py-1.5 text-sm font-semibold text-neutral-950 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600"
                          >
                            Split
                          </button>
                          <button
                            type="button"
                            onClick={() => setSplittingId(null)}
                            className="rounded-lg border border-neutral-700 px-4 py-1.5 text-sm text-neutral-200 hover:border-neutral-500 focus:border-neutral-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : null}
                    {editingId === block.id ? (
                      <form
                        aria-label="Edit block"
                        onSubmit={(event) => saveBlock(event, block)}
                        className="grid w-full gap-3 pt-2"
                      >
                        <div className="flex flex-wrap gap-3">
                          <label
                            htmlFor={`edit-block-label-${block.id}`}
                            className="grid gap-1 text-xs text-neutral-400"
                          >
                            Label
                            <select
                              id={`edit-block-label-${block.id}`}
                              name="label"
                              ref={editLabelRef}
                              value={labelId}
                              aria-invalid={error !== null}
                              aria-describedby={
                                error
                                  ? `edit-block-error-${block.id}`
                                  : undefined
                              }
                              onChange={(event) =>
                                setLabelId(event.target.value)
                              }
                              className="rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-1.5 text-sm text-neutral-100 focus:border-neutral-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600"
                            >
                              {getEditLabelOptions(block, labels).map(
                                (option) => (
                                  <option key={option.id} value={option.id}>
                                    {option.name}
                                  </option>
                                ),
                              )}
                            </select>
                          </label>
                        </div>
                        {error ? (
                          <p
                            id={`edit-block-error-${block.id}`}
                            role="alert"
                            className="text-sm text-red-400"
                          >
                            {error}
                          </p>
                        ) : null}
                        <div className="flex gap-2">
                          <button
                            type="submit"
                            className="rounded-lg bg-neutral-100 px-4 py-1.5 text-sm font-semibold text-neutral-950 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600"
                          >
                            Save block
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-lg border border-neutral-700 px-4 py-1.5 text-sm text-neutral-200 hover:border-neutral-500 focus:border-neutral-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : null}
                    <span id={`block-${block.id}-colour`} className="sr-only">
                      {colour ? colour.name : ""}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
