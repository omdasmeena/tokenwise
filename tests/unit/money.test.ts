import { expect, test } from "vitest";
import {
  addUsd, compareUsd, displayUsd, headlineUsd, multiply, savings, share, subtractUsd, tokenCost,
} from "@/domain/cost/money";

test("decimal operations retain all places and normalize trailing zeros", () => {
  expect(addUsd("12", "3")).toBe("15");
  expect(addUsd("1.34000", "2.66")).toBe("4");
  expect(subtractUsd("1.2", "0.00001")).toBe("1.19999");
  expect(compareUsd("0.100", "0.1")).toBe(0);
  expect(multiply("3.05", "0.04")).toBe("0.122");
  expect(() => subtractUsd("1", "2")).toThrow(RangeError);
});

test("per-million tariffs retain precision at zero, one and enormous volumes", () => {
  expect(tokenCost(BigInt(0), "9.99")).toBe("0");
  expect(tokenCost(BigInt(1), "0.0000000123")).toBe("0.0000000000000123");
  expect(tokenCost(BigInt("9007199254740991000000"), "1.5")).toBe("13510798882111486.5");
  expect(() => tokenCost(BigInt(-1), "1")).toThrow(RangeError);
  for (const value of [1, "1", null, false, {}])
    expect(() => tokenCost(value as bigint, "1")).toThrow(TypeError);
});

test("losses and percentages preserve sign and exact JSON-safe ratios", () => {
  expect(savings("2", "5")).toMatchObject({ usd: "-3", loss: true, percent: { display: "-150" } });
  expect(JSON.parse(JSON.stringify(savings("3", "2"))).percent)
    .toEqual({ numerator: "100", denominator: "3", display: "33.33" });
  expect(savings("0", "0").percent).toBeNull();
});

test("display rounds half up with carry and never hides small positive costs", () => {
  expect(displayUsd("0.0049")).toBe("$0.00");
  expect(displayUsd("0.005")).toBe("$0.01");
  expect(displayUsd("999.995")).toBe("$1,000.00");
  expect(displayUsd("9007199254740992.995")).toBe("$9,007,199,254,740,993.00");
  expect(headlineUsd("0.001", "0.001").text).toBe("$0.001");
  expect(headlineUsd("0.001", "0.004").text).toBe("$0.001 to $0.004");
  expect(headlineUsd("1.001", "1.003").text).toBe("$1.001 to $1.003");
});

test("fractional allocation floors once and rejects impossible shares", () => {
  expect(share(BigInt(7), "33.3")).toBe(BigInt(2));
  expect(share(BigInt("9007199254740991"), "50")).toBe(BigInt("4503599627370495"));
  expect(() => share(BigInt(5), "100.1")).toThrow(RangeError);
});
