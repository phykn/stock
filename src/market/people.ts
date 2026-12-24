import type { Run } from "./dca.ts";

export const CROWD = 100;
/** Place of the usual person in the line. */
export const TYPICAL = CROWD / 2;

export interface Crowd {
  /** One hundred real runs lined up from the worst result to the best. */
  people: Run[];
  /** The result each was lined up by: what the money had become ÷ money put in. */
  sizes: number[];
  /** How many of them had at least what they put in. */
  winners: number;
}

/**
 * Of the runs around the middle, the one whose way there was as hard as is usual for them. Two people with the same
 * result can have had very different years, and which of them stands exactly in the middle changes from day to day.
 */
function usual(ranked: readonly { run: Run; size: number }[], hardshipOf: (run: Run) => number): { run: Run; size: number } {
  const place = (percent: number) => Math.floor((percent * ranked.length) / CROWD);
  const near = ranked.slice(place(TYPICAL - 5), place(TYPICAL + 5));
  const step = Math.max(1, Math.floor(near.length / 60));
  const hardships = near.filter((_, i) => i % step === 0).map(({ run }) => hardshipOf(run)).sort((a, b) => a - b);
  const middle = hardships[Math.floor(hardships.length / 2)]!;
  const distance = ({ run }: { run: Run }) => Math.abs(hardshipOf(run) - middle);
  return ranked.slice(place(TYPICAL), place(TYPICAL + 1)).map((one) => ({ one, far: distance(one) })).reduce((best, next) => (next.far < best.far ? next : best)).one;
}

/**
 * Turns thousands of overlapping runs into one hundred people a reader can count: person n stands for the n-th percent
 * of all runs. The first and last are the very worst and best first days in history, so a loss that really happened
 * always shows. With `hardshipOf`, the usual person is one whose way was usual too.
 */
export function crowd(runs: readonly Run[], resultOf: (run: Run) => number = (run) => run.multiple, hardshipOf?: (run: Run) => number): Crowd | null {
  if (runs.length < CROWD) return null;
  const ranked = runs.map((run) => ({ run, size: resultOf(run) })).sort((a, b) => a.size - b.size);
  const line = Array.from({ length: CROWD }, (_, i) => {
    if (i === 0) return ranked[0]!;
    if (i === CROWD - 1) return ranked.at(-1)!;
    if (i === TYPICAL && hardshipOf) return usual(ranked, hardshipOf);
    return ranked[Math.floor(((i + 0.5) * ranked.length) / CROWD)]!;
  });
  return { people: line.map(({ run }) => run), sizes: line.map(({ size }) => size), winners: line.filter(({ size }) => size >= 1).length };
}
