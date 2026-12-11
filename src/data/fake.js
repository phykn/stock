// 가짜 데이터 만들기. 여기서 나오는 숫자는 전부 지어낸 값이고 실제 ETF와 아무 관계가 없어요.
// - 주가(달러): 무작위로 오르내리는 길(기하 브라운 운동). 종목마다 성격(오르는 힘, 출렁임)이 달라요.
// - 환율(원/달러): 1,300원 근처로 돌아오려는 무작위 길. 모든 종목이 같은 환율을 써요.
// - 평일만 거래일로 치고, 공휴일은 없다고 봐요.
// 씨앗(seed)이 같으면 언제 돌려도 같은 숫자가 나와요.

export const FAKE_FIRST_DAY = "2014-01-02";
export const FAKE_LAST_DAY = "2026-12-10";
const SEED = 20261211;
const DAYS_PER_YEAR = 260;

// 가짜 종목의 성격 여덟 가지. 어느 가짜 종목이 어느 성격을 받을지는 씨앗으로 섞어서 정해요.
// 목록(src/etfs.js)의 순서나 실제 종목과는 아무 관계가 없어요. 종목이 더 많으면 같은 성격을 다시 써요.
// mu: 1년에 기대하는 오름폭, sigma: 1년 출렁임, start: 상장일인 셈 치는 날, price: 첫 가격(달러)
const PRESETS = [
  { mu: 0.1, sigma: 0.18, start: "2014-01-02", price: 180 },
  { mu: 0.14, sigma: 0.25, start: "2014-01-02", price: 90 },
  { mu: 0.06, sigma: 0.1, start: "2015-06-01", price: 60 },
  { mu: 0.08, sigma: 0.14, start: "2014-01-02", price: 110 },
  { mu: 0.02, sigma: 0.35, start: "2016-03-01", price: 45 },
  { mu: -0.04, sigma: 0.22, start: "2014-01-02", price: 130 },
  { mu: 0.11, sigma: 0.2, start: "2018-09-03", price: 75 },
  { mu: 0.12, sigma: 0.22, start: "2025-02-03", price: 50 }, // 기록이 짧아 순위에서 빠지는 예
];

/** 씨앗으로 정해지는 난수(0 이상 1 미만). */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 표준정규분포 난수. */
function normal(rand) {
  const u = Math.max(rand(), 1e-12);
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** from부터 to까지의 평일 날짜 목록. */
export function weekdays(from, to) {
  const out = [];
  const [y, m, d] = from.split("-").map(Number);
  const endMs = Date.UTC(...to.split("-").map((n, i) => (i === 1 ? Number(n) - 1 : Number(n))));
  for (let t = Date.UTC(y, m - 1, d); t <= endMs; t += 86_400_000) {
    const day = new Date(t).getUTCDay();
    if (day !== 0 && day !== 6) out.push(new Date(t).toISOString().slice(0, 10));
  }
  return out;
}

/** 0 → "A", 1 → "B", … 25 → "Z", 26 → "A2" */
export function fakeLetter(i) {
  const letter = String.fromCharCode(65 + (i % 26));
  return i < 26 ? letter : `${letter}${Math.floor(i / 26) + 1}`;
}

/**
 * 목록의 종목 수만큼 가짜 시세를 만들어요. 실제 종목 코드와 이름은 결과에 넣지 않아요.
 * @param {{ticker: string, name: string}[]} etfs
 */
export function makeFakeMarket(etfs) {
  const dates = weekdays(FAKE_FIRST_DAY, FAKE_LAST_DAY);
  const dt = 1 / DAYS_PER_YEAR;

  // 환율: 로그 값이 평균(1,300원)으로 서서히 돌아오는 길
  const fxRand = mulberry32(SEED);
  const fxMean = Math.log(1300);
  const kappa = Math.log(2) / 2; // 평균과의 차이가 절반이 되는 데 2년
  const fxSigma = 0.08;
  const fxValues = [];
  let lx = Math.log(1150);
  for (let i = 0; i < dates.length; i++) {
    if (i > 0) lx += kappa * (fxMean - lx) * dt + fxSigma * Math.sqrt(dt) * normal(fxRand);
    fxValues.push(round(Math.exp(lx), 2));
  }

  // 성격을 나눠 줄 순서를 섞어요(씨앗이 같으면 늘 같은 순서).
  const order = PRESETS.map((_, i) => i);
  const mix = mulberry32(SEED + 7);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(mix() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }

  const series = etfs.map((_, i) => {
    const p = PRESETS[order[i % PRESETS.length]];
    const rand = mulberry32(SEED + 1000 * (i + 1));
    const startAt = dates.findIndex((d) => d >= p.start);
    const sDates = dates.slice(startAt);
    const closes = [];
    let logPrice = Math.log(p.price);
    for (let k = 0; k < sDates.length; k++) {
      if (k > 0) logPrice += (p.mu - 0.5 * p.sigma ** 2) * dt + p.sigma * Math.sqrt(dt) * normal(rand);
      closes.push(round(Math.exp(logPrice), 4));
    }
    const letter = fakeLetter(i);
    return {
      id: `fake-${letter.toLowerCase()}`,
      title: `가짜 ${letter}`,
      subtitle: "",
      dates: sDates,
      closes,
    };
  });

  return {
    source: { id: "fake", isFake: true },
    fx: { dates, values: fxValues },
    series,
  };
}

function round(x, digits) {
  const f = 10 ** digits;
  return Math.round(x * f) / f;
}
