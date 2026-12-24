import type { ReactNode } from "react";

const icon = (children: ReactNode) => () => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="currentColor">
    {children}
  </svg>
);

const ring = Array.from({ length: 6 }, (_, i) => ({ x: 12 + 7.4 * Math.cos((i * Math.PI) / 3), y: 12 + 7.4 * Math.sin((i * Math.PI) / 3) }));

export const FlowerIcon = icon(
  <>
    <circle cx="12" cy="12" r="2.6" />
    {ring.map(({ x, y }) => (
      <circle key={x + y} cx={x} cy={y} r="3" />
    ))}
  </>,
);

export const MineIcon = icon(
  <>
    <circle cx="12" cy="12" r="4.2" />
    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.4" />
  </>,
);

const line = { fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const HelpIcon = icon(
  <g {...line}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.7.3-1 .8-1 1.5v.3" />
    <path d="M12 16.8v.01" />
  </g>,
);

export const BackIcon = icon(<path {...line} d="M14.5 5.5 8 12l6.5 6.5" />);
export const NextIcon = icon(<path {...line} d="M9.5 5.5 16 12l-6.5 6.5" />);
export const ShareIcon = icon(<path {...line} d="M12 14.5V3.5m-4 3.7 4-3.7 4 3.7M6.5 11H5v9.5h14V11h-1.5" />);
export const AddToHomeIcon = icon(
  <g {...line}>
    <rect x="4" y="4" width="16" height="16" rx="4.5" />
    <path d="M12 8.5v7M8.5 12h7" />
  </g>,
);
export const PlusIcon = icon(<path {...line} d="M12 5v14M5 12h14" />);
