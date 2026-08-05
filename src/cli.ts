import { readFileSync } from "node:fs";
import { parseRules } from "./rules.ts";
import { evaluateSample, parseSamples, summarize } from "./evaluate.ts";
import type { Rule } from "./rules.ts";
import type { Sample } from "./evaluate.ts";

interface Options {
  samples: string;
  rules: string;
  format: "text" | "json";
  failOn: "error" | "warn" | "never";
  maxFindings: number;
}

const USAGE = [
  "usage: guardrun <samples.jsonl> [options]",
  "",
  "  --rules <path>        rule file (default rules.ini)",
  "  --format <layout>     text or json (default text)",
  "  --fail-on <level>     error, warn, or never (default error)",
  "  --max-findings <n>    cap on printed findings (default 50)",
  "  --help                show this message",
].join("\n");

function need(argv: string[], index: number, flag: string): string {
  const value = argv[index];
  if (value === undefined || value.startsWith("--")) {
    throw new Error(`${flag} needs a value`);
  }
  return value;
}

export function parseArgs(argv: string[]): Options | null {
  const options: Options = {
    samples: "",
    rules: "rules.ini",
    format: "text",
    failOn: "error",
    maxFindings: 50,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--help" || arg === "-h") return null;
    if (arg === "--rules") {
      options.rules = need(argv, index + 1, "--rules");
      index += 1;
    } else if (arg === "--format") {
      const value = need(argv, index + 1, "--format");
      if (value !== "text" && value !== "json") throw new Error(`unknown format: ${value}`);
      options.format = value;
      index += 1;
    } else if (arg === "--fail-on") {
      const value = need(argv, index + 1, "--fail-on");
      if (value !== "error" && value !== "warn" && value !== "never") {
        throw new Error(`unknown threshold: ${value}`);
      }
      options.failOn = value;
      index += 1;
    } else if (arg === "--max-findings") {
      const value = Number(need(argv, index + 1, "--max-findings"));
      if (!Number.isInteger(value) || value < 0) {
        throw new Error("--max-findings needs a whole number");
      }
      options.maxFindings = value;
      index += 1;
    } else if (arg.startsWith("-")) {
      throw new Error(`unknown flag: ${arg}`);
    } else if (options.samples === "") {
      options.samples = arg;
    } else {
      throw new Error(`unexpected argument: ${arg}`);
    }
  }

  if (options.samples === "") throw new Error("missing samples file");
  return options;
}

export function exitCodeFor(errors: number, warns: number, failOn: Options["failOn"]): number {
  if (failOn === "never") return 0;
  if (failOn === "warn") return errors + warns > 0 ? 1 : 0;
  return errors > 0 ? 1 : 0;
}

export function main(argv: string[]): number {
  let options: Options | null;
  try {
    options = parseArgs(argv);
  } catch (error) {
    console.error(`guardrun: ${(error as Error).message}`);
    console.error(USAGE);
    return 2;
  }
  if (options === null) {
    console.log(USAGE);
    return 0;
  }

  let rules: Rule[];
  let samples: Sample[];
  try {
    rules = parseRules(readFileSync(options.rules, "utf8"));
    samples = parseSamples(readFileSync(options.samples, "utf8"));
  } catch (error) {
    console.error(`guardrun: ${(error as Error).message}`);
    return 2;
  }

  const findings = samples.flatMap((sample) => evaluateSample(sample, rules));
  const summary = summarize(findings);

  if (options.format === "json") {
    console.log(JSON.stringify({ findings, summary }, null, 2));
  } else {
    for (const finding of findings.slice(0, options.maxFindings)) {
      console.log(`${finding.sample}\t${finding.rule}\t${finding.severity}\t${finding.detail}`);
    }
    if (findings.length > options.maxFindings) {
      console.log(`... ${findings.length - options.maxFindings} more`);
    }
    console.log(`${findings.length} findings: ${summary.errors} error, ${summary.warns} warn`);
  }

  return exitCodeFor(summary.errors, summary.warns, options.failOn);
}

if (process.argv[1] !== undefined && process.argv[1].endsWith("cli.ts")) {
  process.exitCode = main(process.argv.slice(2));
}
