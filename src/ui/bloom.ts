const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
/** Share of the disc the dots cover. The rest is air between them. */
const FILL = 0.62;

export interface Seed {
  x: number;
  y: number;
  r: number;
}

/**
 * Lays circles out like the seeds of a sunflower, the first in the middle. A circle's area is its size, and the whole
 * flower's area is the sum of all sizes. Each circle keeps its direction, so it only slides in or out as sizes change.
 */
export function bloom(sizes: readonly number[]): Seed[] {
  let area = 0;
  return sizes.map((size, i) => {
    const middle = area + size / 2;
    area += size;
    const distance = Math.sqrt(middle);
    const angle = i * GOLDEN_ANGLE;
    return { x: distance * Math.cos(angle), y: distance * Math.sin(angle), r: Math.sqrt(size * FILL) };
  });
}

/** Radius of a flower whose sizes add up to `total`. */
export const bloomRadius = (total: number) => Math.sqrt(total);

/** Radius that holds every circle of the flower whole. */
export const bloomReach = (sizes: readonly number[]) => Math.max(0, ...bloom(sizes).map(({ x, y, r }) => Math.hypot(x, y) + r));
