import { useSyncExternalStore } from "react";
import { readSaved, save } from "../data/storage.ts";
import { TICKERS } from "../../feed/tickers.js";
import { MAX_YEARS } from "../market/crowds.ts";
import type { Plan } from "../market/plan.ts";

export const MAX_AMOUNT = 10_000_000;

export interface Settings {
  /** Won bought each trading day in the comparisons. */
  amount: number;
  years: number;
  plans: Plan[];
}

const DEFAULTS: Settings = { amount: 10_000, years: 10, plans: [] };
const KEY = "settings";
const RECEIVED_KEY = "received";

const isAmount = (value: unknown): value is number => Number.isInteger(value) && Number(value) > 0 && Number(value) <= MAX_AMOUNT;
const isYears = (value: unknown): value is number => Number.isInteger(value) && Number(value) >= 1 && Number(value) <= MAX_YEARS;

const isDate = (value: unknown) => /^\d{4}-\d{2}-\d{2}$/.test(String(value)) && !Number.isNaN(Date.parse(String(value)));

export function isPlan(value: unknown): value is Plan {
  const plan = value as Partial<Plan> | null;
  return (
    typeof plan === "object" &&
    plan !== null &&
    (plan.id === undefined || typeof plan.id === "string") &&
    TICKERS.includes(String(plan.ticker)) &&
    isAmount(plan.amount) &&
    ["day", "week", "month"].includes(String(plan.every)) &&
    isDate(plan.since) &&
    (plan.until === undefined || isDate(plan.until))
  );
}

const isText = (value: unknown): value is string => typeof value === "string";
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** A plan whose last day cannot be read goes on, rather than being lost. */
const withoutBadEnd = (value: unknown) => {
  if (!isObject(value) || value.until === undefined || isDate(value.until)) return value;
  const { until: _, ...rest } = value;
  return rest;
};

/** Damaged parts fall back to their defaults one by one, so one bad value never costs someone their plans. */
export function repair(value: unknown): Settings {
  if (!isObject(value)) return DEFAULTS;
  return {
    amount: isAmount(value.amount) ? value.amount : DEFAULTS.amount,
    years: isYears(value.years) ? value.years : DEFAULTS.years,
    plans: Array.isArray(value.plans) ? value.plans.map(withoutBadEnd).filter(isPlan) : [],
  };
}

let current = repair(readSaved(KEY, isObject));
/** False once the browser refused to keep them. From then on they live only in this window. */
let kept = true;
const listeners = new Set<() => void>();

function change(next: Settings): void {
  if (JSON.stringify(next) === JSON.stringify(current)) return;
  current = next;
  listeners.forEach((listener) => listener());
}

/** Takes over what another window has saved in the meantime. */
export function refresh(): void {
  const saved = kept ? readSaved(KEY, isObject) : null;
  if (saved) change(repair(saved));
}

/** Changes the settings as they are now, not as this window last saw them. False when they could not be saved. */
export function update(part: Partial<Settings> | ((now: Settings) => Partial<Settings>)): boolean {
  refresh();
  const next = { ...current, ...(typeof part === "function" ? part(current) : part) };
  kept = save(KEY, next);
  change(next);
  return kept;
}

/** Where `plan` stands in the list, even after another window has changed it; -1 when it is gone. */
export function placeOf(plans: readonly Plan[], plan: Plan | undefined): number {
  const text = JSON.stringify(plan);
  return plans.findIndex((one) => (plan?.id ? one.id === plan.id : JSON.stringify(one) === text));
}

/** Puts `next` in the place of `old`, or at the end when another window has removed that one. */
export function swapPlan(plans: readonly Plan[], old: Plan | undefined, next: readonly Plan[]): Plan[] {
  const at = placeOf(plans, old);
  return at < 0 ? [...plans, ...next] : [...plans.slice(0, at), ...next, ...plans.slice(at + 1)];
}

export function onChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The settings as text for an address, and back. */
export const settingsAsText = () => btoa(JSON.stringify(current));

/**
 * Takes over settings that came in an address, unless this browser already has its own. `fromBrowser`: the plans of
 * someone who has only just moved here, which are taken as long as there are none, whatever else was set before. Only
 * once, so that opening the same address again does not bring back what was deleted since.
 */
export function receive(text: string, fromBrowser = false): void {
  const hasOwn = readSaved(KEY, isObject) !== null;
  if (hasOwn && (!fromBrowser || hasPlans() || readSaved(RECEIVED_KEY, isText) === text)) return;
  try {
    const carried = repair(JSON.parse(atob(text)));
    update(hasOwn ? { plans: carried.plans } : carried);
    save(RECEIVED_KEY, text);
  } catch (error) {
    console.warn("the address holds damaged settings", error);
  }
}

export const hasPlans = () => current.plans.length > 0;

export const useSettings = () => useSyncExternalStore(onChange, () => current);
