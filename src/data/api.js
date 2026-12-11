// 실제 시세 API 자리. 아직 연결하지 않았어요.
//
// 연결할 때 할 일:
// 1) ETFS의 ticker마다 일별 (수정) 종가를, 그리고 원/달러 일별 환율을 API로 받아요.
// 2) src/data/index.js 맨 위에 적힌 "시세 묶음" 모양으로 돌려줘요.
//    id는 ticker를 소문자로(영문 소문자·숫자·하이픈만), title은 ticker, subtitle은 name을 쓰고,
//    source는 { id: "api", isFake: false }로 돌려주면 돼요.
// 3) settings.js의 dataSource를 "api"로 바꿔요.
//
// 참고: claude.ai에 올린 앱 페이지는 다른 사이트로 요청을 보낼 수 없어요.
// 실제 시세를 쓰려면 이 코드를 내 컴퓨터에서 띄우거나, 시세를 미리 파일로 받아 두는
// 스크립트를 두고 그 파일을 읽는 방식이 필요해요.

// eslint-disable-next-line no-unused-vars
export async function loadApiMarket(etfs) {
  throw new Error("실제 시세 연결은 아직 만들지 않았어요. settings.js의 dataSource를 \"fake\"로 두세요.");
}
