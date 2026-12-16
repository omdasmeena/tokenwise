import { z } from "zod";

export const bands = ["Under $1,000", "$1,000 to under $10,000", "$10,000 or more"] as const;
const optionalText = (length: number) => z.string().trim().min(1).max(length)
  .regex(/^[^\p{Cc}]+$/u).optional();

export const contact = z.strictObject({
  email: z.string().trim().max(254).toLowerCase().pipe(z.email()),
  company: optionalText(100),
  role: optionalText(100),
  spendBand: z.enum(bands).optional(),
});

export const purpose = z.enum(["meterline", "price_alert"]);
export type Purpose = z.infer<typeof purpose>;
