import type { MarketFile } from "../../feed/pack.js";
import { decodeDates } from "../../feed/pack.js";
import type { Market } from "../market/market.ts";
import { openMarket } from "../market/market.ts";
import { readSaved, save } from "./storage.ts";

const TAIL_KEY = "market-tail";
const LIVE_TIMEOUT_MS = 20_000;
const HISTORY_TIMEOUT_MS = 40_000;

const isMarketFile = (value: unknown): value is MarketFile => {
  const file = value as Partial<MarketFile> | null;
  return typeof file?.first === "string" && typeof file.gaps === "string" && Array.isArray(file.fxSteps) && typeof file.series === "object" && Number(file.krwPerUsd) > 0;
};

async function getFile(url: string, timeout: number): Promise<MarketFile> {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeout) });
  if (!response.ok) throw new Error(`${response.status} from ${url}`);
  const body: unknown = await response.json();
  if (!isMarketFile(body)) throw new Error(`unexpected answer from ${url}`);
  return body;
}

/**
 * Shows what the phone already has right away, then the newest prices when they arrive. True when they did.
 * Rejects only when there is no history at all; without a connection it stays on the saved days.
 */
export async function loadMarket(show: (market: Market) => void): Promise<boolean> {
  const base = await getFile(`${import.meta.env.BASE_URL}data/market.json`, HISTORY_TIMEOUT_MS);
  let saved = readSaved(TAIL_KEY, isMarketFile);
  let first: Market;
  try {
    first = openMarket(base, saved);
  } catch (error) {
    console.warn("the saved prices are damaged", error);
    saved = null;
    first = openMarket(base);
  }
  show(first);
  const end = decodeDates(base).at(-1)!;
  try {
    const tail = await getFile(`/api/latest?from=${end}`, LIVE_TIMEOUT_MS);
    if (tail.first !== end || (saved?.first === end && saved.gaps.length > tail.gaps.length)) return true;
    // The same days can come back corrected: soon after the bell the day's exchange rate may still be missing.
    if (JSON.stringify(tail) === JSON.stringify(saved)) return true;
    // Opened before it is saved, so an answer that cannot be read is never kept.
    const market = openMarket(base, tail);
    save(TAIL_KEY, tail);
    show(market);
    return true;
  } catch (error) {
    console.warn("newest prices are not available", error);
    return false;
  }
}
