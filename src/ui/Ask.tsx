import { useState } from "react";
import type { ReactNode } from "react";

/** A question that works out its answer only when opened. */
export function Ask({ question, children }: { question: string; children: () => ReactNode }) {
  const [opened, setOpened] = useState(false);
  return (
    <details onToggle={(event) => setOpened(event.currentTarget.open)}>
      <summary>{question}</summary>
      {opened && <div>{children()}</div>}
    </details>
  );
}
