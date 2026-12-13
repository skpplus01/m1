// MA-breakout strategy (long only, max 1 contract, no pyramiding, no short):
//   flat:    first tick with price > MAX(MA5, MA10, MA20) buys 1 contract
//   holding: first tick with price < MIN(MA5, MA10, MA20) closes it
// Equality never triggers, and one tick cannot both close and re-enter.
// MA values include the forming bar (its close = current tick price), the
// same calculation the chart's MA indicators use; the strategy runs whether
// or not the MA indicator lines are shown. No trades until MA20 has warmed
// up (19 completed bars in the current segment + the forming bar).
//
// The simulator is fed one tick at a time (backtest replay) or one bar close
// at a time (live mode), so trades appear exactly when their trigger tick /
// bar is reached — never from future data. State is O(1) per tick: only the
// last 19 completed closes and their window sums are kept.

import type { Bar } from "./indicators";

export interface Trade {
  id: number;
  entryTs: number;
  /** Trading day the entry tick/bar belongs to (night session = next day). */
  entryDay: string;
  entryPrice: number;
  /** Bar key (s) of the bucket containing the entry, for chart markers. */
  entryBucketS: number;
  /** MAX(MA5,MA10,MA20) at the entry tick. */
  entryThreshold: number;
  exitTs: number | null;
  exitDay: string | null;
  exitPrice: number | null;
  exitBucketS: number | null;
  /** MIN(MA5,MA10,MA20) at the exit tick. */
  exitThreshold: number | null;
}

export interface StrategyState {
  /** Last up-to-19 completed bar closes in the current segment. */
  prevCloses: number[];
  sum4: number;
  sum9: number;
  sum19: number;
  /** Bucket (bar key) currently forming, null before the first tick. */
  bucketS: number | null;
  bucketDay: string;
  bucketClose: number;
  trades: Trade[];
  open: Trade | null;
  nextId: number;
}

const dayMs = (day: string) =>
  Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));

// Same segment rule as the chart indicators: a gap of more than 16 calendar
// days between trading days (missing/corrupt history) resets warm-up instead
// of averaging across the hole.
const SEGMENT_GAP_MS = 16 * 86400000;

function recomputeSums(s: {
  prevCloses: number[];
  sum4: number;
  sum9: number;
  sum19: number;
}): void {
  const p = s.prevCloses;
  let sum19 = 0;
  let sum9 = 0;
  let sum4 = 0;
  for (let i = 0; i < p.length; i++) {
    const v = p[i] ?? 0;
    sum19 += v;
    if (i >= p.length - 9) sum9 += v;
    if (i >= p.length - 4) sum4 += v;
  }
  s.sum19 = sum19;
  s.sum9 = sum9;
  s.sum4 = sum4;
}

export function createStrategyState(prevCloses: number[] = []): StrategyState {
  const s: StrategyState = {
    prevCloses: prevCloses.slice(-19),
    sum4: 0,
    sum9: 0,
    sum19: 0,
    bucketS: null,
    bucketDay: "",
    bucketClose: 0,
    trades: [],
    open: null,
    nextId: 1,
  };
  recomputeSums(s);
  return s;
}

/**
 * Completed closes to seed the simulator before the first replayed tick:
 * the tail of the last contiguous segment of history bars, or empty when
 * the first replayed day starts a new segment after a >16-day gap.
 */
export function prevClosesFromHistory(
  bars: Pick<Bar, "day" | "c">[],
  firstDay: string,
): number[] {
  if (bars.length === 0) return [];
  const last = bars[bars.length - 1];
  if (!last || dayMs(firstDay) - dayMs(last.day) > SEGMENT_GAP_MS) return [];
  let start = 0;
  for (let i = 1; i < bars.length; i++) {
    const prev = bars[i - 1];
    const cur = bars[i];
    if (prev && cur && dayMs(cur.day) - dayMs(prev.day) > SEGMENT_GAP_MS) {
      start = i;
    }
  }
  return bars.slice(start).map((b) => b.c).slice(-19);
}

/**
 * Copy for batched playback: ticks are applied to the clone and only
 * committed when the batch succeeds, so a failed day load mid-batch cannot
 * leave the strategy ahead of the replay position.
 */
export function cloneStrategyState(s: StrategyState): StrategyState {
  const trades = [...s.trades];
  let open: Trade | null = null;
  if (s.open !== null) {
    open = { ...s.open };
    const idx = trades.length - 1;
    if (idx >= 0 && trades[idx] === s.open) trades[idx] = open;
  }
  return { ...s, prevCloses: [...s.prevCloses], trades, open };
}

export interface StrategyTick {
  ts: number;
  /** Trading day this tick belongs to. */
  day: string;
  price: number;
  /** Bar key (s) of the timeframe bucket containing this tick. */
  bucketS: number;
}

/**
 * Feed one tick. Returns true when a trade opened or closed on this tick.
 * Bucket rollover finalizes the previous forming bar's close into the MA
 * history before evaluating the tick, mirroring the chart.
 */
export function applyStrategyTick(s: StrategyState, tick: StrategyTick): boolean {
  if (s.bucketS === null) {
    s.bucketS = tick.bucketS;
    s.bucketDay = tick.day;
  } else if (tick.bucketS !== s.bucketS) {
    if (dayMs(tick.day) - dayMs(s.bucketDay) > SEGMENT_GAP_MS) {
      s.prevCloses = [];
    } else {
      s.prevCloses.push(s.bucketClose);
      if (s.prevCloses.length > 19) {
        s.prevCloses.splice(0, s.prevCloses.length - 19);
      }
    }
    recomputeSums(s);
    s.bucketS = tick.bucketS;
    s.bucketDay = tick.day;
  }
  s.bucketClose = tick.price;

  // MA20 needs 19 completed closes + the forming bar; before that the
  // strategy does not trade.
  if (s.prevCloses.length < 19) return false;
  const ma5 = (s.sum4 + tick.price) / 5;
  const ma10 = (s.sum9 + tick.price) / 10;
  const ma20 = (s.sum19 + tick.price) / 20;

  if (s.open === null) {
    const threshold = Math.max(ma5, ma10, ma20);
    if (tick.price > threshold) {
      const trade: Trade = {
        id: s.nextId++,
        entryTs: tick.ts,
        entryDay: tick.day,
        entryPrice: tick.price,
        entryBucketS: tick.bucketS,
        entryThreshold: threshold,
        exitTs: null,
        exitDay: null,
        exitPrice: null,
        exitBucketS: null,
        exitThreshold: null,
      };
      s.trades.push(trade);
      s.open = trade;
      return true;
    }
    return false;
  }

  const threshold = Math.min(ma5, ma10, ma20);
  if (tick.price < threshold) {
    s.open.exitTs = tick.ts;
    s.open.exitDay = tick.day;
    s.open.exitPrice = tick.price;
    s.open.exitBucketS = tick.bucketS;
    s.open.exitThreshold = threshold;
    s.open = null;
    return true;
  }
  return false;
}

/**
 * Live-mode simulation: the same logic applied bar by bar at each bar's
 * close (entry/exit price = close, time = bar start). Tick-exact results
 * come from backtest replay.
 */
export function simulateBars(bars: Bar[]): Trade[] {
  const s = createStrategyState();
  for (const bar of bars) {
    applyStrategyTick(s, { ts: bar.ts, day: bar.day, price: bar.c, bucketS: bar.s });
  }
  return s.trades;
}

export interface StrategySummary {
  closedCount: number;
  wins: number;
  /** Win rate 0-100 over closed trades, null when none closed yet. */
  winRate: number | null;
  realizedPnl: number;
  /** Open position floating P&L at current price (0 when flat). */
  floatingPnl: number;
  /** Realized + floating, in points. */
  totalPnl: number;
  avgPnl: number | null;
  maxWin: number | null;
  maxLoss: number | null;
  /** Max peak-to-trough drawdown of the closed-trade cumulative curve. */
  maxDrawdown: number;
  openTrade: Trade | null;
}

export function summarizeTrades(
  trades: Trade[],
  currentPrice: number | null,
): StrategySummary {
  let closedCount = 0;
  let wins = 0;
  let realizedPnl = 0;
  let maxWin: number | null = null;
  let maxLoss: number | null = null;
  let cum = 0;
  let peak = 0;
  let maxDrawdown = 0;
  let openTrade: Trade | null = null;
  for (const t of trades) {
    if (t.exitPrice === null) {
      openTrade = t;
      continue;
    }
    const pnl = t.exitPrice - t.entryPrice;
    closedCount++;
    if (pnl > 0) wins++;
    realizedPnl += pnl;
    if (maxWin === null || pnl > maxWin) maxWin = pnl;
    if (maxLoss === null || pnl < maxLoss) maxLoss = pnl;
    cum += pnl;
    if (cum > peak) peak = cum;
    if (peak - cum > maxDrawdown) maxDrawdown = peak - cum;
  }
  const floatingPnl =
    openTrade !== null && currentPrice !== null
      ? currentPrice - openTrade.entryPrice
      : 0;
  return {
    closedCount,
    wins,
    winRate: closedCount > 0 ? (wins / closedCount) * 100 : null,
    realizedPnl,
    floatingPnl,
    totalPnl: realizedPnl + floatingPnl,
    avgPnl: closedCount > 0 ? realizedPnl / closedCount : null,
    maxWin,
    maxLoss,
    maxDrawdown,
    openTrade,
  };
}

