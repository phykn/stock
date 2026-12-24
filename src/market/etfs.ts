import type { Market } from "./market.ts";
import { SAVINGS } from "./market.ts";

export interface Etf {
  ticker: string;
  name: string;
  about: string;
  /** Funds that hold the same and what each costs a year, in percent (December 2026, after waivers). Cheapest first. */
  funds: Record<string, number>;
  /** Its hardest time was the fall of technology shares from 2000 on, not the financial crisis. */
  tech?: true;
  /** Makes the daily move of another ETF here this many times over. */
  lever?: { times: number; ticker: string };
}

export const ETFS: Etf[] = [
  { ticker: "SPY", name: "S&P 500", about: "미국 대표 기업 500곳", funds: { SPYM: 0.02, VOO: 0.03, IVV: 0.03, SPY: 0.0945 } },
  { ticker: "QQQ", name: "나스닥 100", about: "나스닥의 큰 기업 100곳", funds: { QNDX: 0.1, IQQ: 0.1, QQQM: 0.15, QQQ: 0.18 }, tech: true },
  { ticker: "VT", name: "전 세계", about: "전 세계 기업 1만 곳", funds: { VT: 0.06 } },
  { ticker: "SCHD", name: "미국 배당주", about: "배당을 꾸준히 준 기업 100곳", funds: { SCHD: 0.06 } },
  { ticker: "SOXX", name: "반도체", about: "반도체 기업 30곳", funds: { SOXX: 0.33 }, tech: true },
  { ticker: "VNQ", name: "미국 부동산", about: "건물을 빌려주는 회사들", funds: { VNQ: 0.13 } },
  { ticker: "GLD", name: "금", about: "금값을 따라가요", funds: { GLDM: 0.1, IAU: 0.25, GLD: 0.4 } },
  { ticker: "TLT", name: "미국 장기 국채", about: "미국 정부에 오래 빌려주는 돈", funds: { TLT: 0.15 } },
  { ticker: SAVINGS, name: "은행 적금", about: "은행 이자에서 세금을 뺐어요", funds: {} },
];

/** Only for tracking one's own savings. Too short a history, too wild or too much like another to be shown among the others. */
export const OTHERS: Etf[] = [
  { ticker: "SMH", name: "반도체 25", about: "큰 반도체 기업 25곳", funds: { SMH: 0.35 }, tech: true },
  { ticker: "JEPI", name: "미국 월배당", about: "매달 배당을 줘요", funds: { JEPI: 0.35 } },
  { ticker: "JEPQ", name: "나스닥 월배당", about: "매달 배당을 줘요", funds: { JEPQ: 0.35 }, tech: true },
  { ticker: "QLD", name: "나스닥 2배", about: "하루에 나스닥의 2배", funds: { QLD: 0.89 }, tech: true, lever: { times: 2, ticker: "QQQ" } },
  { ticker: "TQQQ", name: "나스닥 3배", about: "하루에 나스닥의 3배", funds: { TQQQ: 0.78 }, tech: true, lever: { times: 3, ticker: "QQQ" } },
  { ticker: "SOXL", name: "반도체 3배", about: "하루에 반도체의 3배", funds: { SOXL: 0.75 }, tech: true, lever: { times: 3, ticker: "SOXX" } },
];

/** The last high before each kind of fall. An ETF that began later never fell from it. */
const DOTCOM = { high: "2000-03-27", name: "2000년 닷컴 붕괴" };
const CRISIS = { high: "2007-10-09", name: "2008년 금융위기" };

/** The worst fall for its kind of ETF, when its own record began too late to show all of it. */
export function missedFall(market: Market, { ticker, tech }: Etf): string | null {
  const worst = tech ? DOTCOM : CRISIS;
  return ticker !== SAVINGS && market.dates[market.series.get(ticker)!.start]! > worst.high ? worst.name : null;
}

export const etfOf = (ticker: string) => [...ETFS, ...OTHERS].find((etf) => etf.ticker === ticker);
