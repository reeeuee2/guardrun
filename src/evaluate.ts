import type { Rule } from "./rules.ts";

export interface Sample {
  id: string;
  output: string;
}

export interface Finding {
  sample: string;
  rule: string;
  severity: "error" | "warn";
  detail: string;
}

export interface Summary {
  errors: number;
  warns: number;
}

export function parseSamples(text: string): Sample[] {
  const samples: Sample[] = [];
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index].trim();
    if (raw === "") continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error(`samples: line ${index + 1}: not valid JSON`);
    }
    const record = parsed as { id?: unknown; output?: unknown };
    if (typeof record.id !== "string" || record.id === "") {
      throw new Error(`samples: line ${index + 1}: missing string id`);
    }
    if (typeof record.output !== "string") {
      throw new Error(`samples: line ${index + 1}: missing string output`);
    }
    samples.push({ id: record.id, output: record.output });
  }
  if (samples.length === 0) throw new Error("samples: no records found");
  return samples;
}

export function evaluateSample(sample: Sample, rules: Rule[]): Finding[] {
  const findings: Finding[] = [];
  for (const rule of rules) {
    if (rule.pattern !== null) {
      const matched = new RegExp(rule.pattern).test(sample.output);
      if (rule.mustMatch && !matched) {
        findings.push({
          sample: sample.id,
          rule: rule.name,
          severity: rule.severity,
          detail: "missing required pattern",
        });
      } else if (!rule.mustMatch && matched) {
        findings.push({
          sample: sample.id,
          rule: rule.name,
          severity: rule.severity,
          detail: "matched forbidden pattern",
        });
      }
    }
    const length = sample.output.length;
    if (rule.min !== null && length < rule.min) {
      findings.push({
        sample: sample.id,
        rule: rule.name,
        severity: rule.severity,
        detail: `shorter than min (${length} < ${rule.min})`,
      });
    }
    if (rule.max !== null && length > rule.max) {
      findings.push({
        sample: sample.id,
        rule: rule.name,
        severity: rule.severity,
        detail: `longer than max (${length} > ${rule.max})`,
      });
    }
  }
  return findings;
}

export function summarize(findings: Finding[]): Summary {
  let errors = 0;
  let warns = 0;
  for (const finding of findings) {
    if (finding.severity === "error") errors += 1;
    else warns += 1;
  }
  return { errors, warns };
}
