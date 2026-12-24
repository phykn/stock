import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import type { Crowd } from "../market/people.ts";
import type { Seed } from "./bloom.ts";
import { bloom } from "./bloom.ts";

const TWEEN_MS = 420;
/** Size of the hole in a loser's dot. */
const HOLE = 0.42;

interface Drawn extends Seed {
  /** 0 is a loss, 1 a gain, in between while it turns. */
  won: number;
}

type Picture = Drawn[];

interface Props {
  crowd: Crowd;
  /** Radius in the units of `bloom` that touches the edge of the box. */
  room: number;
  picked?: number | null;
}

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

/** `share` of `a` and the rest of `b`, both "#rrggbb". */
function mixed(a: string, b: string, share: number): string {
  const [from, to] = [channels(b), channels(a)];
  return `rgb(${from.map((value, i) => Math.round(value + (to[i]! - value) * share)).join(" ")})`;
}

/** Everyone still in the middle, from where the flower opens. */
const bud = (seeds: Picture): Picture => seeds.map((seed) => ({ ...seed, x: 0, y: 0, r: 0 }));

const calm = matchMedia("(prefers-reduced-motion: reduce)");

/**
 * One hundred people as the seeds of a sunflower: the unluckiest in the middle, the luckiest at the edge. Losers are
 * rings, so they can be told apart without seeing the colour.
 */
export function Bloom({ crowd, room, picked = null }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shown = useRef<Picture | null>(null);
  const target = useMemo(
    (): Picture => bloom(crowd.sizes).map((seed, i) => ({ x: seed.x / room, y: seed.y / room, r: seed.r / room, won: crowd.sizes[i]! >= 1 ? 1 : 0 })),
    [crowd, room],
  );
  const latest = useRef({ target, picked });
  latest.current = { target, picked };

  const paint = useRef((seeds: Picture) => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    const style = getComputedStyle(element);
    const color = (name: string) => style.getPropertyValue(name).trim();
    const [gain, loss, ink, paper] = [color("--gain"), color("--loss"), color("--ink"), color("--paper")];
    const half = element.width / 2;
    const chosen = latest.current.picked;
    const disc = ({ x, y }: Pick<Seed, "x" | "y">, radius: number, color: string) => {
      context.beginPath();
      context.arc(half + x * half, half + y * half, radius, 0, 7);
      context.fillStyle = color;
      context.fill();
    };
    const person = (seed: Drawn) => {
      disc(seed, seed.r * half, seed.won === 1 ? gain : seed.won === 0 ? loss : mixed(gain, loss, seed.won));
      if (seed.won < 1) disc(seed, seed.r * half * HOLE * (1 - seed.won), paper);
    };
    context.clearRect(0, 0, element.width, element.height);
    seeds.forEach(person);
    const one = chosen === null ? undefined : seeds[chosen];
    if (!one) return;
    disc(one, one.r * half + 6 * devicePixelRatio, ink);
    disc(one, one.r * half + 2.5 * devicePixelRatio, paper);
    person(one);
  }).current;

  useLayoutEffect(() => {
    const element = canvas.current!;
    const picture = (shown.current ??= calm.matches ? latest.current.target : bud(latest.current.target));
    const fit = () => {
      const size = Math.round(element.clientWidth * devicePixelRatio);
      if (element.width !== size) element.width = element.height = size;
      paint(shown.current ?? picture);
    };
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", fit);
    return () => {
      observer.disconnect();
      scheme.removeEventListener("change", fit);
    };
  }, [paint]);

  useEffect(() => {
    const from = shown.current!;
    if (calm.matches) {
      shown.current = target;
      paint(target);
      return;
    }
    let frame = 0;
    const began = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - began) / TWEEN_MS));
      const eased = 1 - (1 - t) ** 3;
      const mix = (a: number, b: number) => a + (b - a) * eased;
      shown.current = target.map((to, i) => {
        const was = from[i]!;
        return { x: mix(was.x, to.x), y: mix(was.y, to.y), r: mix(was.r, to.r), won: mix(was.won, to.won) };
      });
      paint(shown.current);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, paint]);

  useEffect(() => paint(shown.current!), [picked, paint]);

  return <canvas ref={canvas} className="bloom" aria-hidden="true" />;
}
