// Local checks: kit examples via env dirs (run from any cwd), edge cases
// via stdin, and a bulk timing run. Usage: node test.mjs <kit-dir>
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const kit = process.argv[2];
const main = join(here, 'main.ts');
let fails = 0;
const check = (name, got, want) => {
  const ok = got === want;
  if (!ok) fails++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : `\n got: ${JSON.stringify(got.slice(0, 200))}\n want: ${JSON.stringify(want.slice(0, 200))}`}`);
};

// Kit examples through MAKEFUN_INPUT_DIR / MAKEFUN_OUTPUT_DIR.
for (const id of ['ex1-brief', 'ex2-edges', 'p1-practice']) {
  const d = mkdtempSync(join(tmpdir(), 'iban-'));
  mkdirSync(join(d, 'in')); mkdirSync(join(d, 'out'));
  writeFileSync(join(d, 'in', id + '.in'), readFileSync(join(kit, 'examples/input', id + '.in')));
  const t = performance.now();
  execFileSync(process.execPath, [main], {
    cwd: '/tmp',
    env: { ...process.env, MAKEFUN_INPUT_DIR: join(d, 'in'), MAKEFUN_OUTPUT_DIR: join(d, 'out') },
  });
  const ms = performance.now() - t;
  check(`${id} (${ms.toFixed(1)}ms incl. node start)`,
    readFileSync(join(d, 'out', id + '.out'), 'utf8'),
    readFileSync(join(kit, 'examples/reference', id + '.out'), 'utf8'));
}

// Edge cases through stdin (no input dir env; /input absent locally).
const edges = [
  ['GB82 WEST 1234 5698 7654 32', 'GB VALID'],
  ['gb82west12345698765432', 'GB VALID'],          // lowercase, compact
  ['  GB82  WEST  1234 5698 7654 32  ', 'GB VALID'], // extra spaces
  ['GB82 WEST 1234 5698 7654 33', 'GB INVALID'],   // bad checksum
  ['DE89 3704 0044 0532 0130 01', 'DE INVALID'],
  ['DE89 3704 0044 0532 0130 00', 'DE VALID'],
  ['12345', 'XX INVALID'],
  ['', 'XX INVALID'],
  ['   ', 'XX INVALID'],
  ['G', 'XX INVALID'],
  ['GB', 'GB INVALID'],
  ['1B82WEST12345698765432', 'XX INVALID'],
  ['G[B82WEST12345698765432', 'XX INVALID'],       // '[' is not a letter
  ['g{b82west12345698765432', 'XX INVALID'],       // '{' must not uppercase to '['
  ['GB8A WEST 1234 5698 7654 32', 'GB INVALID'],   // letter in check digits
  ['GB82-WEST-1234-5698-7654-32', 'GB INVALID'],   // punctuation
  ['ÉB363604407884533003', 'XX INVALID'],          // non-ASCII first
  ['GI811427ü393U9019L7W', 'GI INVALID'],          // non-ASCII inside
  ['XX831234567890123456', 'XX VALID'],            // XX can be valid
  ['NO71Q1223811277', 'NO VALID'],                 // exactly 15
  ['AZ17206969X829', 'AZ INVALID'],                // 14, checksum passes
  ['AL273010411261D26162815820287B11031', 'AL INVALID'], // 35, checksum passes
];
const inp = edges.map((e) => e[0]).join('\n') + '\n';
const env = { ...process.env };
delete env.MAKEFUN_INPUT_DIR; delete env.MAKEFUN_OUTPUT_DIR;
check('edge cases (stdin)', execFileSync(process.execPath, [main], { cwd: '/tmp', env, input: inp }).toString(),
  edges.map((e) => e[1]).join('\n') + '\n');

// Bulk timing: practice input x10 (~952k lines) via --input/--output.
const practice = readFileSync(join(kit, 'examples/input/p1-practice.in'));
const want = readFileSync(join(kit, 'examples/reference/p1-practice.out'), 'utf8');
const d = mkdtempSync(join(tmpdir(), 'iban-bulk-'));
writeFileSync(join(d, 'big.in'), Buffer.concat(Array(10).fill(practice)));
let best = Infinity;
for (let i = 0; i < 5; i++) {
  const t = performance.now();
  execFileSync(process.execPath, [main, '--input', join(d, 'big.in'), '--output', join(d, 'big.out')], { cwd: '/tmp' });
  best = Math.min(best, performance.now() - t);
}
check(`bulk x10 correct, best ${best.toFixed(1)}ms incl. node start`,
  readFileSync(join(d, 'big.out'), 'utf8'), want.repeat(10));

console.log(fails ? `${fails} FAILURES` : 'ALL PASS');
process.exit(fails ? 1 : 0);
