import type { CSSProperties } from "react";
import { signedParts } from "../format.ts";
import type { Reasons } from "../market/plan.ts";

/** What pushed the result up, to the right in red, and what pulled it down, to the left in blue. */
export function ReasonBars({ reasons: { price, fx, cost } }: { reasons: Reasons }) {
  const values = [price, fx, cost];
  const texts = signedParts(values);
  const most = Math.max(1, ...values.map(Math.abs));
  return (
    <dl className="reasons">
      {["가격", "환율", "비용"].map((name, i) => (
        <div key={name} data-lost={values[i]! < 0 || undefined} style={{ "--size": Math.abs(values[i]!) / most } as CSSProperties}>
          <dt>{name}</dt>
          <dd>{texts[i]}</dd>
        </div>
      ))}
    </dl>
  );
}
