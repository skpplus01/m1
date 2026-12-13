// Unit tests for the user-defined top/bottom fractal （頂/底分型）
// indicator: a temporary-extreme state machine on raw bars (no inclusion
// merging). Confirmation uses 前L/前H (not the candidate's own L/H):
// at formation the low/high of the bar before the candidate; after an
// extreme-breaking replacement, the previous bar's low/high when the
// replacement did not already trade past it, otherwise the first
// strictly-beyond low/high found scanning backwards (at most to the
// previous same-kind fractal's confirming bar) — finding none abandons
// the candidate. Run: bun test client/src/indicators.test.ts
import { describe, expect, test } from "bun:test";
import { computeFractals as computeFractalsFull, type Bar } from "./indicators";

// Existing shape tests assert kind/index/price/confirmIndex only; the
// covered-volume fields are asserted in their own describe block below
// via computeFractalsFull.
function computeFractals(barsIn: Bar[], closedCount?: number) {
  return computeFractalsFull(barsIn, closedCount).map(
    ({ kind, index, price, confirmIndex }) => ({ kind, index, price, confirmIndex }),
  );
}

// Bars from [high, low] pairs, optionally [high, low, open, close] when a
// test needs a specific close direction (same-bar double breaks, where
// the close direction must NOT matter). Default open = low, close = high
// (an up bar). Only h/l matter for fractals.
function bars(pairs: [number, number, number?, number?][]): Bar[] {
  return pairs.map(([h, l, o, c], i) => ({
    s: i,
    day: "2026-01-05",
    ts: i * 60000,
    contract: "202601",
    o: o ?? l,
    h,
    l,
    c: c ?? h,
    v: 1,
  }));
}

describe("temporary top: confirmation threshold is 前L, not its own L", () => {
  test("H > prev H and L > prev L forms a temporary top; breaking its own L does not confirm, breaking 前L does", () => {
    const seq = bars([
      [10, 5],
      [12, 7], // temporary top: extreme H 12, 前L = 5
      [11, 6], // L 6 < own L 7 but > 前L 5: no confirmation
      [11, 4], // L 4 < 前L 5, H still unbroken: confirms
    ]);
    expect(computeFractals(seq, 3)).toEqual([]);
    expect(computeFractals(seq)).toEqual([
      { kind: "top", index: 1, price: 12, confirmIndex: 3 },
    ]);
  });

  test("an H break first replaces the temporary top; the new 前L is the low of the bar before the breaking bar", () => {
    const seq = bars([
      [10, 5],
      [12, 7], // temporary top (H 12, 前L 5)
      [13, 8], // H 13 > 12: new temporary top, 前L = previous bar's L = 7
      //         (not its own L 8)
      [12, 8], // L 8 > 前L 7: no confirmation
      [12, 7], // L 7 only equals 前L 7: no confirmation
      [12, 6], // L 6 < 前L 7: confirms the replacement, not the original
    ]);
    expect(computeFractals(seq, 5)).toEqual([]);
    expect(computeFractals(seq)).toEqual([
      { kind: "top", index: 2, price: 13, confirmIndex: 5 },
    ]);
  });

  test("the H-breaking bar becomes the candidate even if it does not itself form one vs its predecessor", () => {
    const f = computeFractals(
      bars([
        [10, 5],
        [12, 7], // temporary top (H 12, 前L 5)
        [11, 8], // neither break (H < 12, L > 5): candidate waits
        [13, 7], // H 13 > 12 breaks; vs predecessor L fell, so no formation,
        //         but it still becomes the new temporary top. Its L 7 <
        //         predecessor's L 8, so 前L scans back: 8, 7 (equal, skip),
        //         5 -> 前L = 5 (not predecessor's L 8, not its own L 7)
        [12, 8], // L 8 > 前L 5: no confirmation
        [12, 7], // L 7 > 前L 5: still no confirmation
        [12, 4], // L 4 < 前L 5 confirms it
      ]),
    );
    expect(f).toEqual([{ kind: "top", index: 3, price: 13, confirmIndex: 6 }]);
  });

  test("candidate waits through bars that break neither threshold; a formation-like bar without an H break does not replace it", () => {
    const seq = bars([
      [10, 5],
      [14, 9], // temporary top (H 14, 前L 5)
      [12, 10], // neither break
      [13, 11], // H/L both above predecessor, but H 13 < 14: no replacement
      [13, 8], // L 8 < own L 9 but > 前L 5: still no confirmation
      [13, 4], // L 4 < 前L 5 confirms the original candidate
    ]);
    expect(computeFractals(seq, 5)).toEqual([]);
    expect(computeFractals(seq)).toEqual([
      { kind: "top", index: 1, price: 14, confirmIndex: 5 },
    ]);
  });

  test("an unconfirmed temporary top at the end is not reported", () => {
    expect(
      computeFractals(
        bars([
          [10, 5],
          [12, 7],
        ]),
      ),
    ).toEqual([]);
  });

  test("monotonic up bars keep replacing the candidate and never confirm", () => {
    expect(
      computeFractals(
        bars([
          [10, 5],
          [11, 6],
          [12, 7],
          [13, 8],
        ]),
      ),
    ).toEqual([]);
  });
});

describe("temporary bottom (mirror): confirmation threshold is 前H, not its own H", () => {
  test("L < prev L and H < prev H forms a temporary bottom; breaking its own H does not confirm, breaking 前H does", () => {
    const seq = bars([
      [12, 7],
      [10, 5], // temporary bottom: extreme L 5, 前H = 12
      [11, 6], // H 11 > own H 10 but < 前H 12: no confirmation
      [13, 6], // H 13 > 前H 12, L still unbroken: confirms
    ]);
    expect(computeFractals(seq, 3)).toEqual([]);
    expect(computeFractals(seq)).toEqual([
      { kind: "bottom", index: 1, price: 5, confirmIndex: 3 },
    ]);
  });

  test("an L break first replaces the temporary bottom; the new 前H is the high of the bar before the breaking bar", () => {
    const seq = bars([
      [12, 7],
      [10, 5], // temporary bottom (L 5, 前H 12)
      [9, 4], // L 4 < 5: new temporary bottom, 前H = previous bar's H = 10
      //        (not its own H 9)
      [9, 6], // H 9 < 前H 10: no confirmation
      [10, 6], // H 10 only equals 前H 10: no confirmation
      [11, 6], // H 11 > 前H 10: confirms the replacement
    ]);
    expect(computeFractals(seq, 5)).toEqual([]);
    expect(computeFractals(seq)).toEqual([
      { kind: "bottom", index: 2, price: 4, confirmIndex: 5 },
    ]);
  });

  test("the L-breaking bar becomes the candidate even if it does not itself form one vs its predecessor", () => {
    const g = computeFractals(
      bars([
        [12, 7],
        [10, 5], // temporary bottom (L 5, 前H 12)
        [9, 6], // neither break (L > 5, H < 12): candidate waits
        [10, 4], // L 4 < 5 breaks; vs predecessor H rose, so no formation,
        //         but it still becomes the new temporary bottom. Its
        //         H 10 > predecessor's H 9, so 前H scans back: 9, 10
        //         (equal, skip), 12 -> 前H = 12 (not predecessor's H 9,
        //         not its own H 10)
        [9, 6], // H 9 < 前H 12: no confirmation
        [10, 6], // H 10 < 前H 12: still no confirmation
        [13, 6], // H 13 > 前H 12 confirms it
      ]),
    );
    expect(g).toEqual([{ kind: "bottom", index: 3, price: 4, confirmIndex: 6 }]);
  });

  test("candidate waits through bars that break neither threshold; a formation-like bar without an L break does not replace it", () => {
    const seq = bars([
      [19, 14],
      [15, 10], // temporary bottom (L 10, 前H 19)
      [17, 12], // neither break
      [16, 11], // H/L both below predecessor, but L 11 > 10: no replacement
      [16, 12], // H 16 > own H 15 but < 前H 19: still no confirmation
      [20, 12], // H 20 > 前H 19 confirms the original candidate
    ]);
    expect(computeFractals(seq, 5)).toEqual([]);
    expect(computeFractals(seq)).toEqual([
      { kind: "bottom", index: 1, price: 10, confirmIndex: 5 },
    ]);
  });

  test("an unconfirmed temporary bottom at the end is not reported; monotonic down bars never confirm", () => {
    expect(
      computeFractals(
        bars([
          [12, 7],
          [10, 5],
        ]),
      ),
    ).toEqual([]);
    expect(
      computeFractals(
        bars([
          [13, 8],
          [12, 7],
          [11, 6],
          [10, 5],
        ]),
      ),
    ).toEqual([]);
  });
});

describe("equality never forms or breaks (strict > and <)", () => {
  test("equal L or equal H does not form a temporary top", () => {
    // L equal to predecessor: no candidate, so the next L drop confirms nothing.
    expect(
      computeFractals(
        bars([
          [10, 5],
          [12, 5],
          [11, 4],
        ]),
      ),
    ).toEqual([]);
    // H equal to predecessor: no candidate either.
    expect(
      computeFractals(
        bars([
          [10, 5],
          [10, 7],
          [9, 6],
        ]),
      ),
    ).toEqual([]);
  });

  test("equal H or equal L does not form a temporary bottom", () => {
    expect(
      computeFractals(
        bars([
          [12, 7],
          [10, 7],
          [11, 8],
        ]),
      ),
    ).toEqual([]);
    expect(
      computeFractals(
        bars([
          [12, 7],
          [12, 5],
          [13, 6],
        ]),
      ),
    ).toEqual([]);
  });

  test("L exactly equal to 前L does not confirm a temporary top; a later strict break confirms the original", () => {
    const seq = bars([
      [10, 5],
      [12, 7], // temporary top (H 12, 前L 5)
      [12, 7], // identical bar: equality is not a break
      [12, 5], // H equal (no replacement), L equal to 前L: no confirmation
      [12, 4], // L 4 < 前L 5 confirms the original
    ]);
    expect(computeFractals(seq, 4)).toEqual([]);
    expect(computeFractals(seq)).toEqual([
      { kind: "top", index: 1, price: 12, confirmIndex: 4 },
    ]);
  });

  test("an H break with L exactly equal still replaces the temporary top", () => {
    const f = computeFractals(
      bars([
        [10, 5],
        [12, 7], // temporary top (H 12, 前L 5)
        [13, 7], // H breaks, L equal: replacement candidate (H 13, 前L = prev L 7)
        [12, 6], // L 6 < 前L 7 confirms the replacement
      ]),
    );
    expect(f).toEqual([{ kind: "top", index: 2, price: 13, confirmIndex: 3 }]);
  });

  test("H exactly equal to 前H does not confirm a temporary bottom; a later strict break confirms the original", () => {
    const seq = bars([
      [12, 7],
      [10, 5], // temporary bottom (L 5, 前H 12)
      [10, 5], // identical bar: equality is not a break
      [12, 5], // L equal (no replacement), H equal to 前H: no confirmation
      [13, 5], // H 13 > 前H 12 confirms the original
    ]);
    expect(computeFractals(seq, 4)).toEqual([]);
    expect(computeFractals(seq)).toEqual([
      { kind: "bottom", index: 1, price: 5, confirmIndex: 4 },
    ]);
  });

  test("an L break with H exactly equal still replaces the temporary bottom", () => {
    const f = computeFractals(
      bars([
        [12, 7],
        [10, 5], // temporary bottom (L 5, 前H 12)
        [10, 4], // L breaks, H equal: replacement candidate (L 4, 前H = prev H 10)
        [11, 6], // H 11 > 前H 10 confirms the replacement
      ]),
    );
    expect(f).toEqual([{ kind: "bottom", index: 2, price: 4, confirmIndex: 3 }]);
  });
});

describe("same-bar double break: the extreme break wins, old candidate is not confirmed", () => {
  // One bar breaks both thresholds (top: H > candidate H and L < 前L;
  // bottom: L < candidate L and H > 前H). The bar made a new extreme
  // beyond the candidate, so it becomes the new temporary top/bottom and
  // the old candidate is discarded — regardless of the close direction.
  // Confirmation requires the 前L/前H break to come strictly before the
  // extreme break, which a single bar cannot establish. The outer bar
  // also traded past the previous bar's L/H, so its own 前L/前H comes
  // from the scan-back rule; each sequence starts with an anchor bar
  // (very low L / very high H) for the scan to find. Without such a
  // bar the replacement is abandoned instead (see scan-back describe).
  test("top candidate, outer up bar: candidate updates and confirms later", () => {
    const seq = bars([
      [14, 2], // anchor: scan-back target L 2
      [10, 5],
      [12, 7], // temporary top (H 12, 前L 5)
      [13, 4], // double break, up (open 4, close 13): new temporary top;
      //         L 4 < prev L 7, so 前L scans back 7, 5, 2 -> 2;
      //         original NOT confirmed
      [12, 1], // L 1 < 前L 2 confirms the replacement
    ]);
    expect(computeFractals(seq, 4)).toEqual([]);
    expect(computeFractals(seq)).toEqual([
      { kind: "top", index: 3, price: 13, confirmIndex: 4 },
    ]);
  });

  test("top candidate, outer flat bar (close = open): candidate updates", () => {
    const seq = bars([
      [14, 2],
      [10, 5],
      [12, 7],
      [13, 4, 10, 10], // double break, flat: new temporary top, 前L scans to 2
      [12, 1], // L 1 < 前L 2 confirms the replacement
    ]);
    expect(computeFractals(seq, 4)).toEqual([]);
    expect(computeFractals(seq)).toEqual([
      { kind: "top", index: 3, price: 13, confirmIndex: 4 },
    ]);
  });

  test("top candidate, outer down bar: H was still broken, so candidate updates, original does not confirm", () => {
    const seq = bars([
      [14, 2],
      [10, 5],
      [12, 7], // temporary top (H 12, 前L 5)
      [13, 4, 13, 4], // double break, down: H 13 > 12 broke, so it becomes
      //               the new temporary top with 前L scanned back to 2
      [12, 1], // L 1 < 前L 2 confirms the replacement
    ]);
    expect(computeFractals(seq, 4)).toEqual([]);
    expect(computeFractals(seq)).toEqual([
      { kind: "top", index: 3, price: 13, confirmIndex: 4 },
    ]);
  });

  test("bottom candidate, outer down bar: candidate updates and confirms later", () => {
    const seq = bars([
      [16, 11], // anchor: scan-back target H 16
      [12, 7], // temporary bottom (L 7, 前H 16)
      [10, 5], // L break: new temporary bottom (L 5, 前H = prev H 12)
      [13, 4, 13, 4], // double break, down: new temporary bottom;
      //               H 13 > prev H 10, so 前H scans back 10, 12, 16
      //               -> 16; original NOT confirmed
      [17, 6], // H 17 > 前H 16 confirms the replacement
    ]);
    expect(computeFractals(seq, 4)).toEqual([]);
    expect(computeFractals(seq)).toEqual([
      { kind: "bottom", index: 3, price: 4, confirmIndex: 4 },
    ]);
  });

  test("bottom candidate, outer up bar: L was still broken, so candidate updates, original does not confirm", () => {
    const seq = bars([
      [16, 11],
      [12, 7],
      [10, 5], // temporary bottom (L 5, 前H 12)
      [13, 4], // double break, up (open 4, close 13): L 4 < 5 broke, so it
      //         becomes the new temporary bottom with 前H scanned
      //         back to 16 (the 2026-07-08/07-09 daily shape)
      [17, 6], // H 17 > 前H 16 confirms the replacement
    ]);
    expect(computeFractals(seq, 4)).toEqual([]);
    expect(computeFractals(seq)).toEqual([
      { kind: "bottom", index: 3, price: 4, confirmIndex: 4 },
    ]);
  });

  test("bottom candidate, outer flat bar (close = open): candidate updates", () => {
    const seq = bars([
      [16, 11],
      [12, 7],
      [10, 5],
      [13, 4, 8, 8], // double break, flat: new temporary bottom, 前H scans to 16
      [17, 6], // H 17 > 前H 16 confirms the replacement
    ]);
    expect(computeFractals(seq, 4)).toEqual([]);
    expect(computeFractals(seq)).toEqual([
      { kind: "bottom", index: 3, price: 4, confirmIndex: 4 },
    ]);
  });
});

describe("independent top/bottom tracking", () => {
  test("a temporary top and temporary bottom coexist and confirm on different bars", () => {
    const f = computeFractals(
      bars([
        [20, 10],
        [28, 18], // temporary top (H 28, 前L 10)
        [24, 20], // neither top threshold broken
        [22, 19], // H/L below predecessor: temporary bottom (L 19, 前H 24);
        //          top still unbroken (L 19 > 前L 10)
        [25, 20], // H 25 > 前H 24 confirms the bottom; top still waits
        [26, 9], // L 9 < 前L 10 confirms the top
      ]),
    );
    expect(f).toEqual([
      { kind: "bottom", index: 3, price: 19, confirmIndex: 4 },
      { kind: "top", index: 1, price: 28, confirmIndex: 5 },
    ]);
  });

  test("alternating confirmations: each side restarts its search after confirming", () => {
    const f = computeFractals(
      bars([
        [10, 5],
        [12, 7], // temporary top (H 12, 前L 5)
        [11, 4], // L 4 < 前L 5 confirms top 1; also forms temporary
        //         bottom (L 4, 前H 12)
        [13, 8], // H 13 > 前H 12 confirms bottom 2; forms temporary
        //         top (H 13, 前L 4)
        [12, 3], // L 3 < 前L 4 confirms top 3
      ]),
    );
    expect(f).toEqual([
      { kind: "top", index: 1, price: 12, confirmIndex: 2 },
      { kind: "bottom", index: 2, price: 4, confirmIndex: 3 },
      { kind: "top", index: 3, price: 13, confirmIndex: 4 },
    ]);
  });
});

describe("confirmation timing / no repaint", () => {
  test("forming (unclosed) confirming bar produces no fractal until it closes", () => {
    const topSeq = bars([
      [10, 5],
      [12, 7], // temporary top (H 12, 前L 5)
      [11, 4], // L 4 < 前L 5 would confirm once closed
    ]);
    expect(computeFractals(topSeq, 2)).toEqual([]);
    expect(computeFractals(topSeq, 3)).toEqual([
      { kind: "top", index: 1, price: 12, confirmIndex: 2 },
    ]);

    const bottomSeq = bars([
      [12, 7],
      [10, 5], // temporary bottom (L 5, 前H 12)
      [13, 6], // H 13 > 前H 12 would confirm once closed
    ]);
    expect(computeFractals(bottomSeq, 2)).toEqual([]);
    expect(computeFractals(bottomSeq, 3)).toEqual([
      { kind: "bottom", index: 1, price: 5, confirmIndex: 2 },
    ]);
  });

  test("a confirmed fractal does not move when later bars make a higher high", () => {
    const seq = bars([
      [10, 5],
      [12, 7], // temporary top (H 12, 前L 5)
      [11, 4], // confirms top 1; forms temporary bottom (L 4, 前H 12)
      [15, 10], // confirms bottom 2; forms a new temporary top (H 15, 前L 4)
      [14, 3], // L 3 < 前L 4 confirms top 3
    ]);
    const atConfirm = computeFractals(seq, 3);
    expect(atConfirm).toEqual([
      { kind: "top", index: 1, price: 12, confirmIndex: 2 },
    ]);
    expect(computeFractals(seq)).toEqual([
      { kind: "top", index: 1, price: 12, confirmIndex: 2 },
      { kind: "bottom", index: 2, price: 4, confirmIndex: 3 },
      { kind: "top", index: 3, price: 15, confirmIndex: 4 },
    ]);
  });
});

describe("regression: real TX daily bars 2026-06-24..2026-07-14, 前H/前L scan-back definition", () => {
  // Stored daily bars (o/h/l/c) around the segment the user flagged
  // (2026-07-06..07-09), hand-computed under the user's rule: 前H/前L
  // is the high/low of the bar before the candidate at formation, and
  // after a replacement follows the scan-back rule (see 07-09 below).
  // Starting from no candidate on 2026-06-24 matches full history: the
  // preceding temporary top (2026-06-23, H 49,240, 前L = 2026-06-22
  // L 46,729) was confirmed on 2026-06-24 (L 45,898 < 46,729), and the
  // temporary bottom formed 2026-06-24 (L 45,898, 前H 49,240) was
  // replaced on 2026-06-25 with 前H = 06-24 H 47,072 — the same state
  // this segment reaches by forming the bottom on 06-25.
  //
  // Hand computation (candidate: extreme / confirmation threshold):
  //   06-25 bottom forms (L 45,063 / 前H 47,072)
  //   06-26 L break: bottom moves (44,264 / 前H = 06-25 H 46,997)
  //   06-29 L break: bottom moves (44,135 / 前H = 06-26 H 46,884)
  //   06-30 H 46,883 < 前H 46,884 by 1: no confirmation yet;
  //         top forms (46,883 / 前L 44,135)
  //   07-01 H 47,695 > 前H 46,884 confirms 06-29 bottom;
  //         top H break: top moves (47,695 / 前L = 06-30 L 45,038)
  //   07-02..07-07 lows 45,780/45,271/46,531/45,599 all > 前L 45,038:
  //         top waits (07-06 is NOT a top);
  //         bottom forms 07-02 (45,780 / 前H 47,695), L break 07-03
  //         moves it (45,271 / 前H = 07-02 H 47,548)
  //   07-06 H 47,547 < 前H 47,548 by 1: 07-03 is NOT a bottom
  //   07-08 L 44,904 < 前L 45,038 confirms 07-01 top;
  //         bottom L break: bottom moves (44,904 / 前H = 07-07 H 47,500)
  //   07-09 L 44,575 breaks again: bottom moves; its H 46,158 >
  //         07-08 H 46,003, so 前H scans back (07-08 46,003 no,
  //         07-07 47,500 first above 46,158) -> 前H 47,500.
  //         07-08 must NOT be marked
  //   07-10 H 46,495 < 前H 47,500: 07-09 bottom NOT confirmed;
  //         top forms (46,495 / 前L 44,575)
  //   07-13 H equal (no move), L 45,251 breaks top's own L 45,701 but
  //         not 前L 44,575: no confirmation
  //   07-14 L 43,852 < 前L 44,575 confirms 07-10 top;
  //         bottom L break moves it (43,852 / H 45,888 <= 07-13
  //         H 46,495, so 前H = 46,495), unconfirmed — the 07-09
  //         candidate is discarded unmarked
  const rows: [string, number, number, number, number][] = [
    // day, open, high, low, close
    ["2026-06-24", 46940, 47072, 45898, 46387],
    ["2026-06-25", 46361, 46997, 45063, 46544],
    ["2026-06-26", 46430, 46884, 44264, 44373],
    ["2026-06-29", 44900, 45637, 44135, 45550],
    ["2026-06-30", 45580, 46883, 45038, 46730],
    ["2026-07-01", 46684, 47695, 46365, 47231],
    ["2026-07-02", 47170, 47548, 45780, 46599],
    ["2026-07-03", 46300, 47223, 45271, 46966],
    ["2026-07-06", 47030, 47547, 46531, 46886],
    ["2026-07-07", 47000, 47500, 45599, 45775],
    ["2026-07-08", 45965, 46003, 44904, 45564],
    ["2026-07-09", 45458, 46158, 44575, 45678],
    ["2026-07-10", 45800, 46495, 45701, 46281],
    ["2026-07-13", 45800, 46495, 45251, 45617],
    ["2026-07-14", 45534, 45888, 43852, 44815],
  ];
  const seq: Bar[] = rows.map(([day, o, h, l, c], i) => ({
    s: i,
    day,
    ts: i * 86400000,
    contract: "202607",
    o,
    h,
    l,
    c,
    v: 1,
  }));

  test("頂 marks 07-01 (H 47,695, confirmed 07-08); 07-09 temporary bottom's 前H scans back to 47,500 so 07-10 does not confirm it; 07-06 is not a top and 07-03 is not a bottom", () => {
    expect(computeFractals(seq)).toEqual([
      { kind: "bottom", index: 3, price: 44135, confirmIndex: 5 }, // 06-29, confirmed 07-01
      { kind: "top", index: 5, price: 47695, confirmIndex: 10 }, // 07-01, confirmed 07-08
      { kind: "top", index: 12, price: 46495, confirmIndex: 14 }, // 07-10, confirmed 07-14
    ]);
  });
});

describe("replacement scan-back threshold （往回找前H/前L） and abandonment", () => {
  test("bottom: replacement H above previous H scans back to first strictly higher H as 前H", () => {
    const seq = bars([
      [20, 15],
      [18, 10], // temporary bottom (L 10, 前H 20)
      [19, 9], // L break: new temporary bottom; H 19 > prev H 18, so
      //         前H scans back: 18 no, 20 yes -> 前H 20
      [19, 11], // H 19 > prev H 18 but < 前H 20: no confirmation
      [21, 11], // H 21 > 前H 20 confirms the replacement
    ]);
    expect(computeFractals(seq, 4)).toEqual([]);
    expect(computeFractals(seq)).toEqual([
      { kind: "bottom", index: 2, price: 9, confirmIndex: 4 },
    ]);
  });

  test("bottom: scan reaching the previous bottom's confirming bar without a higher H abandons the candidate; search restarts next bar", () => {
    const seq = bars([
      [12, 7],
      [10, 5], // temporary bottom 1 (L 5, 前H 12)
      [13, 6], // H 13 > 前H 12 confirms bottom 1; temporary top (H 13, 前L 5)
      [11, 4], // L 4 < 前L 5 confirms the top; temporary bottom (L 4, 前H 13)
      [14, 3], // L break: new temporary bottom, but H 14 > prev H 11 and
      //         scanning back to bottom 1's confirming bar (index 2)
      //         finds only H 11, 13 — none > 14: candidate abandoned
      [13, 5], // no formation vs predecessor; abandoned candidate
      //         cannot confirm here either
      [12, 2], // fresh temporary bottom (L 2, 前H 13)
      [14, 4], // H 14 > 前H 13 confirms it
    ]);
    expect(computeFractals(seq)).toEqual([
      { kind: "bottom", index: 1, price: 5, confirmIndex: 2 },
      { kind: "top", index: 2, price: 13, confirmIndex: 3 },
      { kind: "bottom", index: 6, price: 2, confirmIndex: 7 },
    ]);
  });

  test("bottom: the previous confirming bar itself is included in the scan", () => {
    const seq = bars([
      [12, 7],
      [10, 5], // temporary bottom 1 (L 5, 前H 12)
      [15, 6], // confirms bottom 1 (confirming bar H 15);
      //         temporary top (H 15, 前L 5)
      [11, 4], // L 4 < 前L 5 confirms that top;
      //         temporary bottom (L 4, 前H 15)
      [14, 3], // L break; H 14 > prev H 11, scan back: 11 no, then the
      //         confirming bar's H 15 > 14 -> 前H 15, candidate kept
      [14, 5], // H 14 < 前H 15: no confirmation
      [16, 5], // H 16 > 前H 15 confirms
    ]);
    expect(computeFractals(seq, 6)).toEqual([
      { kind: "bottom", index: 1, price: 5, confirmIndex: 2 },
      { kind: "top", index: 2, price: 15, confirmIndex: 3 },
    ]);
    expect(computeFractals(seq)).toEqual([
      { kind: "bottom", index: 1, price: 5, confirmIndex: 2 },
      { kind: "top", index: 2, price: 15, confirmIndex: 3 },
      { kind: "bottom", index: 4, price: 3, confirmIndex: 6 },
    ]);
  });

  test("bottom: no previous bottom — scan to data start finding nothing abandons the candidate", () => {
    const seq = bars([
      [12, 7],
      [10, 5], // temporary bottom (L 5, 前H 12)
      [13, 4], // L break; H 13 > prev H 10, scan back 10, 12: none > 13,
      //         candidate abandoned (2024-02-20 daily shape)
      [11, 6], // no formation; nothing confirms
      [10, 3], // fresh temporary bottom (L 3, 前H 11)
      [12, 5], // H 12 > 前H 11 confirms it
    ]);
    expect(computeFractals(seq, 4)).toEqual([]);
    expect(computeFractals(seq)).toEqual([
      { kind: "bottom", index: 4, price: 3, confirmIndex: 5 },
    ]);
  });

  test("bottom: a scanned bar with H exactly equal to the new bottom's H does not qualify; H equal to 前H does not confirm", () => {
    const seq = bars([
      [23, 18],
      [21, 13], // temporary bottom (L 13, 前H 23)
      [20, 11], // L break, H 20 <= prev H 21: 前H = 21
      [21, 10], // L break; H 21 > prev H 20, scan back: 20 no,
      //          21 equal (skip), 23 yes -> 前H 23
      [23, 12], // H 23 only equals 前H 23: no confirmation
      [24, 12], // H 24 > 前H 23 confirms
    ]);
    expect(computeFractals(seq, 5)).toEqual([]);
    expect(computeFractals(seq)).toEqual([
      { kind: "bottom", index: 3, price: 10, confirmIndex: 5 },
    ]);
  });

  test("top (mirror): replacement L below previous L scans back to first strictly lower L as 前L", () => {
    const seq = bars([
      [15, 10],
      [20, 12], // temporary top (H 20, 前L 10)
      [21, 11], // H break: new temporary top; L 11 < prev L 12, so
      //          前L scans back: 12 no, 10 yes -> 前L 10
      [19, 11], // L 11 < prev L 12 but > 前L 10: no confirmation
      [19, 9], // L 9 < 前L 10 confirms the replacement
    ]);
    expect(computeFractals(seq, 4)).toEqual([]);
    expect(computeFractals(seq)).toEqual([
      { kind: "top", index: 2, price: 21, confirmIndex: 4 },
    ]);
  });

  test("top (mirror): scan reaching the previous top's confirming bar without a lower L abandons the candidate; search restarts next bar", () => {
    const seq = bars([
      [23, 18],
      [25, 20], // temporary top 1 (H 25, 前L 18)
      [24, 17], // L 17 < 前L 18 confirms top 1; temporary bottom (L 17, 前H 25)
      [26, 19], // H 26 > 前H 25 confirms the bottom; temporary top (H 26, 前L 17)
      [27, 16], // H break: new temporary top, but L 16 < prev L 19 and
      //          scanning back to top 1's confirming bar (index 2)
      //          finds only L 19, 17 — none < 16: candidate abandoned
      [25, 17], // no formation vs predecessor; nothing confirms
      [28, 18], // fresh temporary top (H 28, 前L 17)
      [26, 16], // L 16 < 前L 17 confirms it
    ]);
    expect(computeFractals(seq)).toEqual([
      { kind: "top", index: 1, price: 25, confirmIndex: 2 },
      { kind: "bottom", index: 2, price: 17, confirmIndex: 3 },
      { kind: "top", index: 6, price: 28, confirmIndex: 7 },
    ]);
  });

  test("top (mirror): no previous top — scan to data start finding nothing abandons the candidate", () => {
    const seq = bars([
      [23, 18],
      [25, 20], // temporary top (H 25, 前L 18)
      [26, 17], // H break; L 17 < prev L 20, scan back 20, 18: none < 17,
      //          candidate abandoned
      [24, 19], // no formation; nothing confirms
      [27, 20], // fresh temporary top (H 27, 前L 19)
      [25, 18], // L 18 < 前L 19 confirms it
    ]);
    expect(computeFractals(seq, 4)).toEqual([]);
    expect(computeFractals(seq)).toEqual([
      { kind: "top", index: 4, price: 27, confirmIndex: 5 },
    ]);
  });

  test("top (mirror): a scanned bar with L exactly equal to the new top's L does not qualify; L equal to 前L does not confirm", () => {
    const seq = bars([
      [12, 7],
      [17, 9], // temporary top (H 17, 前L 7)
      [19, 10], // H break, L 10 >= prev L 9: 前L = 9
      [20, 9], // H break; L 9 < prev L 10, scan back: 10 no,
      //         9 equal (skip), 7 yes -> 前L 7
      [18, 7], // L 7 only equals 前L 7: no confirmation
      [18, 6], // L 6 < 前L 7 confirms
    ]);
    expect(computeFractals(seq, 5)).toEqual([]);
    expect(computeFractals(seq)).toEqual([
      { kind: "top", index: 3, price: 20, confirmIndex: 5 },
    ]);
  });
});

describe("regression: real TX daily bars 2024-01-29..2024-03-01, scan-back abandonment", () => {
  // Stored daily bars (h/l) for the segment the user flagged. From no
  // candidate on 2024-01-29: bottom 2024-02-01 (L 17,882) confirms
  // 02-02; temporary bottom forms 02-19 (L 18,618, 前H 18,727) and
  // 02-20 breaks its L (18,596) with H 18,754 > 02-19 H 18,692, so
  // 前H scans back to the previous bottom's confirming bar 02-02 —
  // H values 18,692 / 18,727 / 18,696 / 18,102 / 18,105, none above
  // 18,754 — and the candidate is abandoned: 02-20 is NOT a bottom.
  // Mirror on top: 02-27 (H 19,020) replaces the temporary top with
  // L 18,750 < 02-26 L 18,853, so 前L scans back to 02-22 L 18,670;
  // 02-29 L 18,805 does not break it, so 02-27 is not confirmed
  // there either.
  const rows: [string, number, number][] = [
    ["2024-01-29", 18135, 17960],
    ["2024-01-30", 18152, 18058],
    ["2024-01-31", 18066, 17904],
    ["2024-02-01", 18044, 17882],
    ["2024-02-02", 18105, 17951],
    ["2024-02-05", 18102, 17958],
    ["2024-02-15", 18696, 18026],
    ["2024-02-16", 18727, 18633],
    ["2024-02-19", 18692, 18618],
    ["2024-02-20", 18754, 18596],
    ["2024-02-21", 18817, 18659],
    ["2024-02-22", 18890, 18670],
    ["2024-02-23", 19004, 18888],
    ["2024-02-26", 18996, 18853],
    ["2024-02-27", 19020, 18750],
    ["2024-02-29", 18997, 18805],
    ["2024-03-01", 19017, 18891],
  ];
  const seq: Bar[] = rows.map(([day, h, l], i) => ({
    s: i,
    day,
    ts: i * 86400000,
    contract: "202402",
    o: l,
    h,
    l,
    c: h,
    v: 1,
  }));

  test("2024-02-20 bottom candidate is abandoned and 2024-02-27 top is not confirmed on 02-29", () => {
    expect(computeFractals(seq)).toEqual([
      { kind: "top", index: 1, price: 18152, confirmIndex: 2 }, // 01-30, confirmed 01-31
      { kind: "bottom", index: 3, price: 17882, confirmIndex: 4 }, // 02-01, confirmed 02-02
    ]);
  });
});

describe("covered volume （涵蓋量） and volume/extreme mark （量價記號）", () => {
  // Bars from [high, low, volume] triples.
  function barsV(triples: [number, number, number][]): Bar[] {
    return triples.map(([h, l, v], i) => ({
      s: i,
      day: "2026-01-05",
      ts: i * 60000,
      contract: "202601",
      o: l,
      h,
      l,
      c: h,
      v,
    }));
  }
  const bottoms = (seq: Bar[]) =>
    computeFractalsFull(seq).filter((f) => f.kind === "bottom");
  const tops = (seq: Bar[]) => computeFractalsFull(seq).filter((f) => f.kind === "top");

  test("covered volume sums extreme bar through confirming bar inclusive; replacement resets the start; first of its kind is never marked", () => {
    const seq = barsV([
      [12, 7, 100],
      [10, 5, 10], // temporary bottom (L 5, 前H 12)
      [9, 4, 20], // L break: replacement temporary bottom (L 4, 前H = prev H 10)
      [11, 6, 30], // H 11 > 前H 10 confirms
    ]);
    expect(bottoms(seq)).toEqual([
      {
        kind: "bottom",
        index: 2,
        price: 4,
        confirmIndex: 3,
        volume: 50, // 20 + 30, from the replacement bar — not 10+20+30
        barCount: 2,
        prevIndex: null,
        prevPrice: null,
        prevVolume: null,
        marked: false,
      },
    ]);
  });

  test("bottom: larger covered volume AND lower low than previous bottom -> marked", () => {
    const seq = barsV([
      [12, 7, 1],
      [10, 5, 10], // temporary bottom 1 (L 5, 前H 12)
      [13, 6, 10], // confirms bottom 1: volume 20, price 5
      [11, 4, 15], // temporary bottom 2 (L 4 < 5, 前H 13)
      [14, 6, 15], // H 14 > 前H 13 confirms: volume 30 > 20 and 4 < 5
    ]);
    const [b1, b2] = bottoms(seq);
    expect(b1?.marked).toBe(false);
    expect(b2).toMatchObject({
      index: 3,
      price: 4,
      confirmIndex: 4,
      volume: 30,
      barCount: 2,
      prevIndex: 1,
      prevPrice: 5,
      prevVolume: 20,
      marked: true,
    });
  });

  test("bottom: larger volume but not lower (higher or equal low) -> not marked", () => {
    const higher = barsV([
      [12, 7, 1],
      [10, 5, 10],
      [13, 8, 10], // bottom 1: volume 20, price 5
      [12, 7, 15], // temporary bottom 2 (L 7, 前H 13)
      [14, 8, 15], // confirms: volume 30 > 20 but 7 > 5
    ]);
    expect(bottoms(higher)[1]).toMatchObject({ price: 7, volume: 30, marked: false });

    const equal = barsV([
      [12, 7, 1],
      [10, 5, 10],
      [13, 6, 10], // bottom 1: volume 20, price 5
      [11, 5, 15], // temporary bottom 2 (L 5, equal to previous price)
      [14, 6, 15], // confirms: volume 30 > 20 but low only equal
    ]);
    expect(bottoms(equal)[1]).toMatchObject({ price: 5, volume: 30, marked: false });
  });

  test("bottom: lower low but volume not larger (equal or smaller) -> not marked", () => {
    const equalVol = barsV([
      [12, 7, 1],
      [10, 5, 10],
      [13, 6, 10], // bottom 1: volume 20, price 5
      [11, 4, 10], // temporary bottom 2 (L 4 < 5)
      [14, 6, 10], // confirms: volume 20, only equal
    ]);
    expect(bottoms(equalVol)[1]).toMatchObject({ price: 4, volume: 20, marked: false });

    const smallerVol = barsV([
      [12, 7, 1],
      [10, 5, 10],
      [13, 6, 10],
      [11, 4, 5],
      [14, 6, 5], // confirms: volume 10 < 20
    ]);
    expect(bottoms(smallerVol)[1]).toMatchObject({ price: 4, volume: 10, marked: false });
  });

  test("top (mirror): larger covered volume AND higher high -> marked; higher but volume only equal -> not marked", () => {
    const markedSeq = barsV([
      [10, 5, 1],
      [12, 7, 10], // temporary top 1 (H 12, 前L 5)
      [11, 4, 10], // L 4 < 前L 5 confirms top 1: volume 20, price 12
      [14, 6, 15], // temporary top 2 (H 14 > 12, 前L 4)
      [13, 3, 15], // L 3 < 前L 4 confirms: volume 30 > 20 and 14 > 12
    ]);
    const [t1, t2] = tops(markedSeq);
    expect(t1?.marked).toBe(false);
    expect(t2).toMatchObject({
      index: 3,
      price: 14,
      volume: 30,
      prevPrice: 12,
      prevVolume: 20,
      marked: true,
    });

    const equalVol = barsV([
      [10, 5, 1],
      [12, 7, 10],
      [11, 4, 10],
      [14, 6, 10],
      [13, 3, 10], // volume 20, only equal
    ]);
    expect(tops(equalVol)[1]).toMatchObject({ price: 14, volume: 20, marked: false });
  });

  test("top: larger volume but not higher -> not marked", () => {
    const seq = barsV([
      [10, 5, 1],
      [16, 11, 10], // temporary top 1 (H 16, 前L 5)
      [15, 4, 10], // L 4 < 前L 5 confirms top 1: volume 20, price 16
      [12, 6, 15],
      [13, 7, 15], // temporary top 2 (H 13 < 16, 前L 6)
      [12, 5, 15], // L 5 < 前L 6 confirms: volume 30 > 20 but 13 < 16
    ]);
    expect(tops(seq)[1]).toMatchObject({ price: 13, volume: 30, marked: false });
  });

  test("comparison is same-kind only: a bottom is compared with the previous bottom, not an intervening top", () => {
    const seq = barsV([
      [12, 7, 1],
      [10, 5, 10],
      [13, 6, 10], // bottom 1 (volume 20, price 5); temporary top (H 13, 前L 5)
      [11, 4, 15], // confirms that top (L 4 < 前L 5, volume 25);
      //             temporary bottom 2 (L 4, 前H 13)
      [14, 6, 15], // confirms bottom 2: volume 30 vs previous BOTTOM 20
    ]);
    const b2 = bottoms(seq)[1];
    expect(b2).toMatchObject({ prevPrice: 5, prevVolume: 20, marked: true });
  });
});
