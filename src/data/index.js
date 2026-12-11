// 데이터 가져오는 곳. 앱의 나머지는 여기서 돌려주는 "시세 묶음"만 알면 돼요.
// 가짜 데이터든 실제 API든 아래 모양으로 돌려주면 계산과 화면은 그대로 쓸 수 있어요.
//
// 시세 묶음(market):
// {
//   source: { id: "fake" | "api", isFake: boolean },   // 실제 시세면 isFake: false
//   fx:     { dates: ["YYYY-MM-DD", ...], values: [원/달러 환율, ...] },
//   series: [
//     { id, title, subtitle, dates: ["YYYY-MM-DD", ...], closes: [달러 종가, ...] },
//   ],
// }
// - 날짜는 오름차순, 값은 0보다 큰 숫자.
// - id는 영문 소문자·숫자·하이픈만(주소 뒤 #에 쓰여요). title은 화면에 보이는 이름.
// - 종가는 배당을 반영한 수정 종가를 권해요(배당을 따로 계산하지 않아요).
// - 종가는 모두 달러라고 보고 환율을 곱해요. 원화로 거래되는 ETF는 아직 다루지 않아요.
// - 환율은 가격 기록의 마지막 날까지 있어야 해요(없는 날은 7일 전까지만 앞의 값으로 채워요).

import { makeFakeMarket } from "./fake.js";
import { loadApiMarket } from "./api.js";

export async function loadMarket(etfs, settings) {
  if (settings.dataSource === "fake") return makeFakeMarket(etfs);
  if (settings.dataSource === "api") return loadApiMarket(etfs);
  throw new Error(`settings.dataSource 값을 알 수 없어요: ${settings.dataSource}`);
}
