// Regression tests for the X-axis date shift (-1): a bar's ts is its
// actual calendar start, which for daily bars (and intraday night
// session) is the previous evening's 15:00. Axis/crosshair labels must
// take the date from the trading day (`day`), keeping only the
// time-of-day from ts. Run: bun test client/src/chart.test.ts
import { describe, expect, test } from "bun:test";
import { fmtBarDateTime, fmtBarLabel } from "./chart";

// Epoch ms of a Taipei wall-clock time.
function taipei(y: number, mo: number, d: number, hh: number, mi: number): number {
  return Date.UTC(y, mo - 1, d, hh - 8, mi);
}

describe("fmtBarLabel: date from trading day, not ts", () => {
  test("daily bottom-fractal bar 2024-02-20 (ts = 02-19 15:00 night open)", () => {
    const bar = { day: "2024-02-20", ts: taipei(2024, 2, 19, 15, 0) };
    expect(fmtBarLabel(bar, "1d")).toBe("2024/02/20");
  });

  test("daily top-fractal bar 2024-02-27 (ts = 02-26 15:00 night open)", () => {
    const bar = { day: "2024-02-27", ts: taipei(2024, 2, 26, 15, 0) };
    expect(fmtBarLabel(bar, "1d")).toBe("2024/02/27");
  });

  test("latest daily bar 2026-12-11 (ts = 12-10 15:00), not 12-10", () => {
    const bar = { day: "2026-12-11", ts: taipei(2026, 12, 10, 15, 0) };
    expect(fmtBarLabel(bar, "1d")).toBe("2026/12/11");
    expect(fmtBarDateTime(bar, "1d")).toBe("2026/12/11");
  });

  test("intraday night session: trading-day date, actual evening time", () => {
    const bar = { day: "2026-12-11", ts: taipei(2026, 12, 10, 15, 0) };
    expect(fmtBarLabel(bar, "60m")).toBe("12/11 15:00");
    expect(fmtBarLabel(bar, "5m")).toBe("12/11 15:00");
    expect(fmtBarDateTime(bar, "1m")).toBe("2026/12/11 15:00");
  });

  test("intraday after midnight and day session keep their times", () => {
    expect(fmtBarLabel({ day: "2026-12-11", ts: taipei(2026, 12, 11, 0, 30) }, "5m")).toBe(
      "12/11 00:30",
    );
    expect(fmtBarLabel({ day: "2026-12-11", ts: taipei(2026, 12, 11, 8, 45) }, "60m")).toBe(
      "12/11 08:45",
    );
  });
});
