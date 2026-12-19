import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import Home, { metadata } from "@/app/page";

const html = renderToStaticMarkup(createElement(Home));

test("landing link targets a focusable estimator with visible manual input", () => {
  expect(html).toContain('href="#main-content"');
  expect(html).toMatch(/<main id="main-content" tabindex="-1"/);
  expect(html.match(/<h1\b/g)).toHaveLength(1);
  expect(html).toMatch(/<a href="#estimator"[^>]*>Estimate my costs<\/a>/);
  expect(html.match(/id="estimator"/g)).toHaveLength(1);
  expect(html).toMatch(/<section id="estimator" tabindex="-1"[^>]*>.*<form aria-label="Manual input"/i);
  expect(html).toContain("Calculate baseline cost");
});

test("landing metadata and copy describe catalog estimates and current availability", () => {
  expect(metadata.title).toContain("Free LLM Cost Calculator");
  expect(metadata.description).toContain("published rates");
  expect(html).toContain("No account required");
  expect(html).toContain("AI intake is currently unavailable");
  expect(html).toContain("savings are estimates");
  expect(html).not.toMatch(/guaranteed savings|real-time pricing|instant email delivery/i);
});
