import { useCallback, useEffect, useRef, useState } from "react";
import type { Market } from "../market/market.ts";
import { loadMarket } from "./load.ts";

export interface MarketState {
  market: Market | null;
  failed: boolean;
  retry: () => void;
}

const STALE_AFTER_MS = 60 * 60 * 1000;

/** The market, refreshed when the app comes back to the front after an hour or more, or gets a connection at last. */
export function useMarket(): MarketState {
  const [market, setMarket] = useState<Market | null>(null);
  const [failed, setFailed] = useState(false);

  const freshAt = useRef(0);
  const loading = useRef(false);

  const load = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    setFailed(false);
    try {
      if (await loadMarket(setMarket)) freshAt.current = Date.now();
    } catch {
      setFailed(true);
    }
    loading.current = false;
  }, []);

  useEffect(() => {
    void load();
    const onReturn = () => {
      if (document.visibilityState === "visible" && Date.now() - freshAt.current >= STALE_AFTER_MS) void load();
    };
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("online", onReturn);
    return () => {
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("online", onReturn);
    };
  }, [load]);

  return { market, failed, retry: () => void load() };
}
