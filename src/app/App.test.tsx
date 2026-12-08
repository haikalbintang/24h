import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "./App";
import { createFakeStorage, createTestRuntime } from "@/testing/runtime";
import { createBrowserRuntime } from "@/data/runtime";

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

const at = (iso: string) => new Date(iso).getTime();
const dayClock = () => screen.getByRole("timer", { name: "Day clock" });
const showDayClock = () =>
  fireEvent.click(screen.getByRole("button", { name: "Show day clock" }));

describe("Day clock", () => {
  it("renders with the browser clock without repeatedly updating", () => {
    let timestamp = at("2026-03-08T05:30:00.000Z");
    const dateNow = vi.spyOn(Date, "now").mockImplementation(() => timestamp++);

    try {
      const runtime = createBrowserRuntime();

      render(<App runtime={runtime} />);

      expect(
        screen.getByRole("button", { name: "Show day clock" }),
      ).toBeInTheDocument();
      showDayClock();
      expect(dayClock()).toBeInTheDocument();
    } finally {
      dateNow.mockRestore();
    }
  });

  it("remembers the chosen Day clock view across reloads", () => {
    const storage = createFakeStorage();
    const firstRender = render(
      <App runtime={createTestRuntime(at("2026-03-08T05:30:00.000Z"), storage)} />,
    );

    expect(
      screen.getByRole("button", { name: "Show day clock" }),
    ).toHaveTextContent("Sun, 8th Mar 2026");

    fireEvent.click(screen.getByRole("button", { name: "Show day clock" }));

    expect(dayClock()).toHaveTextContent("00:30:00");

    firstRender.unmount();

    render(
      <App runtime={createTestRuntime(at("2026-03-08T05:30:00.000Z"), storage)} />,
    );

    expect(dayClock()).toHaveTextContent("00:30:00");

    fireEvent.click(screen.getByRole("button", { name: "Show day label" }));

    expect(
      screen.getByRole("button", { name: "Show day clock" }),
    ).toHaveTextContent("Sun, 8th Mar 2026");
  });

  it("shows elapsed time since the local midnight before first launch", () => {
    const runtime = createTestRuntime(at("2026-03-08T05:30:00.000Z"));

    render(<App runtime={runtime} />);

    showDayClock();
    expect(dayClock()).toHaveTextContent("00:30:00"); //Checks that the clock shows 30 minutes past midnight
    expect(screen.getByText("Mar 8, 2026")).toBeInTheDocument();
  });

  it("renders a dark dashboard", () => {
    const runtime = createTestRuntime(at("2026-03-08T05:30:00.000Z"));

    render(<App runtime={runtime} />);

    expect(screen.getByRole("main")).toHaveAttribute("data-theme", "dark");
  });

  it("ticks every second", () => {
    const runtime = createTestRuntime(at("2026-03-08T05:30:00.000Z"));

    render(<App runtime={runtime} />);

    showDayClock();
    act(() => runtime.clock.advance(SECOND_MS));
    expect(dayClock()).toHaveTextContent("00:30:01");

    act(() => runtime.clock.advance(SECOND_MS));
    expect(dayClock()).toHaveTextContent("00:30:02");
  });

  it("runs from 00:00:00 to 23:59:59 and rolls into the next Day", () => {
    const runtime = createTestRuntime(at("2026-03-08T05:00:00.000Z"));

    render(<App runtime={runtime} />);

    showDayClock();
    expect(dayClock()).toHaveTextContent("00:00:00");

    act(() => runtime.clock.advance(DAY_MS - SECOND_MS));
    expect(dayClock()).toHaveTextContent("23:59:59");

    act(() => runtime.clock.advance(SECOND_MS));
    expect(dayClock()).toHaveTextContent("00:00:00");
    expect(screen.getByText("Mar 9, 2026")).toBeInTheDocument();
  });

  it("keeps the Anchor across reloads and drifts the spring-forward boundary", () => {
    const storage = createFakeStorage();
    const firstRuntime = createTestRuntime(
      at("2026-03-08T05:30:00.000Z"),
      storage,
    );
    const firstRender = render(<App runtime={firstRuntime} />);

    showDayClock();
    expect(dayClock()).toHaveTextContent("00:30:00");

    firstRender.unmount();

    const secondRuntime = createTestRuntime(
      at("2026-03-09T04:30:00.000Z"),
      storage,
    );
    render(<App runtime={secondRuntime} />);

    showDayClock();
    expect(dayClock()).toHaveTextContent("23:30:00");
    expect(screen.getByText("Mar 8, 2026")).toBeInTheDocument();

    act(() => secondRuntime.clock.advance(30 * MINUTE_MS));

    expect(dayClock()).toHaveTextContent("00:00:00");
    expect(screen.getByText("Mar 9, 2026")).toBeInTheDocument();
  });

  it("drifts the fall-back boundary without repeating a Day label", () => {
    const storage = createFakeStorage();
    const firstRuntime = createTestRuntime(
      at("2026-11-01T04:30:00.000Z"),
      storage,
    );
    const firstRender = render(<App runtime={firstRuntime} />);

    showDayClock();
    expect(dayClock()).toHaveTextContent("00:30:00");
    expect(screen.getByText("Nov 1, 2026")).toBeInTheDocument();

    firstRender.unmount();

    const secondRuntime = createTestRuntime(
      at("2026-11-02T03:30:00.000Z"),
      storage,
    );
    render(<App runtime={secondRuntime} />);

    showDayClock();
    expect(dayClock()).toHaveTextContent("23:30:00");
    expect(screen.getByText("Nov 1, 2026")).toBeInTheDocument();

    act(() => secondRuntime.clock.advance(30 * MINUTE_MS));

    expect(dayClock()).toHaveTextContent("00:00:00");
    expect(screen.getByText("Nov 2, 2026")).toBeInTheDocument();
  });

  it("keeps the clock within one Day after a jump longer than a Day", () => {
    const runtime = createTestRuntime(at("2026-03-08T05:30:00.000Z"));

    render(<App runtime={runtime} />);

    showDayClock();
    act(() => runtime.clock.advance(30 * HOUR_MS));

    expect(dayClock()).toHaveTextContent("06:30:00");
    expect(screen.getByText("Mar 9, 2026")).toBeInTheDocument();
  });
});

describe("Theme", () => {
  it("switches to the light theme when the toggle is activated", async () => {
    const runtime = createTestRuntime(at("2026-03-08T05:30:00.000Z"));
    const user = userEvent.setup();

    render(<App runtime={runtime} />);

    expect(screen.getByRole("main")).toHaveAttribute("data-theme", "dark");

    await user.click(screen.getByRole("button", { name: "Toggle theme" }));

    expect(screen.getByRole("main")).toHaveAttribute("data-theme", "light");
  });

  it("persists the theme across a reload", async () => {
    const storage = createFakeStorage();
    const runtime = createTestRuntime(at("2026-03-08T05:30:00.000Z"), storage);
    const user = userEvent.setup();
    const view = render(<App runtime={runtime} />);

    await user.click(screen.getByRole("button", { name: "Toggle theme" }));

    expect(screen.getByRole("main")).toHaveAttribute("data-theme", "light");

    view.unmount();

    render(
      <App runtime={createTestRuntime(at("2026-03-08T06:30:00.000Z"), storage)} />,
    );

    expect(screen.getByRole("main")).toHaveAttribute("data-theme", "light");
  });
});
