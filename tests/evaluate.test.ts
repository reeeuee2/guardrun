import test from "node:test";
import assert from "node:assert/strict";

import { evaluateSample, parseSamples, summarize } from "../src/evaluate.ts";
import { parseRules } from "../src/rules.ts";

const RULES = parseRules(
  [
    "[no_fence]",
    "pattern = ```",
    "must_match = false",
    "severity = warn",
    "",
    "[answer_length]",
    "min = 10",
    "max = 20",
  ].join("\n"),
);

test("flags forbidden patterns", () => {
  const findings = evaluateSample({ id: "a1", output: "```js\ncode\n```" }, RULES);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].rule, "no_fence");
  assert.equal(findings[0].severity, "warn");
});

test("flags short outputs", () => {
  const findings = evaluateSample({ id: "a2", output: "short" }, RULES);
  assert.equal(findings.length, 1);
  assert.match(findings[0].detail, /shorter than min \(5 < 10\)/);
});

test("flags long outputs", () => {
  const findings = evaluateSample({ id: "a3", output: "x".repeat(30) }, RULES);
  assert.equal(findings.length, 1);
  assert.match(findings[0].detail, /longer than max/);
});

test("accepts outputs inside the bounds", () => {
  const findings = evaluateSample({ id: "a4", output: "a tidy answer" }, RULES);
  assert.deepEqual(findings, []);
});

test("counts severities", () => {
  const findings = [
    ...evaluateSample({ id: "a5", output: "```" }, RULES),
    ...evaluateSample({ id: "a6", output: "ok answer here" }, RULES),
  ];
  assert.deepEqual(summarize(findings), { errors: 1, warns: 1 });
});

test("parses jsonl samples", () => {
  const samples = parseSamples('{"id":"a1","output":"hello"}\n\n{"id":"a2","output":""}\n');
  assert.equal(samples.length, 2);
  assert.equal(samples[1].id, "a2");
});

test("rejects samples without output", () => {
  assert.throws(() => parseSamples('{"id":"a1"}\n'), /missing string output/);
});
