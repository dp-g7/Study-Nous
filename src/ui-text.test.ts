import { readFileSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cleanUiText, cleanUiTextTree } from './ui-text';

describe('UI text cleanup', () => {
  it('repairs known encoding damage and replacement characters', () => {
    const damaged = `We${String.fromCharCode(0x039e, 0x00b2, 0x03b2, 0x201a, 0x00ac, 0x03b2, 0x201e, 0x0386)}ll fit${String.fromCharCode(0x03b2, 0x20ac, 0x201d)}without cramming${String.fromCharCode(0x03b2, 0x20ac, 0x2026)} ${String.fromCharCode(0xfffd)}`;

    expect(cleanUiText(damaged)).toBe("We'll fit - without cramming...");
  });

  it('cleans nested API data while preserving ordinary non-Latin text', () => {
    const greekText = String.fromCodePoint(0x039a, 0x03b1, 0x03bb, 0x03b7, 0x03bc, 0x03ad, 0x03c1, 0x03b1);
    const clean = cleanUiTextTree({ title: `Building your quiz${String.fromCharCode(0x03b2, 0x20ac, 0x2026)}`, note: greekText });

    expect(clean).toEqual({ title: 'Building your quiz...', note: greekText });
  });

  it('keeps app source free of stray Greek and replacement glyphs', () => {
    const roots = ['src', 'api', 'public', 'shared'];
    const extensions = new Set(['.ts', '.tsx', '.js', '.jsx', '.css', '.html', '.json']);
    const forbidden = /[\u0370-\u03ff\u1f00-\u1fff\u007f-\u009f\ufffd]/u;
    const visit = (directory: string): string[] => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) return visit(path);
      if (!extensions.has(extname(entry.name))) return [];
      return forbidden.test(readFileSync(path, 'utf8')) ? [path] : [];
    });

    const rootFiles = ['index.html', 'neon.ts', 'vite.config.ts'];
    const offenders = [...roots.flatMap(visit), ...rootFiles.filter((path) => {
      const source = readFileSync(path, 'utf8');
      return forbidden.test(source);
    })];

    expect(offenders).toEqual([]);
  });

  it('removes unrecognized C1 control characters from dynamic text', () => {
    expect(cleanUiText(`Ready${String.fromCharCode(0x0081, 0x009f)} now`)).toBe('Ready now');
  });
});
