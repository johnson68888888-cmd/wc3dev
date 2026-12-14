// Guards the production bundle & fast launcher boot: dev modules and the 3D engine load lazily, never statically,
// and index.html stays free of render-blocking external font stylesheets.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const src = readFileSync(new URL('./main.ts', import.meta.url), 'utf8');
const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

describe('main.ts lazy boot boundaries', () => {
  it('has no static import of gallery, selftest, test-fixtures or the 3D engine/render modules', () => {
    expect(src).not.toMatch(/from\s+['"][./]*(dev\/)?gallery\.ts['"]/);
    expect(src).not.toMatch(/from\s+['"][./]*(dev\/)?selftest\.ts['"]/);
    expect(src).not.toMatch(/from\s+['"][./]*engine\.ts['"]/);
    expect(src).not.toMatch(/from\s+['"][./]*(render\/)?render\.ts['"]/);
    expect(src).not.toMatch(/from\s+['"]@wc3dev\/render['"]/);
    expect(src).not.toMatch(/test-fixtures/);
  });
  it('loads dev modules and the 3D engine through dynamic import', () => {
    expect(src).toContain("import('./engine.ts')");
    expect(src).toContain("import('../dev/gallery.ts')");
    expect(src).toContain("import('../dev/selftest.ts')");
  });
  it('avoids render-blocking external font requests in index.html', () => {
    expect(html).not.toContain('fonts.googleapis.com');
  });
});
