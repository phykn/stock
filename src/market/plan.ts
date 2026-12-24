import { addMonths, fromDay, lowerBound, toDay } from "../../feed/dates.js";
import type { AccountPoint } from "./account.ts";
import type { Market, Series } from "./market.ts";

export type Every = "day" | "week" | "month";

export interface Plan {
  /** Stays the same through every change, so two windows know they mean the same plan. */
  id?: string | undefined;
  ticker: string;
  /** Won bought each time. */
  amount: number;
  every: Every;
  /** First day, "YYYY-MM-DD". */
  since: string;
  /** Last day, once it has stopped. What was bought stays. */
  until?: string | undefined;
}

/** Trading days on which the plan buys. A closed day moves to the next open one. */
export function buyDays(dates: readonly string[], plan: Pick<Plan, "every" | "since" | "until">, start = 0): number[] {
  const first = Math.max(lowerBound(dates, plan.since), start);
  const end = plan.until ? lowerBound(dates, fromDay(toDay(plan.until) + 1)) : dates.length;
  if (plan.every === "day") return Array.from({ length: Math.max(0, end - first) }, (_, i) => first + i);
  const days: number[] = [];
  for (let n = 0; ; n++) {
    const date = plan.every === "week" ? fromDay(toDay(plan.since) + 7 * n) : addMonths(plan.since, n);
    const index = lowerBound(dates, date);
    if (index >= end) return days;
    if (index >= first && days.at(-1) !== index) days.push(index);
  }
}

export interface PlanResult {
  buys: number;
  putIn: number;
  value: number;
  /** Value ÷ money put in. */
  multiple: number;
  /** First and latest trading day it covers. */
  from: number;
  to: number;
}

/** What a plan is worth on trading day `to`; null before its first purchase. */
export function planResult(series: Series, days: readonly number[], amount: number, to: number): PlanResult | null {
  let units = 0;
  let buys = 0;
  for (const day of days) {
    if (day > to) break;
    units += 1 / series.level[day]!;
    buys++;
  }
  if (!buys) return null;
  const multiple = (units * series.level[to]!) / buys / (1 + series.cost);
  return { buys, putIn: buys * amount, value: buys * amount * multiple, multiple, from: days[0]!, to };
}

/** A plan together with everything needed to price it. */
export interface Holding {
  plan: Plan;
  series: Series;
  days: number[];
}

export function openPlan(market: Market, plan: Plan): Holding {
  const series = market.series.get(plan.ticker)!;
  return { plan, series, days: buyDays(market.dates, plan, series.start) };
}

/** Money put in and value of all holdings together from the first purchase to today, thinned to about `count` points. */
export function holdingsCurve(holdings: readonly Holding[], to: number, count: number): AccountPoint[] {
  const from = Math.min(...holdings.map(({ days }) => days[0] ?? Infinity));
  if (from > to) return [];
  const step = Math.max(1, (to - from) / Math.max(1, count - 1));
  const points: AccountPoint[] = [];
  const running = holdings.map(() => ({ next: 0, units: 0 }));
  for (let mark = from; ; mark += step) {
    const at = Math.min(to, Math.round(mark));
    let putIn = 0;
    let value = 0;
    holdings.forEach(({ plan, series, days }, i) => {
      const state = running[i]!;
      while (state.next < days.length && days[state.next]! <= at) state.units += 1 / series.level[days[state.next++]!]!;
      putIn += state.next * plan.amount;
      value += (plan.amount * state.units * series.level[at]!) / (1 + series.cost);
    });
    points.push({ at, putIn, value });
    if (at === to) return points;
  }
}

export interface Reasons {
  /** Won gained or lost because prices moved, dividends included. */
  price: number;
  /** Won gained or lost because the exchange rate moved. */
  fx: number;
  /** Won spent on changing money. */
  cost: number;
}

export const addReasons = (list: readonly Reasons[]): Reasons =>
  list.reduce((sum, { price, fx, cost }) => ({ price: sum.price + price, fx: sum.fx + fx, cost: sum.cost + cost }), { price: 0, fx: 0, cost: 0 });

/** Won paid per dollar on average over all purchases. */
export function averageRate(market: Market, holdings: readonly Holding[]): number {
  let won = 0;
  let dollars = 0;
  for (const { plan, days } of holdings) {
    won += plan.amount * days.length;
    for (const day of days) dollars += plan.amount / market.fx[day]!;
  }
  return won / dollars;
}

/**
 * Splits value minus money put in into what the market, the exchange rate and the broker did. The three add up exactly.
 * The exchange rate gets what it did to the money put in, so its sign always fits the average rate paid against today's.
 */
export function reasons(market: Market, series: Series, days: readonly number[], amount: number, to: number): Reasons {
  let price = 0;
  let fx = 0;
  let cost = 0;
  const rate = market.fx[to]!;
  for (const day of days) {
    if (day > to) break;
    const spent = amount / (1 + series.cost);
    const value = (spent * series.level[to]!) / series.level[day]!;
    const moved = spent * (rate / market.fx[day]! - 1);
    price += value - spent - moved;
    fx += moved;
    cost += spent - amount;
  }
  return { price, fx, cost };
}
