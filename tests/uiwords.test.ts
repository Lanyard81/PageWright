import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** The product says "page", not "frame" or "screen", in anything a person reads. */
const ROOTS = [
  'src/app',
  'src/canvas',
  'src/templates',
  'src/kits',
  'src/store',
  'src/persistence',
  'src/export',
];
const SKIP = /paletteItems|generated|catalogue|icons\.generated|styles|shell|\.css$/;
const OK =
  /full[- ]?screen|screen reader|screen size|screens and up|screens up|screen up|large screens|small screens|to the screen|home screen/i;

function* files(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* files(p);
    else if (/\.tsx?$/.test(name) && !SKIP.test(p)) yield p;
  }
}

describe('words in what people read', () => {
  it('has no "frame" or "screen" in user-facing strings', () => {
    const literal = /(['"`])((?:\\.|(?!\1)[^\\\n])*)\1/g;
    const bad: string[] = [];
    for (const root of ROOTS)
      for (const file of files(root))
        readFileSync(file, 'utf8')
          .split('\n')
          .forEach((line, i) => {
            if (/^\s*(\/\/|\*|\/\*|import)/.test(line)) return;
            for (const m of line.matchAll(literal)) {
              const text = m[2]!.replace(/\$\{[^}]*\}/g, '');
              if (!/ /.test(text) || (/^[a-z-]+( [a-z-]+)*$/.test(text) && /--|__/.test(text)))
                continue;
              if (/\b(frames?|screens?)\b/i.test(text) && !OK.test(text))
                bad.push(`${file}:${i + 1}: ${text.slice(0, 70)}`);
            }
          });
    expect(bad).toEqual([]);
  });
});
