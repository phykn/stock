// 숫자와 날짜를 화면에 쓰는 말로 바꿔요.

function comma(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** 큰 금액: 1만원 미만은 원 단위, 그 위는 만원 단위로 반올림. 예) 1억 2,345만원 */
export function formatKrw(amount) {
  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(amount);
  if (abs < 10_000) return `${sign}${comma(Math.round(abs))}원`;
  const man = Math.round(abs / 10_000);
  const eok = Math.floor(man / 10_000);
  const rest = man % 10_000;
  if (!eok) return `${sign}${comma(rest)}만원`;
  if (!rest) return `${sign}${comma(eok)}억원`;
  return `${sign}${comma(eok)}억 ${comma(rest)}만원`;
}

/** 그래프 눈금용 짧은 금액. 예) 5,000만, 1.5억 */
export function formatKrwShort(amount) {
  if (amount === 0) return "0";
  const man = amount / 10_000;
  if (man >= 10_000) return `${trimZero((man / 10_000).toFixed(1))}억`;
  if (man >= 1) return `${comma(Math.round(man))}만`;
  return comma(Math.round(amount));
}

function trimZero(s) {
  return s.replace(/\.0$/, "");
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
