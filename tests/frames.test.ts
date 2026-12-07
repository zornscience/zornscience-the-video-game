// Every sprite frame has one name. pack.ts spreads each generated frame table
// (sharedpack.ts, challengepack.ts, ...) into one FRAMES object, so a name used
// twice is not an error: the later table silently wins and the other art is
// drawn in its place. Read the tables as text so a clash fails here first.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '..', 'src');
const ENTRY = /^\s*'?([\w-]+)'?:\s*\['\w+',\s*\d/gm;

function names(file: string): string[] {
  return [...readFileSync(join(SRC, file), 'utf8').matchAll(ENTRY)].map((m) => m[1]!);
}

describe('sprite frame names', () => {
  const files = ['pack.ts', ...readdirSync(SRC).filter((f) => /^\w+pack\.ts$/.test(f) && f !== 'pack.ts')];

  it('reads every frame table', () => {
    for (const f of files) expect(names(f).length, f).toBeGreaterThan(0);
  });

  it('no name is used by two frames, in one table or across tables', () => {
    const seen = new Map<string, string>();
    const clashes: string[] = [];
    for (const f of files) {
      for (const n of names(f)) {
        const before = seen.get(n);
        if (before) clashes.push(`${n} (${before} and ${f})`);
        else seen.set(n, f);
      }
    }
    expect(clashes).toEqual([]);
  });
});
