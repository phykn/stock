import { describe, expect, it } from "vitest";
import { change, day, duration, fineWon, month, object, roundWon, shortWon, signedParts, span, won } from "../src/format.ts";

describe("money", () => {
  it("says large sums the Korean way", () => {
    expect(roundWon(105_240_000)).toBe("1억 524만원");
    expect(roundWon(200_000_000)).toBe("2억원");
    expect(roundWon(99_996_000)).toBe("1억원");
    expect(roundWon(25_150_000)).toBe("2,515만원");
    expect(roundWon(352_400)).toBe("35만원");
    expect(roundWon(4_500)).toBe("4,500원");
    expect(roundWon(-7_345)).toBe("−7,345원");
    expect(roundWon(0)).toBe("0원");
    expect(roundWon(-1_250_000)).toBe("−125만원");
    expect(won(1_234_567.8)).toBe("1,234,568원");
  });

  it("never rounds what the person typed", () => {
    expect(shortWon(10_000)).toBe("1만원");
    expect(shortWon(1_000_000)).toBe("100만원");
    expect(shortWon(15_000)).toBe("15,000원");
    expect(shortWon(5_000)).toBe("5,000원");
  });

  it("keeps every won of a small sum", () => {
    expect(fineWon(39_890)).toBe("39,890원");
    expect(fineWon(-3_682.4)).toBe("−3,682원");
    expect(fineWon(143_000)).toBe("14만원");
  });
});

describe("signedParts", () => {
  it("marks which way money went", () => {
    expect(signedParts([26_600_000, 4_400_000, -200_000])).toEqual(["+2,660만원", "+440만원", "−20만원"]);
  });

  it("adds up to the rounded whole", () => {
    // Rounded one by one these would be +3, −16 and −1, which is −14. The whole is −13.
    expect(signedParts([25_100, -145_100, -12_200])).toEqual(["+3만원", "−15만원", "−1만원"]);
    expect(signedParts([254_900, 104_900, 104_900])).toEqual(["+26만원", "+10만원", "+10만원"]);
  });

  it("shows a small account to the won, and a tiny part of a large one", () => {
    expect(signedParts([3_690.4, 539.3, -547.4])).toEqual(["+3,690원", "+539원", "−547원"]);
    expect(signedParts([1_500_000, 200_000, -4_200])).toEqual(["+150만원", "+20만원", "−4,200원"]);
    expect(signedParts([0, 0, -50])).toEqual(["0원", "0원", "−50원"]);
  });
});

describe("change", () => {
  it("shows the sign and fewer digits as it grows", () => {
    expect(change(2.304)).toBe("+130%");
    expect(change(0.947)).toBe("−5.3%");
    expect(change(1.05)).toBe("+5%");
    expect(change(1.0997)).toBe("+10%");
    expect(change(1.0001)).toBe("0%");
    expect(change(0.9999)).toBe("0%");
    expect(change(0.4)).toBe("−60%");
  });

  it("says that everything is gone only when it is", () => {
    expect(change(0.0006)).toBe("−99.9%");
    expect(change(0)).toBe("−100%");
  });
});

describe("dates", () => {
  it("reads naturally", () => {
    expect(month("2016-02-05")).toBe("2016년 2월");
    expect(day("2026-12-02")).toBe("12월 2일");
    expect(span("2022-01-03", "2024-02-03")).toBe("2년 1개월");
    expect(span("2022-01-31", "2023-01-31")).toBe("1년");
    expect(span("2022-01-31", "2022-02-28")).toBe("28일");
    expect(span("2022-01-05", "2022-05-04")).toBe("3개월");
    expect(duration(78)).toBe("6년 6개월");
  });
});

describe("particles", () => {
  it("fit the last sound", () => {
    expect(["S&P 500", "금", "반도체", "나스닥 3배", "은행 적금", "전 세계"].map(object)).toEqual(["S&P 500을", "금을", "반도체를", "나스닥 3배를", "은행 적금을", "전 세계를"]);
  });
});
