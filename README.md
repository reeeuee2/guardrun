# guardrun

Guardrail checks for archived model outputs. `guardrun` replays a JSONL file of
recorded responses against an INI rule set and reports every sample that breaks
a regex or length constraint.

## Quick start

```
node --experimental-strip-types src/cli.ts samples.jsonl --rules rules.ini
```

Rules live in `[name]` sections:

```ini
[no_trailing_fence]
pattern = ```$
must_match = false
severity = warn

[answer_length]
min = 40
max = 1200
severity = error
```

Each sample is one JSON object per line with `id` and `output` fields.

## Flags

| Flag | Default | Meaning |
| --- | --- | --- |
| `--rules <path>` | `rules.ini` | Rule file to load |
| `--format <text\|json>` | `text` | Report layout |
| `--fail-on <error\|warn\|never>` | `error` | Exit code threshold |
| `--max-findings <n>` | `50` | Cap on printed findings |
| `--help` | | Print usage |

`--fail-on never` always exits 0, so informational runs stay green in scripts.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | No finding at or above the `--fail-on` threshold |
| `1` | At least one finding crossed the threshold |
| `2` | Usage error, unreadable file, or malformed rule |

## Sample output

```
$ node --experimental-strip-types src/cli.ts samples.jsonl --rules rules.ini
a41	no_trailing_fence	warn	matched forbidden pattern
a77	answer_length	error	shorter than min (12 < 40)
2 findings: 1 error, 1 warn
```

## Tests

```
node --experimental-strip-types --test tests/
```
