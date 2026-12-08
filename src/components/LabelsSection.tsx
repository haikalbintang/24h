import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ColourRadioGroup from "./ColourRadioGroup";
import {
  UNACCOUNTED_MARKER_CLASS,
  compareLabels,
  getLabelColour,
  isUnaccountedLabel,
  LABEL_COLOURS,
  LABEL_SUGGESTIONS,
  isLabelArchived,
} from "@/domain/labels";
import type { Label, LabelColourId, LabelId } from "@/domain/labels";

interface LabelsSectionProps {
  labels: Label[];
  activeLabelId: LabelId | null;
  shortcutsEnabled: boolean;
  onSelectLabel: (labelId: LabelId | null) => void;
  onToggleLabel: (labelId: LabelId) => void;
  onCreateLabel: (name: string, colourId: LabelColourId) => string | null;
  onRenameLabel: (
    labelId: LabelId,
    name: string,
    colourId: LabelColourId,
  ) => string | null;
  onArchiveLabel: (labelId: LabelId) => void;
}

type ContextMenuState = { labelId: LabelId; x: number; y: number } | null;

export default function LabelsSection({
  labels,
  activeLabelId,
  shortcutsEnabled,
  onSelectLabel,
  onToggleLabel,
  onCreateLabel,
  onRenameLabel,
  onArchiveLabel,
}: LabelsSectionProps) {
  const [newLabelName, setNewLabelName] = useState("");
  const [newLabelColourId, setNewLabelColourId] = useState<LabelColourId>(
    LABEL_COLOURS[0].id,
  );
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isSuggestionsOpen, setIsSuggestionsOpen] = useState(false);

  const [contextMenu, setContextMenu] = useState<ContextMenuState>(null);
  const [renameTargetId, setRenameTargetId] = useState<LabelId | null>(null);
  const [renameName, setRenameName] = useState("");
  const [renameError, setRenameError] = useState<string | null>(null);
  const [colourTargetId, setColourTargetId] = useState<LabelId | null>(null);
  const [colourValue, setColourValue] = useState<LabelColourId>(
    LABEL_COLOURS[0].id,
  );
  const menuRef = useRef<HTMLDivElement | null>(null);

  const sortedLabels = useMemo(
    () =>
      [...labels]
        .filter((label) => !isLabelArchived(label))
        .sort(compareLabels),
    [labels],
  );
  const activeLabel =
    sortedLabels.find((label) => label.id === activeLabelId) ?? null;

  const contextLabel = contextMenu
    ? (labels.find((label) => label.id === contextMenu.labelId) ?? null)
    : null;

  const closeContextMenu = useCallback(() => {
    setContextMenu(null);
  }, []);

  useEffect(() => {
    if (!contextMenu) {
      return;
    }

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Node && menuRef.current?.contains(target)) {
        return;
      }
      closeContextMenu();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeContextMenu();
      }
    };

    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("scroll", closeContextMenu, true);
    window.addEventListener("resize", closeContextMenu);
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("scroll", closeContextMenu, true);
      window.removeEventListener("resize", closeContextMenu);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [closeContextMenu, contextMenu]);

  const openRename = (label: Label) => {
    setRenameTargetId(label.id);
    setRenameName(label.name);
    setRenameError(null);
    setColourTargetId(null);
    closeContextMenu();
  };

  const openChangeColour = (label: Label) => {
    setColourTargetId(label.id);
    setColourValue(label.colourId);
    setRenameTargetId(null);
    setRenameError(null);
    closeContextMenu();
  };

  const submitRename = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!renameTargetId) return;
    const label = labels.find((l) => l.id === renameTargetId);
    if (!label) return;
    const error = onRenameLabel(
      renameTargetId,
      renameName.trim(),
      label.colourId,
    );
    if (error) {
      setRenameError(error);
      return;
    }
    setRenameTargetId(null);
    setRenameError(null);
  };

  const submitColour = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!colourTargetId) return;
    const label = labels.find((l) => l.id === colourTargetId);
    if (!label) return;
    const error = onRenameLabel(colourTargetId, label.name, colourValue);
    if (error) {
      // unlikely (name unchanged) but keep safe
      setRenameError(error);
      return;
    }
    setColourTargetId(null);
  };

  const toggleCreateForm = () => {
    setIsCreateOpen((open) => !open);
    setCreateError(null);
    setIsSuggestionsOpen(false);
  };

  const createLabel = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const name = newLabelName.trim();
    const error = onCreateLabel(name, newLabelColourId);

    if (error) {
      setCreateError(error);
      return;
    }

    setNewLabelName("");
    setNewLabelColourId(LABEL_COLOURS[0].id);
    setCreateError(null);
    setIsSuggestionsOpen(false);
    setIsCreateOpen(false); // collapse after creating
  };

  const onKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (!shortcutsEnabled) {
        return;
      }

      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      const position = Number(event.key);
      if (!Number.isInteger(position) || position < 1 || position > 9) {
        return;
      }

      const label = sortedLabels[position - 1];
      if (label) {
        onSelectLabel(label.id);
      }
    },
    [sortedLabels, onSelectLabel, shortcutsEnabled],
  );

  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onKeyDown]);

  return (
    <section
      aria-labelledby="labels-heading"
      className="grid gap-6 border-t border-neutral-800 pt-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="labels-heading"
          className="text-xs font-semibold tracking-[0.28em] text-neutral-400 uppercase"
        >
          Labels
        </h2>
        <div className="flex items-center gap-2">
          <p
            role="status"
            aria-label="Active label"
            aria-describedby={activeLabel ? "active-label-colour" : undefined}
            className="flex items-center gap-2 text-sm font-medium text-neutral-100"
          >
            {activeLabel ? (
              isUnaccountedLabel(activeLabel) ? (
                <>
                  <span
                    aria-hidden="true"
                    className={`h-3 w-3 shrink-0 forced-color-adjust-none ${UNACCOUNTED_MARKER_CLASS}`}
                  />
                  {activeLabel.name}
                </>
              ) : (
                <>
                  <span
                    aria-hidden="true"
                    className="relative flex h-3 w-3 shrink-0 forced-color-adjust-none"
                  >
                    <span
                      className="absolute inline-flex h-full w-full rounded-full opacity-75 motion-safe:animate-ping"
                      style={{
                        backgroundColor: getLabelColour(activeLabel.colourId)
                          .value,
                      }}
                    />
                    <span
                      className="relative inline-flex h-3 w-3 rounded-full"
                      style={{
                        backgroundColor: getLabelColour(activeLabel.colourId)
                          .value,
                      }}
                    />
                  </span>
                  {activeLabel.name}
                </>
              )
            ) : (
              <>
                <span
                  aria-hidden="true"
                  className={`h-3 w-3 shrink-0 forced-color-adjust-none ${UNACCOUNTED_MARKER_CLASS}`}
                />
                Unaccounted
              </>
            )}
          </p>
          {activeLabel ? (
            <span id="active-label-colour" className="sr-only">
              {getLabelColour(activeLabel.colourId).name}
            </span>
          ) : null}
        </div>
      </div>

      <div id="labels-panel" data-tour="labels" className="grid gap-6">
        {labels.length === 0 ? (
          <p className="text-sm text-neutral-400">No labels yet.</p>
        ) : null}

        <ul aria-label="Labels" className="flex flex-wrap gap-3">
          {sortedLabels.map((label, index) => {
            const colour = getLabelColour(label.colourId);
            const unaccounted = isUnaccountedLabel(label);

            return (
              <li key={label.id}>
                <button
                  type="button"
                  aria-pressed={activeLabelId === label.id}
                  aria-keyshortcuts={
                    index < 9 ? String(index + 1) : undefined
                  }
                  aria-describedby={`label-${label.id}-colour`}
                  onClick={() => onToggleLabel(label.id)}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    setContextMenu({
                      labelId: label.id,
                      x: event.clientX,
                      y: event.clientY,
                    });
                  }}
                  className="flex items-center gap-2 rounded-full border border-neutral-700 bg-neutral-900 px-4 py-2 text-sm font-medium text-neutral-200 hover:border-neutral-500 focus:border-neutral-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600 aria-pressed:border-neutral-200 aria-pressed:bg-neutral-100 aria-pressed:text-neutral-950"
                >
                  <span
                    aria-hidden="true"
                    className={
                      unaccounted
                        ? `h-3 w-3 shrink-0 forced-color-adjust-none ${UNACCOUNTED_MARKER_CLASS}`
                        : "h-3 w-3 rounded-full forced-color-adjust-none"
                    }
                    style={
                      unaccounted
                        ? undefined
                        : { backgroundColor: colour.value }
                    }
                  />
                  {label.name}
                </button>
                <span id={`label-${label.id}-colour`} className="sr-only">
                  {colour.name}
                </span>
              </li>
            );
          })}

          <li>
            <button
              type="button"
              data-tour="new-label"
              aria-expanded={isCreateOpen}
              aria-controls="create-label-form"
              onClick={toggleCreateForm}
              className="flex items-center gap-2 rounded-full border border-dashed border-neutral-700 px-4 py-2 text-sm font-medium text-neutral-400 hover:border-neutral-500 hover:text-neutral-200 focus:border-neutral-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600 aria-expanded:border-neutral-200 aria-expanded:text-neutral-100"
            >
              <span aria-hidden="true">{isCreateOpen ? "−" : "+"}</span>
              New label
            </button>
          </li>
        </ul>

        {contextMenu && contextLabel ? (
          <div
            ref={menuRef}
            role="menu"
            aria-label={`Options for ${contextLabel.name}`}
            className="fixed z-50 min-w-40 rounded-xl border border-neutral-700 bg-neutral-900 p-1 shadow-lg"
            style={{ top: contextMenu.y, left: contextMenu.x }}
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onToggleLabel(contextLabel.id);
                closeContextMenu();
              }}
              className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm text-neutral-200 hover:bg-neutral-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600"
            >
              {activeLabelId === contextLabel.id ? "Deactivate" : "Activate"}
            </button>
            {!isUnaccountedLabel(contextLabel) ? (
              <>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => openRename(contextLabel)}
                  className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm text-neutral-200 hover:bg-neutral-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600"
                >
                  Rename
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => openChangeColour(contextLabel)}
                  className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm text-neutral-200 hover:bg-neutral-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600"
                >
                  Change color
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onArchiveLabel(contextLabel.id);
                    closeContextMenu();
                  }}
                  className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm text-red-400 hover:bg-neutral-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600"
                >
                  Delete
                </button>
              </>
            ) : null}
          </div>
        ) : null}

        {renameTargetId
          ? (() => {
              const label = labels.find((l) => l.id === renameTargetId);
              if (!label) return null;
              return (
                <form
                  aria-label={`Rename ${label.name}`}
                  onSubmit={submitRename}
                  className="grid gap-3 rounded-xl border border-neutral-800 bg-neutral-900/60 p-4"
                >
                  <div className="grid gap-2">
                    <label
                      htmlFor={`rename-label-${label.id}`}
                      className="text-xs font-medium text-neutral-400"
                    >
                      Label name
                    </label>
                    <input
                      id={`rename-label-${label.id}`}
                      name="label-name"
                      autoComplete="off"
                      autoFocus
                      value={renameName}
                      aria-invalid={renameError !== null}
                      aria-describedby={
                        renameError
                          ? `rename-label-error-${label.id}`
                          : undefined
                      }
                      onChange={(event) => {
                        setRenameName(event.target.value);
                        setRenameError(null);
                      }}
                      className="rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 outline-none focus:border-neutral-400 focus-visible:ring-2 focus-visible:ring-neutral-600"
                    />
                    {renameError ? (
                      <p
                        id={`rename-label-error-${label.id}`}
                        role="alert"
                        className="text-sm text-red-400"
                      >
                        {renameError}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      className="rounded-lg bg-neutral-100 px-4 py-2 text-sm font-semibold text-neutral-950 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRenameTargetId(null);
                        setRenameError(null);
                      }}
                      className="rounded-lg border border-neutral-700 px-4 py-2 text-sm font-medium text-neutral-200 hover:border-neutral-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              );
            })()
          : null}

        {colourTargetId
          ? (() => {
              const label = labels.find((l) => l.id === colourTargetId);
              if (!label) return null;
              return (
                <form
                  aria-label={`Change color for ${label.name}`}
                  onSubmit={submitColour}
                  className="grid gap-3 rounded-xl border border-neutral-800 bg-neutral-900/60 p-4"
                >
                  <ColourRadioGroup
                    name="change-label-colour"
                    value={colourValue}
                    onChange={setColourValue}
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      className="rounded-lg bg-neutral-100 px-4 py-2 text-sm font-semibold text-neutral-950 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setColourTargetId(null)}
                      className="rounded-lg border border-neutral-700 px-4 py-2 text-sm font-medium text-neutral-200 hover:border-neutral-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              );
            })()
          : null}

        {isCreateOpen ? (
          <form
            id="create-label-form"
            aria-label="Create label"
            onSubmit={createLabel}
            className="grid gap-4 rounded-xl border border-neutral-800 bg-neutral-900/60 p-5"
          >
            <h3 className="text-sm font-semibold text-neutral-200">
              Create a label
            </h3>
            <div className="grid gap-2">
              <label
                htmlFor="new-label-name"
                className="text-xs font-medium text-neutral-400"
              >
                New label name
              </label>
              <input
                id="new-label-name"
                name="label-name"
                role="textbox"
                list="new-label-suggestions"
                autoComplete="off"
                autoFocus
                value={newLabelName}
                aria-invalid={createError !== null}
                aria-describedby={
                  createError ? "new-label-name-error" : undefined
                }
                onChange={(event) => {
                  setNewLabelName(event.target.value);
                  setCreateError(null);
                }}
                className="rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 outline-none focus:border-neutral-400 focus-visible:ring-2 focus-visible:ring-neutral-600"
              />
              <datalist id="new-label-suggestions">
                {LABEL_SUGGESTIONS.map((suggestion) => (
                  <option key={suggestion} value={suggestion} />
                ))}
              </datalist>
              {createError ? (
                <p
                  id="new-label-name-error"
                  role="alert"
                  className="text-sm text-red-400"
                >
                  {createError}
                </p>
              ) : null}
            </div>
            <div className="grid gap-2">
              <button
                type="button"
                aria-expanded={isSuggestionsOpen}
                aria-controls="new-label-suggestions-panel"
                onClick={() => setIsSuggestionsOpen((open) => !open)}
                className="flex w-fit items-center gap-1.5 text-xs font-medium text-neutral-400 hover:text-neutral-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600"
              >
                <span
                  aria-hidden="true"
                  className={`inline-block motion-safe:transition-transform ${isSuggestionsOpen ? "rotate-90" : ""}`}
                >
                  ▸
                </span>
                Suggestions
              </button>
              {isSuggestionsOpen ? (
                <div
                  id="new-label-suggestions-panel"
                  role="group"
                  aria-label="Label suggestions"
                  className="flex flex-wrap gap-1.5"
                >
                  {LABEL_SUGGESTIONS.map((suggestion) => {
                    const isSelected = newLabelName === suggestion;
                    return (
                      <button
                        key={suggestion}
                        type="button"
                        aria-label={`Suggest ${suggestion}`}
                        aria-pressed={isSelected}
                        onClick={() => {
                          setNewLabelName(suggestion);
                          setCreateError(null);
                        }}
                        className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600 ${
                          isSelected
                            ? "border-neutral-200 bg-neutral-200 text-neutral-950"
                            : "border-neutral-700 bg-neutral-950 text-neutral-300 hover:border-neutral-500 hover:text-neutral-100"
                        }`}
                      >
                        {suggestion}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
            <ColourRadioGroup
              name="new-label-colour"
              value={newLabelColourId}
              onChange={setNewLabelColourId}
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="rounded-lg bg-neutral-100 px-4 py-2 text-sm font-semibold text-neutral-950 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600"
              >
                Create label
              </button>
              <button
                type="button"
                onClick={toggleCreateForm}
                className="rounded-lg border border-neutral-700 px-4 py-2 text-sm font-medium text-neutral-200 hover:border-neutral-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : null}
      </div>
    </section>
  );
}
