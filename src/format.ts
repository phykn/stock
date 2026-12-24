const number = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });

/** Every digit: "15,000원". */
export const won = (value: number) => `${number.format(value)}원`;

/** Exact but short: "1만원", "15,000원". */
export const shortWon = (value: number) => (value >= 10_000 && value % 10_000 === 0 ? `${number.format(value / 10_000)}만원` : won(value));

/** Rounded the way people say it: "1억 524만원", "35만원". Below 10,000 won it keeps every digit. */
export function roundWon(value: number): string {
  const man = Math.round(Math.abs(value) / 10_000);
  if (Math.abs(value) < 9_999.5) return won(value).replace("-", "−");
  const sign = value < 0 ? "−" : "";
  const eok = Math.floor(man / 10_000);
  const rest = man % 10_000;
  if (!eok) return `${sign}${number.format(man)}만원`;
  return `${sign}${number.format(eok)}억${rest ? ` ${number.format(rest)}만` : ""}원`;
}

const MAN = 10_000;
/** Sums below this keep every won. */
const SMALL = 100_000;

/** Like `roundWon`, but a small sum keeps every won, because its owner knows it to the won. */
export const fineWon = (value: number) => (Math.abs(value) < SMALL ? won(value).replace("-", "−") : roundWon(value));

/** The parts of a gain or loss with their signs, rounded so that they still add up: "+3만원", "−16만원", "−1만원". */
export function signedParts(parts: readonly number[]): string[] {
  const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
  const largest = parts.reduce((best, part, i) => (Math.abs(part) > Math.abs(parts[best]!) ? i : best), 0);
  const unit = Math.abs(parts[largest]!) < SMALL ? 1 : MAN;
  const rounded = parts.map((part) => Math.round(part / unit));
  rounded[largest]! += Math.round(sum(parts) / unit) - sum(rounded);
  return rounded.map((count, i) => {
    const value = count ? count * unit : parts[i]!;
    return `${value > 0 ? "+" : ""}${unit === 1 ? fineWon(value) : roundWon(value)}`;
  });
}

/** Gain or loss with its sign: "+130%", "−4.8%", "0%". One decimal below 10. Only when nothing is left it is "−100%". */
export function change(multiple: number): string {
  const percent = (multiple - 1) * 100;
  const size = multiple > 0 && percent < -99.5 ? 99.9 : Math.abs(percent);
  const text = size < 9.95 || size === 99.9 ? size.toFixed(1).replace(/\.0$/, "") : number.format(size);
  if (text === "0") return "0%";
  return `${percent < 0 ? "−" : "+"}${text}%`;
}

/** Size of a loss without its sign: "46%". */
export const lossSize = (multiple: number) => change(multiple).slice(1);

export function month(date: string): string {
  return `${date.slice(0, 4)}년 ${Number(date.slice(5, 7))}월`;
}

export function day(date: string): string {
  return `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`;
}

export const fullDay = (date: string) => `${date.slice(0, 4)}년 ${day(date)}`;

/** Months as "1년 3개월". */
export function duration(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [years ? `${years}년` : "", rest ? `${rest}개월` : ""].filter(Boolean).join(" ");
}

/** Whole months between two dates as "1년 3개월"; less than a month gives the number of days. */
export function span(from: string, to: string): string {
  let months = (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7));
  if (to.slice(8, 10) < from.slice(8, 10)) months--;
  return months < 1 ? `${Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000))}일` : duration(months);
}

/** Digits whose Korean name ends in a consonant: 영 일 삼 육 칠 팔. */
const CLOSED_DIGITS = "013678";

function endsClosed(word: string): boolean {
  const last = word.at(-1)!;
  const code = last.charCodeAt(0) - 0xac00;
  return code >= 0 && code < 11_172 ? code % 28 > 0 : CLOSED_DIGITS.includes(last);
}

/** The word with the particle that fits its last sound: "금을", "반도체를", "S&P 500을". */
export const object = (word: string) => word + (endsClosed(word) ? "을" : "를");
