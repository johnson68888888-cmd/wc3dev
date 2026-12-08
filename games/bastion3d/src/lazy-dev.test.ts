// Guards the production bundle: main.ts must load the dev gallery and self-test lazily, never statically.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const src = readFileSync(new URL('./main.ts', import.meta.url), 'utf8');

describe('main.ts dev-only modules', () => {
  it('has no static import of gallery, selftest or test-fixtures', () => {
    expect(src).not.toMatch(/from\s+['"]\.\/gallery\.ts['"]/);
    expect(src).not.toMatch(/from\s+['"]\.\/selftest\.ts['"]/);
    expect(src).not.toMatch(/test-fixtures/);
  });
  it('loads them through dynamic import', () => {
    expect(src).toContain("import('./gallery.ts')");
    expect(src).toContain("import('./selftest.ts')");
  });
});
