import test from "node:test";
import assert from "node:assert/strict";

import { parseRules } from "../src/rules.ts";

const BASIC = [
  "[no_fence]",
  "pattern = ```",
  "must_match = false",
  "severity = warn",
  "",
  "[answer_length]",
  "min = 40",
  "max = 1200",
].join("\n");

test("parses sections into rules", () => {
  const rules = parseRules(BASIC);
  assert.equal(rules.length, 2);
  assert.deepEqual(rules[0], {
    name: "no_fence",
    pattern: "```",
    mustMatch: false,
    min: null,
    max: null,
    severity: "warn",
  });
  assert.equal(rules[1].severity, "error");
  assert.equal(rules[1].min, 40);
  assert.equal(rules[1].max, 1200);
});

test("skips comments and blank lines", () => {
  const rules = parseRules("# guardrails\n\n[plain]\nmin = 1\n; trailing note\n");
  assert.equal(rules.length, 1);
  assert.equal(rules[0].name, "plain");
});

test("rejects unknown keys", () => {
  assert.throws(() => parseRules("[a]\npattern = x\ncolour = red\n"), /unknown key/);
});

test("rejects invalid regex", () => {
  assert.throws(() => parseRules("[a]\npattern = (unclosed\n"), /invalid regex/);
});

test("rejects duplicate names", () => {
  assert.throws(() => parseRules("[a]\nmin = 1\n[a]\nmax = 2\n"), /duplicate rule/);
});

test("rejects rules without checks", () => {
  assert.throws(() => parseRules("[a]\nseverity = warn\n"), /needs a pattern or a length bound/);
});

test("rejects inverted bounds", () => {
  assert.throws(() => parseRules("[a]\nmin = 9\nmax = 3\n"), /min is greater than max/);
});
