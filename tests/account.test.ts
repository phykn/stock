import { describe, expect, it } from "vitest";
import { accountCurve } from "../src/market/account.ts";
import { multiple } from "../src/market/dca.ts";
import { seriesOf } from "./series.ts";

describe("accountCurve", () => {
  it("starts and ends with the account and keeps the days asked for", () => {
    const series = seriesOf(Array.from({ length: 1000 }, (_, i) => 10 + (i % 13)));
    const curve = accountCurve(series, 20, 980, 100, [333]);
    expect(curve.length).toBeLessThanOrEqual(102);
    expect([curve[0]!.at, curve.at(-1)!.at]).toEqual([20, 980]);
    expect(curve.map(({ at }) => at)).toEqual([...new Set(curve.map(({ at }) => at))].sort((a, b) => a - b));
    expect(curve.find(({ at }) => at === 333)).toEqual({ at: 333, putIn: 314, value: 314 * multiple(series, 20, 333) });
  });
});
