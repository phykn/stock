<div align="center">

<img src="public/icon.svg" width="88" alt="">

# 뭘 모을까?

**매일 1만원씩 미국 ETF를 모은 100명, 몇 명이 벌고 몇 명이 잃었을까요?**

1999년부터의 실제 가격과 환율로 보여 주는 휴대폰 앱이에요.

### [👉 바로 써 보기](https://moeulkka.vercel.app)

설치도 가입도 필요 없어요

<img src=".github/demo.gif" width="300" alt="기간을 1년에서 20년까지 바꾸고, S&P 500을 눌러 100명의 결과를 보는 모습">

</div>

## 이런 게 달라요

- 🎯 **평균 대신 100명**: "연 10%"가 아니라 "97명 벌고 3명 잃었어요"라고 말해요.
- 😰 **힘들었던 때도 같이**: 끝에 얼마가 됐는지와 함께, 도중에 얼마나 줄었는지 보여 줘요.
- 💸 **내 통장 기준**: 환율, 환전 비용, 배당 세금까지 넣어 원화로 계산해요.
- 🔍 **왜 그런지**: 내가 모으는 것을 적으면 가격, 환율, 비용 가운데 무엇 때문인지 나눠 줘요.
- 🔒 **내 기록은 내 휴대폰에만**: 가입도 광고도 없고, 인터넷이 끊겨도 열려요.

![고르기, ETF 하나, 내 모으기 화면](.github/screens.png)

사고파는 기능은 없고, 무엇을 사라고 권하지도 않아요. 지난 기록이라 앞으로는 다를 수 있어요.

> **In English**: What happened to 100 people who bought the same US ETF with the same amount of Korean won every day?
> A tiny installable web app (React, TypeScript, no server storage, works offline) that shows how many gained, how many
> lost and how bad it got on the way, using real prices and exchange rates since 1999. The app is in Korean.

## 화면

- **고르기**: ETF 여덟 가지와 은행 적금을 같은 조건으로 비교해요. 가운데 선이 넣은 돈이고, 파란 막대는 가장 운 나빴던 사람이 가장 힘들 때
  얼마나 줄었는지, 빨간 막대는 보통 사람이 마지막에 얼마를 가졌는지 보여 줘요. 큰 위기 뒤에 나온 ETF에는 같은 때 S&P 500의 결과를 검은
  금으로 그어요. 그러지 않으면 기록이 짧은 쪽이 더 좋아 보여요. 아래에서 기간을, 제목에서 금액을 바꿔요.
- **ETF 하나**: 꽃 하나가 저마다 다른 날에 시작한 100명이에요. 빨간 점은 번 사람, 파란 고리는 잃은 사람이고, 클수록 큰돈이에요.
  마지막 날과 가장 힘들었던 날을 바꿔 보고, 한 명씩 이야기를 볼 수 있어요.
- **내 모으기**: 언제부터 얼마씩 모았는지 적으면 지금 얼마인지, 가격과 환율과 비용 가운데 무엇 때문인지 보여 줘요.
  이만큼 떨어진 적이 또 있었는지, 옛날 사람들과 견주면 어디쯤인지는 작은 그림으로 두고, 누르면 말로 풀어요. 적은 내용은 휴대폰에만 남아요.

## 실행

Node.js 24가 필요해요.

```bash
npm install
npm run dev
```

휴대폰으로 보려면 같은 와이파이에서 아래 명령을 실행하고, `Network` 옆에 나오는 주소를 열어요.
이 주소로는 홈 화면 설치와 오프라인이 안 되고, 배포한 주소(https)에서만 돼요.

```bash
npm run build
npm run preview -- --host
```

## 확인

```bash
npm run lint
npm test
npm run build
npm run e2e
```

`npm run e2e`는 `e2e/market.json`에 따로 둔 시세로, 만들어진 앱을 안드로이드와 아이폰 크기의 브라우저로 직접 눌러 봐요. 처음 한 번은 `npx playwright install chromium webkit`이 필요해요.

## 배포

`main`에 올리면 Vercel이 `vercel.json`대로 https://moeulkka.vercel.app 에 배포해요. 따로 넣을 값이나 비밀 키는 없어요.

## 시세

- 가격과 배당은 Yahoo Finance, 환율은 유럽중앙은행(frankfurter.dev), 적금 금리는 OECD(FRED)의 자료예요.
- `public/data/market.json`에 1999년부터의 기록이 들어 있고, 그 뒤의 날짜는 앱을 열 때 `/api/latest`가 받아 와요.
- `npm run data`로 기록을 새로 받아요. 새 기록이 더 짧으면 저장하지 않고 멈춰요. 한 해에 한두 번이면 충분해요.
- Yahoo Finance는 공식으로 열어 둔 서비스가 아니라서 언제든 막힐 수 있어요. 막혀도 앱은 저장된 기록으로 열려요.
  혼자 쓰는 데는 괜찮지만, 여러 사람에게 서비스하려면 정식 시세가 필요해요.

## 계산 방법

- 미국 장이 열린 날마다 그날의 종가와 환율로 같은 원화 금액을 샀다고 봐요. 1주가 안 되는 만큼도 사요.
- 살 때마다 환전 비용 0.5%를, 배당에서는 미국 세금 15%를 빼고, 남은 배당은 다시 사요. 팔 때의 세금은 빼지 않아요.
- 시작할 수 있었던 모든 날을 하나씩 계산한 다음, 결과 순서로 줄을 세워 100명으로 줄여요.
  가장 나쁜 결과와 가장 좋은 결과는 언제나 남겨요. 시작한 날이 하루씩만 달라서, 100명의 기간은 서로 많이 겹쳐요.
- 막대는 돈이 두 배가 될 때마다, 반으로 줄 때마다 같은 길이만큼 길어져요. 그래서 반 토막을 되찾으려면 두 배가 돼야 한다는 게 보여요.
- "보통"은 결과가 한가운데인 사람 가운데, 가는 길의 힘든 정도도 한가운데인 사람이에요.
- "가장 힘들 때"는 가진 돈이 넣은 돈보다 가장 적었던 날이에요. 기간을 다 채운 사람들을 줄 세우되, 최악은 아직 다 채우지 못한
  사람까지 모두 가운데서 골라요. 돈이 적어 크게 흔들리는 처음 60거래일은 빼요.
- "같은 때 S&P 500"은 그 ETF의 기록이 시작된 뒤에 S&P 500을 모으기 시작한 사람들의 보통 결과예요.
- "100명 중 몇 등"은 나와 같은 날수만큼 모은 옛날 사람들과 견준 거예요. 그들이 3년, 5년 더 모은 결과는
  1년 넘게 떨어진 세 번 이상의 시기에 걸쳐 있을 때만 보여 줘요.
- 환율 몫은 넣은 돈이 환율만으로 얼마나 달라졌는지예요. 나머지가 가격 몫이고, 배당도 여기에 들어가요.
- 은행 적금은 그때그때의 3개월 CD 금리에서 이자 세금 15.4%를 뺀 값이에요.
- 안에 든 것이 같은 ETF가 여럿이면 가장 오래된 ETF의 기록을 써요. SMH는 2011년 12월 20일에 다른 상품이 바뀐 것이라 그날부터만 받아요.
- 2배, 3배 ETF는 큰 위기 뒤에 나왔어요. 그래서 따라가는 ETF의 하루 움직임을 달러로 곱해, 그때 있었다면 얼마나 떨어졌을지도 보여 줘요.

## 폴더

| 폴더 | 하는 일 |
|---|---|
| `src/market/` | 계산. 화면을 몰라요 |
| `src/screens/`, `src/ui/` | 화면과 그 부품 |
| `src/app/` | 주소, 설정, 설치, 오프라인 |
| `src/data/` | 시세 불러오기 |
| `feed/`, `api/`, `scripts/` | 시세 받기 |
| `pwa/` | 앱을 휴대폰에 저장하는 서비스 워커 |

ETF를 더하거나 빼려면 `feed/tickers.js`와 `src/market/etfs.ts`를 고치고 `npm run data`를 실행해요.
이름이 같은 옛 상품의 가격이 섞여 있으면 `feed/tickers.js`의 `BORN`에 새로 시작한 날을 적어요.

위의 사진과 링크 미리보기 그림은 아래 명령으로 다시 만들어요. [ffmpeg](https://ffmpeg.org)가 필요해요.

```bash
npm run build
node scripts/make-pictures.mjs
```

글꼴은 [Wanted Sans](https://github.com/wanteddev/wanted-sans)(SIL OFL 1.1)에서 쓰는 글자만 골라 담았어요. 화면에 새 글자를 쓰면 다시 만들어요.
[uv](https://docs.astral.sh/uv/)가 필요해요.

```bash
npm install --no-save wanted-sans
node scripts/make-font.mjs node_modules/wanted-sans/fonts/variable/WantedSansVariable.ttf
```

## 라이선스

코드는 [MIT](LICENSE)라서 자유롭게 써도 돼요. 글꼴은 [SIL OFL 1.1](src/assets/WantedSans-OFL.txt)을 따르고, 시세 기록의 권리는 [자료를 낸 곳](#시세)에 있어요.
