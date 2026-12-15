import { decimal, type Decimal } from "../catalog/types";

// Unsigned USD as plain decimal strings at every public boundary. BigInt
// coefficients stay local. Six extra decimal places divide by a million.
function parts(value: Decimal) {
  const [whole, fraction = ""] = decimal(value).split(".");
  return { units: BigInt(whole + fraction), scale: fraction.length };
}

function render(units: bigint, scale: number): Decimal {
  const digits = units.toString().padStart(scale + 1, "0");
  const fraction = digits.slice(digits.length - scale).replace(/0+$/, "");
  return decimal(digits.slice(0, digits.length - scale) + (fraction ? "." + fraction : ""));
}

export function tokenCost(tokens: bigint, perMillion: Decimal): Decimal {
  if (typeof tokens !== "bigint") throw new TypeError("Token counts must be bigint");
  if (tokens < BigInt(0)) throw new RangeError("Token counts must be nonnegative");
  const { units, scale } = parts(perMillion);
  return render(tokens * units, scale + 6);
}

function align(a: Decimal, b: Decimal) {
  const left = parts(a);
  const right = parts(b);
  const scale = Math.max(left.scale, right.scale);
  return {
    scale,
    x: left.units * BigInt(10) ** BigInt(scale - left.scale),
    y: right.units * BigInt(10) ** BigInt(scale - right.scale),
  };
}

export function addUsd(a: Decimal, b: Decimal): Decimal {
  const { x, y, scale } = align(a, b);
  return render(x + y, scale);
}

export function compareUsd(a: Decimal, b: Decimal) {
  const { x, y } = align(a, b);
  return x < y ? -1 : x > y ? 1 : 0;
}

// Round only the aggregate headline, half up to cents. Line items remain exact.
export function displayUsd(value: Decimal): string {
  const [whole, fraction = ""] = decimal(value).split(".");
  const cents = BigInt(whole + fraction.padEnd(2, "0").slice(0, 2))
    + BigInt(fraction.length > 2 && fraction[2] >= "5");
  return "$" + (cents / BigInt(100)).toLocaleString("en-US") + "."
    + (cents % BigInt(100)).toString().padStart(2, "0");
}

// Keep the entire headline exact if cents would hide spend or collapse a range.
export function headlineUsd(min: Decimal, max: Decimal) {
  const low = displayUsd(min);
  const high = displayUsd(max);
  const distinct = compareUsd(min, max) !== 0;
  const exact = (low === "$0.00" && compareUsd(min, "0") > 0) || (distinct && low === high);
  const format = (value: Decimal, rounded: string) => exact ? "$" + value : rounded;
  return {
    exact,
    text: format(min, low) + (distinct ? " to " + format(max, high) : ""),
  };
}
