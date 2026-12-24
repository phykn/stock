const DAY_MS = 86_400_000;

/**
 * Days since 1970-01-01 for a "YYYY-MM-DD" date.
 * @param {string} date
 */
export function toDay(date) {
  return Date.parse(`${date}T00:00:00Z`) / DAY_MS;
}

/** @param {number} day */
export function fromDay(day) {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

/**
 * Moves a date by whole months. A day the target month lacks becomes its last day (Jan 31 + 1 month = Feb 28).
 * @param {string} date
 * @param {number} months
 */
export function addMonths(date, months) {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  const total = year * 12 + (month - 1) + months;
  const y = Math.floor(total / 12);
  const m = total - y * 12;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(Math.min(day, lastDay)).padStart(2, "0")}`;
}

/**
 * Index of the first date on or after `date`; `dates.length` when there is none.
 * @param {readonly string[]} dates
 * @param {string} date
 */
export function lowerBound(dates, date) {
  let lo = 0;
  let hi = dates.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (/** @type {string} */ (dates[mid]) < date) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
