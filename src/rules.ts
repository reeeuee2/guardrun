import { readFileSync } from "node:fs";

export type Severity = "error" | "warn";

export interface Rule {
  name: string;
  pattern: string | null;
  mustMatch: boolean;
  min: number | null;
  max: number | null;
  severity: Severity;
}

interface Draft {
  name: string;
  line: number;
  values: Map<string, string>;
}

const SECTION = /^\[([A-Za-z0-9][A-Za-z0-9_-]*)\]$/;
const KEYS = new Set(["pattern", "must_match", "min", "max", "severity"]);

function parseSeverity(raw: string, line: number): Severity {
  const value = raw.toLowerCase();
  if (value !== "error" && value !== "warn") {
    throw new Error(`line ${line}: severity must be error or warn`);
  }
  return value;
}

function parseCount(raw: string, line: number, key: string): number {
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`line ${line}: ${key} must be a non-negative integer`);
  }
  return value;
}

function collectDrafts(text: string): Draft[] {
  const drafts: Draft[] = [];
  let current: Draft | null = null;
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const lineNo = index + 1;
    const raw = lines[index].trim();
    if (raw === "" || raw.startsWith("#") || raw.startsWith(";")) continue;
    const header = SECTION.exec(raw);
    if (header !== null) {
      current = { name: header[1].toLowerCase(), line: lineNo, values: new Map() };
      drafts.push(current);
      continue;
    }
    if (current === null) throw new Error(`line ${lineNo}: key outside of a rule section`);
    const split = raw.indexOf("=");
    if (split < 0) throw new Error(`line ${lineNo}: expected key = value`);
    const key = raw.slice(0, split).trim().toLowerCase();
    if (!KEYS.has(key)) throw new Error(`line ${lineNo}: unknown key "${key}"`);
    current.values.set(key, raw.slice(split + 1).trim());
  }
  if (drafts.length === 0) throw new Error("no rule sections found");
  return drafts;
}

export function parseRules(text: string): Rule[] {
  const seen = new Set<string>();
  return collectDrafts(text).map((draft) => {
    if (seen.has(draft.name)) throw new Error(`line ${draft.line}: duplicate rule "${draft.name}"`);
    seen.add(draft.name);

    const pattern = draft.values.get("pattern") ?? null;
    if (pattern !== null) {
      try {
        new RegExp(pattern);
      } catch {
        throw new Error(`line ${draft.line}: invalid regex for "${draft.name}"`);
      }
    }
    const rawMin = draft.values.get("min");
    const rawMax = draft.values.get("max");
    const min = rawMin === undefined ? null : parseCount(rawMin, draft.line, "min");
    const max = rawMax === undefined ? null : parseCount(rawMax, draft.line, "max");
    if (min !== null && max !== null && min > max) {
      throw new Error(`line ${draft.line}: min is greater than max`);
    }
    if (pattern === null && min === null && max === null) {
      throw new Error(`line ${draft.line}: rule "${draft.name}" needs a pattern or a length bound`);
    }
    const rawMust = draft.values.get("must_match");
    if (rawMust !== undefined && rawMust !== "true" && rawMust !== "false") {
      throw new Error(`line ${draft.line}: must_match must be true or false`);
    }
    const rawSeverity = draft.values.get("severity");
    const severity = rawSeverity === undefined ? "error" : parseSeverity(rawSeverity, draft.line);

    return {
      name: draft.name,
      pattern,
      mustMatch: rawMust !== "false",
      min,
      max,
      severity,
    };
  });
}

export function loadRules(path: string): Rule[] {
  return parseRules(readFileSync(path, "utf8"));
}
