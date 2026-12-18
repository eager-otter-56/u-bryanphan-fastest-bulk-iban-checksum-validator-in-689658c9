[![make.fun · u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/eager-otter-56/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/eager-otter-56/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

# Fastest Bulk IBAN Checksum Validator in Node

`main.ts` (plain JS, Node 22) validates one candidate IBAN per input line.

## I/O contract (from kit RULES.txt)

- Graded run: reads the sole file in `MAKEFUN_INPUT_DIR` (fallback `/input`,
  `<id>.in`), writes `<id>.out` in `MAKEFUN_OUTPUT_DIR` (fallback `/output`).
  stdin is closed and stdout is ignored in graded runs.
- Local extras: `--input <file> --output <file>`, and stdin→stdout when no
  input directory exists (the brief's sample check).
- Per line: strip spaces, uppercase. If the first two characters are not both
  A–Z the answer is `XX INVALID`. Otherwise `CC VALID` iff length is 15–34,
  it matches `/^[A-Z]{2}\d{2}[A-Z0-9]+$/`, and the rearranged number
  (first 4 chars moved to the end, A–Z → 10–35) is 1 mod 97; else
  `CC INVALID`. No country list/lengths are checked. Empty and spaces-only
  lines answer `XX INVALID`; every input line gets exactly one answer line.

## Method

Lines are located with native `Buffer.indexOf('\n')`; a 256-byte table maps
each byte to its value (digit 0–9, letter either case 10–35, space, or bad),
so no per-line strings are built and spaces/case are handled inline. A line
decided early (fewer than 2 leading letters, bad check digits, punctuation or
non-ASCII byte, over 34 characters) stops being walked immediately. The
first four characters form a 6-digit number `a` (two letters → 4 digits, plus
two check digits); the rest accumulates into a mod-97 remainder `r`. The
rearranged value is `r·10⁶ + a`, and `10⁶ mod 97 = 27`, so validity is
`(27r + a) % 97 === 1`. Answers are written as bytes into a preallocated
(growable) buffer.

Revision notes (measured in-process on the 95k-line practice input, best of
11–15 warm runs, local shared CPU so treat as relative): the first byte-loop
version took ~86 ms; the table + `indexOf` + early-exit version ~26 ms.
Reducing mod 97 at every character beat deferred reduction (~26 vs ~29 ms),
and byte-wise output writes beat `writeUInt32LE` (~26 vs ~55 ms).

## Tests

`node test.mjs <kit-dir>` — kit examples (ex1, ex2, p1 practice ~95k lines)
through the env-dir contract from a neutral cwd, edge cases via stdin
(lowercase, spaces, bad checksum, `[`/`{`, non-ASCII, 14/15/34/35 lengths,
empty lines), and a ×10 bulk run (~952k lines) with timing.
