// 숫자와 날짜를 화면에 쓰는 말로 바꿔요.

function comma(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

const NBSP = "\u00a0"; // 금액 중간에서 줄이 바뀌지 않게 하는 빈칸

/**
 * 금액. 100만원 미만은 원 단위까지(만원으로 딱 떨어지면 "5만원"), 그 위는 만원 단위로 반올림.
 * 예) 15,000원 / 5만원 / 1억 2,345만원
 */
export function formatKrw(amount) {
  const sign = amount < 0 ? "-" : "";
  const abs = Math.round(Math.abs(amount));
  if (abs === 0) return "0원";
  if (abs < 1_000_000 && abs % 10_000 !== 0) return `${sign}${comma(abs)}원`;
  const man = Math.round(abs / 10_000);
  const eok = Math.floor(man / 10_000);
  const rest = man % 10_000;
  if (!eok) return `${sign}${comma(rest)}만원`;
  if (!rest) return `${sign}${comma(eok)}억원`;
  return `${sign}${comma(eok)}억${NBSP}${comma(rest)}만원`;
}

/** 반올림하지 않는 금액(매일 모으는 금액처럼 정확히 보여야 하는 값). 예) 5만원 / 1,234,000원 */
export function formatKrwExact(amount) {
  return Math.round(amount) % 10_000 === 0 ? formatKrw(amount) : formatWon(amount);
}

const ORDINALS = ["첫", "두", "세", "네", "다섯", "여섯", "일곱", "여덟", "아홉", "열"];

/** 1 → "첫 번째", 2 → "두 번째", … 11 → "11번째" */
export function ordinal(n) {
  return n >= 1 && n <= 10 ? `${ORDINALS[n - 1]} 번째` : `${n}번째`;
}

/** 그래프 눈금용 짧은 금액. 예) 5,000만, 1.25억 */
export function formatKrwShort(amount) {
  if (amount === 0) return "0";
  const man = amount / 10_000;
  if (man >= 10_000) return `${trimZero((man / 10_000).toFixed(2))}억`;
  if (man >= 1) return `${comma(trimZero(man.toFixed(1)))}만`;
  return comma(Math.round(amount));
}

/** "1.50" → "1.5", "2.00" → "2" */
function trimZero(s) {
  return s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s;
}

/** 1주 가격처럼 원 단위까지 보여 줄 금액. 예) 412,300원 */
export function formatWon(amount) {
  return `${amount < 0 ? "-" : ""}${comma(Math.round(Math.abs(amount)))}원`;
}

/** 수익률(0.613 → "+61%"). 10% 미만은 소수 한 자리. */
export function formatPct(ratio) {
  const pct = ratio * 100;
  const digits = Math.abs(pct) < 9.95 ? 1 : 0;
  const text = trimZero(Math.abs(pct).toFixed(digits));
  if (Number(text) === 0) return "0%";
  return `${pct > 0 ? "+" : "-"}${text}%`;
}

/** "2018-09-03" → "2018년 9월 3일" */
export function formatDate(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return `${y}년 ${m}월 ${d}일`;
}

/** "2018-09-03" → "2018년 9월" */
export function formatMonth(dateStr) {
  const [y, m] = dateStr.split("-").map(Number);
  return `${y}년 ${m}월`;
}

/** 8.27 → "8년 3개월" */
export function formatSpan(years) {
  const months = Math.round(years * 12);
  const y = Math.floor(months / 12);
  const m = months % 12;
  if (!y) return `${m}개월`;
  if (!m) return `${y}년`;
  return `${y}년 ${m}개월`;
}

/** 수익이면 "up", 손해면 "down", 0이면 "flat". 색을 고르는 데 써요. */
export function direction(ratio) {
  if (formatPct(ratio) === "0%") return "flat";
  return ratio > 0 ? "up" : "down";
}
