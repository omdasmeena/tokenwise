// Lexical safeguards only. Do not try to understand arbitrary prose here.
const quantities = ["monthlyRequests", "inputTokens", "outputTokens", "repeatedPrefix", "batchEligible"] as const;
type Quantity = typeof quantities[number];
type Evidence = { value: number; inferred: boolean; basis?: string };

function expand(raw: string, suffix: string) {
  const [whole, fraction = ""] = raw.replaceAll(",", "").split(".");
  const places = suffix ? (/^k|thousand/i.test(suffix) ? 3 : 6) : 0;
  // Shift the decimal point as text, never round a fractional or unsafe count.
  const digits = whole + fraction.padEnd(places, "0");
  const point = whole.length + places;
  const tail = digits.slice(point).replace(/0+$/, "");
  if (tail.length > 1) return null;
  const value = Number(digits.slice(0, point) + "." + tail);
  return Number.isSafeInteger(value) || (value <= 100 && tail.length === 1) ? value : null;
}

function numericEvidence(text: string) {
  const found = new Map<Quantity, Evidence[]>();
  const tokens = /(?<![\w.$€£₹-])(?<!\d,)(\d+(?:,\d+)*(?:\.\d+)?)(?:\s*(thousand|million|k|m)\b)?(?!\w|[.,]\d)/gi;
  for (const match of text.matchAll(tokens)) {
    const raw = match[1];
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(raw)) continue;
    const before = text.slice(Math.max(0, match.index - 48), match.index).toLowerCase().trimEnd();
    const after = text.slice(match.index + match[0].length).toLowerCase().trimStart();
    if (/(?:[$€£₹]|\b(?:usd|eur|gbp|spend|cost))$/.test(before) ||
        /^(?:usd|dollars?|words?|characters?|total tokens?)\b/.test(after)) continue;
    const value = expand(raw, match[2] ?? "");
    if (value === null) continue;
    const approximate = /(?:~|≈|\b(?:about|around|roughly|approximately|approx\.?))$/.test(before);
    const add = (key: Quantity, item: Evidence = { value, inferred: approximate }) => {
      found.set(key, [...(found.get(key) ?? []), item]);
    };
    if (/^(?:%|percent\b)/.test(after)) {
      const meaning = after.replace(/^(?:%|percent\b)\s*(?:of\s+)?/, "");
      if (/^(?:repeated (?:input )?prefix|shared prefix|input tokens? (?:repeat|are shared))/.test(meaning) ||
          /(?:repeated|shared) (?:input )?prefix[:=]?$/.test(before)) add("repeatedPrefix");
      if (/^(?:batch[- ]?eligible|batchable|(?:requests?|traffic) (?:can be batched|are batch[- ]eligible))/.test(meaning) ||
          /(?:batch[- ]?eligible|batchable)[:=]?$/.test(before)) add("batchEligible");
      continue;
    }
    if (!Number.isSafeInteger(value)) continue;
    const rate = /^(?:requests?|calls?)\s*(?:\/|per )\s*(day|week)\b/.exec(after);
    if (rate) {
      const basis = /^ for (\d{1,2}) (?:active |working )?(day|week)s?\s*(?:\/|per )\s*month\b/.exec(after.slice(rate[0].length));
      if (basis && basis[2] === rate[1] && Number(basis[1]) > 0) {
        const monthly = value * Number(basis[1]);
        if (Number.isSafeInteger(monthly)) add("monthlyRequests", { value: monthly, inferred: true,
          basis: "verify_monthly_basis:" + value + "/" + rate[1] + "*" + basis[1] });
      }
      continue;
    }
    if (/^(?:monthly (?:requests?|calls?)|(?:requests?|calls?)\s*(?:\/|per |a )\s*month|(?:requests?|calls?) monthly)\b/.test(after) ||
        /monthly (?:requests?|calls?)[:=]?$/.test(before)) add("monthlyRequests");
    if (/^(?:average )?input tokens?\b/.test(after) || /input tokens?[:=]?$/.test(before)) add("inputTokens");
    if (/^(?:average )?output tokens?\b/.test(after) || /output tokens?[:=]?$/.test(before)) add("outputTokens");
  }
  return found;
}

export function verifyQuantities(text: string, fields: Record<Quantity, number | null>,
  inferred: Set<string>, warnings: string[]) {
  const evidence = numericEvidence(text);
  if (fields.inputTokens === null && fields.outputTokens === null && /\b(total tokens?|words?|characters?)\b/i.test(text))
    warnings.push("supply_average_input_and_output_tokens");
  if (fields.repeatedPrefix === null && /%\s*(?:of )?requests? (?:repeat|share)/i.test(text))
    warnings.push("confirm_repeated_input_token_share");
  if (fields.batchEligible === null && /\basync(?:hronous)?\b/i.test(text))
    warnings.push("confirm_batch_eligible_request_share");
  for (const key of quantities) {
    const candidates = evidence.get(key) ?? [];
    if (fields[key] === null) {
      if (key === "monthlyRequests" && /\b(?:daily|weekly|per (?:day|week))\b|\/(?:day|week)\b/i.test(text))
        warnings.push("supply_monthly_volume_or_basis");
      continue;
    }
    const supported = candidates.find(item => item.value === fields[key]);
    if (!supported || candidates.some(item => item.value !== supported.value)) {
      fields[key] = null;
      warnings.push("unconfirmed_" + key);
    } else {
      if (candidates.some(item => item.inferred)) inferred.add(key);
      if (supported.basis) warnings.push(supported.basis);
    }
  }
}
