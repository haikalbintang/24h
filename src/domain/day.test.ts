import { describe, expect, it } from "vitest";
import { formatLongDayLabel } from "./day";

const noonOn = (year: number, monthIndex: number, day: number) =>
  new Date(year, monthIndex, day, 12).getTime();

describe("formatLongDayLabel", () => {
  it("formats the weekday, ordinal day, short month, and year", () => {
    expect(formatLongDayLabel(noonOn(2026, 8, 4))).toBe("Fri, 4th Sep 2026");
  });

  it("uses the right ordinal suffix for every day", () => {
    const cases: Array<[number, string]> = [
      [1, "1st"],
      [2, "2nd"],
      [3, "3rd"],
      [4, "4th"],
      [11, "11th"],
      [12, "12th"],
      [13, "13th"],
      [21, "21st"],
      [22, "22nd"],
      [23, "23rd"],
      [31, "31st"],
    ];

    for (const [day, expected] of cases) {
      expect(formatLongDayLabel(noonOn(2026, 0, day))).toContain(
        ` ${expected} `,
      );
    }
  });
});
