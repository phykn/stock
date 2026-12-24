import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Plan } from "../src/market/plan.ts";

const PLAN: Plan = { ticker: "SPY", amount: 5_000, every: "week", since: "2024-02-29" };
const DEFAULTS = { amount: 10_000, years: 10, plans: [] };

/** The settings module as a phone with this saved text would load it. */
async function load(saved?: unknown) {
  const kept = new Map(saved === undefined ? [] : [["mwol:settings", typeof saved === "string" ? saved : JSON.stringify(saved)]]);
  vi.stubGlobal("localStorage", { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => kept.set(key, value) });
  vi.resetModules();
  return { kept, ...(await import("../src/app/settings.ts")) };
}

beforeEach(() => vi.unstubAllGlobals());

describe("repair", () => {
  it("keeps what is sound and replaces the rest", async () => {
    const { repair } = await load();
    expect(repair({ amount: 3_000, years: 99, plans: [PLAN, { ...PLAN, ticker: "NOPE" }, { ...PLAN, since: "2024-13-45" }, null] })).toEqual({ amount: 3_000, years: 10, plans: [PLAN] });
    const stopped = { ...PLAN, until: "2025-01-31" };
    expect(repair({ plans: [stopped, { ...PLAN, until: "" }] }).plans).toEqual([stopped, PLAN]);
    expect(repair({ amount: "3000", years: 5, plans: "none" })).toEqual({ amount: 10_000, years: 5, plans: [] });
    expect(repair([])).toEqual(DEFAULTS);
    expect(repair(null)).toEqual(DEFAULTS);
  });
});

describe("two windows", () => {
  const OTHER = { ...PLAN, ticker: "QQQ" };

  it("keep what the other one has written down in the meantime", async () => {
    const { kept, update, swapPlan } = await load({ ...DEFAULTS, plans: [PLAN] });
    kept.set("mwol:settings", JSON.stringify({ ...DEFAULTS, plans: [PLAN, OTHER] }));
    expect(update({ years: 5 })).toBe(true);
    expect(JSON.parse(kept.get("mwol:settings")!)).toEqual({ amount: 10_000, years: 5, plans: [PLAN, OTHER] });

    // The first one was removed over there while it is being changed here.
    kept.set("mwol:settings", JSON.stringify({ ...DEFAULTS, plans: [OTHER] }));
    const changed = { ...PLAN, amount: 9_000 };
    update(({ plans }) => ({ plans: swapPlan(plans, PLAN, [changed]) }));
    expect(JSON.parse(kept.get("mwol:settings")!).plans).toEqual([OTHER, changed]);
  });

  it("go on without a place to save, and say so", async () => {
    const { update, hasPlans } = await load();
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {
        throw new Error("full");
      },
    });
    expect(update({ plans: [PLAN] })).toBe(false);
    expect(update({ years: 3 })).toBe(false);
    expect(hasPlans()).toBe(true);
  });
});

describe("settings in an address", () => {
  it("move to a browser that has none of its own", async () => {
    const from = await load({ amount: 7_000, years: 15, plans: [PLAN] });
    const text = from.settingsAsText();
    const to = await load();
    to.receive(text);
    expect(JSON.parse(to.kept.get("mwol:settings")!)).toEqual({ amount: 7_000, years: 15, plans: [PLAN] });
    expect(to.hasPlans()).toBe(true);
  });

  it("bring plans to a browser that only had something else set", async () => {
    const text = (await load({ ...DEFAULTS, plans: [PLAN] })).settingsAsText();
    const to = await load({ ...DEFAULTS, years: 12 });
    to.receive(text, true);
    expect(JSON.parse(to.kept.get("mwol:settings")!)).toEqual({ amount: 10_000, years: 12, plans: [PLAN] });
    to.update({ plans: [] });
    to.receive(text, true);
    expect(to.hasPlans()).toBe(false);
  });

  it("never replace what someone already has", async () => {
    const text = (await load({ ...DEFAULTS, plans: [PLAN] })).settingsAsText();
    const to = await load({ ...DEFAULTS, amount: 2_000 });
    to.receive(text);
    expect(to.hasPlans()).toBe(false);
    expect(JSON.parse(to.kept.get("mwol:settings")!).amount).toBe(2_000);
  });

  it("do no harm when damaged", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const to = await load();
    to.receive("%%%");
    to.receive(btoa('{"plans":[{"ticker":"<img>"}]}'));
    expect(warn).toHaveBeenCalledOnce();
    expect(to.hasPlans()).toBe(false);
  });
});
