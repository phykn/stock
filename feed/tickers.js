/** Every ticker the app knows. src/market/etfs.ts holds their names and descriptions. */
export const TICKERS = ["SPY", "QQQ", "VT", "SCHD", "SMH", "SOXX", "GLD", "TLT", "VNQ", "JEPI", "JEPQ", "QLD", "TQQQ", "SOXL"];

/** Where today's fund began. Older prices under its ticker belong to another product. */
export const BORN = /** @type {Partial<Record<string, string>>} */ ({ SMH: "2011-12-20" });

/** The one whose trading days all others are laid on. It has the longest history. */
export const CALENDAR = "SPY";
