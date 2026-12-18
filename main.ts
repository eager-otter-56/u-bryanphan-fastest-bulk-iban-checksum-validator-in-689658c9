// Bulk IBAN checksum validator (ISO 13616 mod-97), Node 22.
// Reads the sole file in MAKEFUN_INPUT_DIR (fallback /input), writes the
// matching .out file in MAKEFUN_OUTPUT_DIR (fallback /output).
// Also accepts --input <file> --output <file>, or stdin->stdout when no
// input directory exists (the brief's local sample check).
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

let inPath = '', outPath = '';
const argv = process.argv;
if (argv.length > 2) for (let i = 2; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--input') inPath = argv[++i];
  else if (a === '--output') outPath = argv[++i];
  else if (a.startsWith('--input=')) inPath = a.slice(8);
  else if (a.startsWith('--output=')) outPath = a.slice(9);
}

let buf;
if (inPath) {
  buf = readFileSync(inPath);
} else {
  const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
  try {
    const names = readdirSync(inDir);
    const name = names.length === 1 ? names[0] : names.find((n) => n.endsWith('.in')) || names[0];
    inPath = inDir + '/' + name;
    outPath = outDir + '/' + (name.endsWith('.in') ? name.slice(0, -3) + '.out' : name + '.out');
    buf = readFileSync(inPath);
  } catch (e) {
    if (process.env.MAKEFUN_INPUT_DIR) throw e;
    buf = readFileSync(0); // stdin fallback for the local sample
    outPath = '';
  }
}

// Byte table: digit -> 0-9, letter (either case) -> 10-35, space -> -2,
// anything else (punctuation, non-ASCII bytes) -> -1.
const tbl = new Int8Array(256).fill(-1);
for (let i = 0; i < 10; i++) tbl[48 + i] = i;
for (let i = 0; i < 26; i++) { tbl[65 + i] = 10 + i; tbl[97 + i] = 10 + i; }
tbl[32] = -2;

let out = Buffer.allocUnsafe(buf.length + 1024);
let o = 0;
const n = buf.length;
let start = 0;

// One line at a time; indexOf finds the LF natively, so a line that is
// decided early (XX, bad check digits, punctuation, over-length) never
// has its remaining bytes walked in JS. The first four characters form
// a 6-digit number a (two letters -> 4 digits, plus two check digits);
// the rest accumulates into the mod-97 remainder r. The rearranged
// value is r*10^6 + a and 10^6 mod 97 = 27, so valid iff (27r+a)%97==1
// (with length 15..34 and no bad character).
while (start < n) {
  let end = buf.indexOf(10, start);
  if (end < 0) end = n;
  if (o + 11 > out.length) {
    const g = Buffer.allocUnsafe(out.length * 2);
    out.copy(g);
    out = g;
  }
  let i = start;
  while (i < end && buf[i] === 32) i++;
  const v0 = i < end ? tbl[buf[i]] : -1;
  if (v0 < 10) { // fewer than 2 leading letters
    out[o] = 88; out[o + 1] = 88; out[o + 2] = 32; out[o + 3] = 73; out[o + 4] = 78;
    out[o + 5] = 86; out[o + 6] = 65; out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68;
    out[o + 10] = 10; o += 11; start = end + 1; continue;
  }
  const c0 = buf[i] & 223; i++;
  while (i < end && buf[i] === 32) i++;
  const v1 = i < end ? tbl[buf[i]] : -1;
  if (v1 < 10) {
    out[o] = 88; out[o + 1] = 88; out[o + 2] = 32; out[o + 3] = 73; out[o + 4] = 78;
    out[o + 5] = 86; out[o + 6] = 65; out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68;
    out[o + 10] = 10; o += 11; start = end + 1; continue;
  }
  const c1 = buf[i] & 223; i++;
  while (i < end && buf[i] === 32) i++;
  const v2 = i < end ? tbl[buf[i]] : -1; i++;
  while (i < end && buf[i] === 32) i++;
  const v3 = i < end ? tbl[buf[i]] : -1; i++;

  let pos = 4, r = 0;
  let bad = v2 < 0 || v2 > 9 || v3 < 0 || v3 > 9;
  if (!bad) for (; i < end; i++) {
    const v = tbl[buf[i]];
    if (v >= 0) {
      r = (v < 10 ? r * 10 + v : r * 100 + v) % 97;
      if (++pos > 34) { bad = true; break; }
    } else if (v !== -2) { bad = true; break; }
  }

  const a = (v0 * 100 + v1) * 100 + v2 * 10 + v3;
  out[o] = c0; out[o + 1] = c1; out[o + 2] = 32;
  if (!bad && pos >= 15 && (r * 27 + a) % 97 === 1) {
    out[o + 3] = 86; out[o + 4] = 65; out[o + 5] = 76; out[o + 6] = 73; out[o + 7] = 68;
    out[o + 8] = 10; o += 9;
  } else {
    out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65; out[o + 7] = 76;
    out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10; o += 11;
  }
  start = end + 1;
}

if (outPath) {
  try {
    writeFileSync(outPath, out.subarray(0, o));
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    mkdirSync(outPath.slice(0, outPath.lastIndexOf('/')), { recursive: true });
    writeFileSync(outPath, out.subarray(0, o));
  }
} else {
  writeFileSync(1, out.subarray(0, o));
}
