import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import {
  DAY_CLOCK_VIEW_CLOCK,
  DAY_CLOCK_VIEW_LABEL,
  type DayClockView,
} from "@/data/dayClockView";
import DayClock from "./DayClock";

const LABEL = "Mon, 4th May 2026";

function ToggleableDayClock({ initial = DAY_CLOCK_VIEW_LABEL }: { initial?: DayClockView }) {
  const [view, setView] = useState<DayClockView>(initial);

  return (
    <DayClock
      clock="00:30:00"
      label={LABEL}
      view={view}
      onToggle={() =>
        setView((current) =>
          current === DAY_CLOCK_VIEW_LABEL
            ? DAY_CLOCK_VIEW_CLOCK
            : DAY_CLOCK_VIEW_LABEL,
        )
      }
    />
  );
}

describe("DayClock", () => {
  it("shows the day label by default", () => {
    render(<ToggleableDayClock />);

    expect(
      screen.getByRole("button", { name: "Show day clock" }),
    ).toHaveTextContent(LABEL);
  });

  it("toggles between the day label and the clock", async () => {
    const user = userEvent.setup();

    render(<ToggleableDayClock />);

    await user.click(screen.getByRole("button", { name: "Show day clock" }));

    expect(screen.getByRole("timer", { name: "Day clock" })).toHaveTextContent(
      "00:30:00",
    );

    await user.click(screen.getByRole("button", { name: "Show day label" }));

    expect(
      screen.getByRole("button", { name: "Show day clock" }),
    ).toHaveTextContent(LABEL);
  });

  it("does not announce the ticking clock every second", () => {
    render(<ToggleableDayClock initial={DAY_CLOCK_VIEW_CLOCK} />);

    expect(screen.getByRole("timer", { name: "Day clock" })).toHaveAttribute(
      "aria-live",
      "off",
    );
  });
});
