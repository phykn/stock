import test from "node:test";
import assert from "node:assert/strict";
import { formatKrw, formatKrwExact, formatKrwShort, formatWon, formatPct, formatDate, formatMonth, formatSpan, direction } from "../src/ui/format.js";

test("금액", () => {
  assert.equal(formatKrw(0), "0원");
  assert.equal(formatKrw(9_500), "9,500원");
  assert.equal(formatKrwExact(50_000), "5만원");
  assert.equal(formatKrwExact(1_234_000), "1,234,000원");
  assert.equal(formatKrw(1_234_000), "123만원");
  assert.equal(formatKrw(15_000), "15,000원");
  assert.equal(formatKrw(50_000), "5만원");
  assert.equal(formatKrw(999_999), "999,999원");
  assert.equal(formatKrw(107_950_000), "1억\u00a0795만원");
  assert.equal(formatKrw(200_000_000), "2억원");
  assert.equal(formatKrw(199_996_000), "2억원");
  assert.equal(formatKrw(-23_456_000), "-2,346만원");
  assert.equal(formatKrw(1_234_567_890_000), "12,345억\u00a06,789만원");
  assert.equal(formatWon(412_300.4), "412,300원");
  assert.equal(formatKrwShort(0), "0");
  assert.equal(formatKrwShort(50_000_000), "5,000만");
  assert.equal(formatKrwShort(125_000_000), "1.25억");
  assert.equal(formatKrwShort(150_000_000), "1.5억");
  assert.equal(formatKrwShort(200_000_000), "2억");
  assert.equal(formatKrwShort(25_000), "2.5만");
});

test("수익률", () => {
  assert.equal(formatPct(0.613), "+61%");
  assert.equal(formatPct(-0.032), "-3.2%");
  assert.equal(formatPct(0.05), "+5%");
  assert.equal(formatPct(0.0996), "+10%");
  assert.equal(formatPct(0), "0%");
  assert.equal(formatPct(-0.0001), "0%");
  assert.equal(direction(0.2), "up");
  assert.equal(direction(-0.2), "down");
  assert.equal(direction(0.0001), "flat");
});

test("날짜와 기간", () => {
  assert.equal(formatDate("2018-09-03"), "2018년 9월 3일");
  assert.equal(formatMonth("2026-12-10"), "2026년 12월");
  assert.equal(formatSpan(8.27), "8년 3개월");
  assert.equal(formatSpan(3), "3년");
  assert.equal(formatSpan(0.5), "6개월");
  // 윤년 때문에 하루 이틀 모자라게 계산된 "딱 N년"도 N년으로 보여요.
  assert.equal(formatSpan(2.9995), "3년");
  assert.equal(formatSpan(2.97), "2년 11개월");
});
