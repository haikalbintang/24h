import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import TimelineSection from "./TimelineSection";
import type { Label } from "@/domain/labels";

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

const labels: Label[] = [
  { id: "label-work", name: "Work", colourId: "blue" },
];

const timeline = () => screen.getByRole("list", { name: "Timeline" });
const slider = () => screen.getByRole("slider", { name: "Timeline zoom" });

function renderTimeline() {
  render(
    <TimelineSection
      labels={labels}
      blocks={[
        {
          id: "block-1",
          labelId: "label-work",
          start: 11 * HOUR_MS,
          end: 12 * HOUR_MS,
        },
      ]}
      now={12 * HOUR_MS}
      dayStart={0}
      dayEnd={DAY_MS}
    />,
  );
}

describe("Timeline", () => {
  it("shows the whole 24-hour Day by default", () => {
    renderTimeline();

    expect(slider()).toHaveAttribute("aria-valuetext", "24 hours visible");
    expect(screen.getByText("00:00")).toBeInTheDocument();
    expect(screen.getByText("06:00")).toBeInTheDocument();
    expect(screen.getByText("12:00")).toBeInTheDocument();
    expect(screen.getByText("18:00")).toBeInTheDocument();
    expect(screen.getByText("24:00")).toBeInTheDocument();
  });

  it("zooms to a one-hour window centred on the current second", () => {
    renderTimeline();

    fireEvent.change(slider(), { target: { value: "24" } });

    expect(slider()).toHaveAttribute("aria-valuetext", "1 hour visible");
    expect(screen.queryByText("06:00")).not.toBeInTheDocument();
    expect(screen.getByText("11:30")).toBeInTheDocument();
    expect(screen.getByText("11:45")).toBeInTheDocument();
    expect(screen.getByText("12:00")).toBeInTheDocument();
    expect(screen.getByText("12:15")).toBeInTheDocument();
    expect(screen.getByText("12:30")).toBeInTheDocument();

    const segment = within(timeline())
      .getAllByRole("listitem")
      .find((item) => item.hasAttribute("data-label"));

    expect(segment).toHaveAttribute(
      "aria-label",
      "Work: 11:30:00 - 12:00:00\n30 minutes\nDay total: 1h",
    );
    expect(segment).toHaveStyle({ left: "0%", width: "50%" });

    const future = within(timeline())
      .getAllByRole("listitem")
      .find((item) => item.hasAttribute("data-future"));

    expect(future).toHaveStyle({ left: "50%", width: "50%" });
  });

  it("shows chevrons even at full zoom and pans once zoomed in", () => {
    renderTimeline();

    const earlier = screen.getByRole("button", { name: "Show earlier time" });
    const later = screen.getByRole("button", { name: "Show later time" });

    expect(earlier).toBeDisabled();
    expect(later).toBeDisabled();

    fireEvent.change(slider(), { target: { value: "24" } });

    expect(earlier).toBeEnabled();
    expect(later).toBeEnabled();

    fireEvent.click(later);

    expect(screen.queryByText("11:30")).not.toBeInTheDocument();
    expect(screen.getByText("11:45")).toBeInTheDocument();
    expect(screen.getByText("12:15")).toBeInTheDocument();
    expect(screen.getByText("12:45")).toBeInTheDocument();
  });
});
