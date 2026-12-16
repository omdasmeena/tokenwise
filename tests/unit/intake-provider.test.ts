import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { handleIntake } from "@/server/intake/handler";
import { workloadsSchema } from "@/contracts/workloadSchema";
import { reviewDraft } from "@/contracts/intake";

vi.mock("server-only", () => ({}));

const row = {
  name: "Support", provider: "OpenAI", model: "gpt-6.3-astra", task: "Chat", quality: null,
  monthlyRequests: 1500000, inputTokens: 1000, outputTokens: null, repeatedPrefix: null,
  batchEligible: 0, inferred: ["task"],
};
const output = JSON.stringify({ workloads: [row] });
const candidate = { finishReason: "STOP", content: { role: "model", parts: [{ text: output }] } };
function envelope(...parts: string[]) {
  return Response.json({ candidates: [{ ...candidate, content: { parts: parts.map(text => ({ text })) } }] });
}

beforeEach(() => {
  vi.stubEnv("AI_INTAKE_ENABLED", "true");
  vi.stubEnv("GEMINI_API_KEY", "dummy-secret");
  vi.stubEnv("GEMINI_INTAKE_MODEL", "gemini-test");
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function request(response: Response) {
  vi.mocked(fetch).mockResolvedValueOnce(response);
  return handleIntake(new Request("https://example.test/api/intake", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ description: "Support uses OpenAI GPT-6.3 Astra for about 1.5 million monthly requests, 1,000 input tokens, 0% batch eligible." }),
  }), { rateLimit: async () => true, reserve: async () => true });
}

async function rejected(response: Response) {
  const res = await request(response);
  expect(res.status).toBe(502);
  expect(res.headers.get("cache-control")).toBe("no-store");
  expect(await res.json()).toEqual({ requestId: expect.any(String), error: {
    code: "invalid_output", fields: [], message: "The extraction could not be verified. Use manual entry.",
  } });
}

test("A - partial extraction requires human review before calculation", async () => {
  const res = await request(envelope(output.slice(0, 38), output.slice(38)));
  expect(res.status).toBe(200);
  const { requestId, ...data } = await res.json();
  expect(requestId).toBe(res.headers.get("x-request-id"));
  const draft = reviewDraft.parse(data);
  expect(draft.workloads[0].provenance).toMatchObject({ model: "inferred", task: "inferred",
    monthlyRequests: "inferred", inputTokens: "explicit", outputTokens: "missing", batchEligible: "explicit" });
  expect(workloadsSchema.safeParse(draft.workloads).success).toBe(false);
  expect(workloadsSchema.safeParse(draft.workloads.map(w => w.values)).success).toBe(false);
});

test("B - one invalid row blocks the entire payload and financial fields never escape", async () => {
  for (const patch of [{ inputTokens: "1000" }, { outputTokens: -1 }, { price: 0 }, { savings: 10 },
    { qualityScore: 1 }, { task: "unsupported" }, { inferred: ["quality"] }, { warnings: ["dummy-secret"] }])
    await rejected(envelope(JSON.stringify({ workloads: [row, { ...row, ...patch }] })));
});

test("only one complete JSON extraction can cross the provider boundary", async () => {
  for (const text of ["", "dummy-secret", "```json\n" + output + "\n```", output.slice(0, -1),
    output + output, " ".repeat(32768) + output, '{"__proto__":{},' + output.slice(1),
    '{"workloads":[],"worklo\\u0061ds":' + output.slice(13),
    output.replace('"task":', '"task":null,"task":')])
    await rejected(envelope(text));
  await rejected(envelope(output, output));
});

test("JSON number underflow, overflow and lossy rounding cannot create valid quantities", async () => {
  for (const token of ["1e-999", "1e999", "0.00000000000000000001", "9007199254740990.1"])
    await rejected(envelope(output.replace('"batchEligible":0', '"batchEligible":' + token)));
  await rejected(envelope(output.replace("1500000", "9007199254740990.1")));
});

test("invalid transport bytes and conflicting envelopes fail without leaking provider data", async () => {
  const valid = JSON.stringify({ candidates: [candidate] });
  const bytes = new TextEncoder().encode(valid);
  bytes[valid.indexOf("Support")] = 255;
  for (const input of [bytes, "", valid.slice(0, -1), " ".repeat(65536) + valid,
    '{"candidates":[],' + valid.slice(1), '{"prototype":{},' + valid.slice(1)])
    await rejected(new Response(input));
});

test("only one finished model candidate with text parts is accepted", async () => {
  for (const candidates of [[], [candidate, candidate], [{ finishReason: "STOP" }],
    [{ ...candidate, content: { ...candidate.content, role: "user" } }],
    ...["SAFETY", "MAX_TOKENS", "OTHER", undefined].map(finishReason => ({ ...candidate, finishReason })),
    ...[[], [{ text: output, thought: true }], [{ text: output, functionCall: {} }]]
      .map(parts => ({ ...candidate, content: { parts } }))])
    await rejected(Response.json({ candidates }));
});
