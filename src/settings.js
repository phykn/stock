// 앱 전체 설정. 숫자를 바꾸면 계산과 화면 문구에 함께 반영돼요.
export const SETTINGS = {
  // 데이터를 어디서 가져올지: "fake"(가짜 데이터) | "api"(실제 시세, 아직 연결 전)
  dataSource: "fake",

  // 매 거래일마다 모으는 금액(원)
  dailyAmountKrw: 50_000,

  // 기록이 이보다 짧은 ETF는 순위에서 빼고 따로 알려 줘요(년)
  minHistoryYears: 3,

  // "언제 시작했어도" 비교에 쓰는 적립 기간의 최대 길이(년).
  // 겹치는 기간이 짧으면 자동으로 2년, 1년으로 줄어요.
  maxWindowYears: 3,

  // 순위 점수 비중. 합이 1이 아니어도 비율로 계산해요.
  //   profit: 같은 기간에 얼마나 불었나
  //   steady: 언제 시작했어도 손해 없이 끝났나(시작한 달을 바꿔 가며 본 비율)
  //   worst : 가장 나빴던 경우에 얼마나 잃었나
  weights: { profit: 0.5, steady: 0.25, worst: 0.25 },

  // 첫 화면 맨 위에 크게 보여 줄 개수
  topCount: 3,
};
