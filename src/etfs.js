// 비교할 ETF 목록. 여기서 한 줄을 넣거나 빼면 앱 전체에 반영돼요.
// ticker: 시세 API에 물어볼 종목 코드, name: 화면에 보여 줄 쉬운 이름.
// 달러로 거래되는 미국 상장 ETF만 넣어요(가격에 원/달러 환율을 곱해서 계산해요).
//
// 주의: 지금은 가짜 데이터로 돌아가서(settings.js의 dataSource: "fake")
// 화면에는 아래 이름 대신 "가짜 A", "가짜 B" …로 나와요. 가짜 숫자에 실제 종목
// 이름이 붙으면 진짜 성적처럼 읽히기 때문이에요. 목록의 개수만큼 가짜 ETF가 만들어지고,
// 가짜 A가 첫 줄의 종목을 흉내 낸 것은 아니에요(순서만 같을 뿐 아무 관계가 없어요).
export const ETFS = [
  { ticker: "VOO", name: "미국 S&P 500" },
  { ticker: "QQQ", name: "미국 나스닥 100" },
  { ticker: "SCHD", name: "미국 배당주" },
  { ticker: "VTI", name: "미국 주식 전체" },
  { ticker: "VT", name: "전 세계 주식" },
  { ticker: "TLT", name: "미국 장기 국채" },
  { ticker: "GLD", name: "금" },
  { ticker: "VNQ", name: "미국 부동산(리츠)" },
];
