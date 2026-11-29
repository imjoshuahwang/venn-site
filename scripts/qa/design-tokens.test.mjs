import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (f) => readFileSync(new URL(f, root), 'utf8');
const tokens = read('src/styles/tokens.css');
const shared = ['src/styles/base.css', 'src/styles/global.css'].map((f) => [f, read(f)]);

const want = ['--sp-96', '--fs-body', '--fs-lead', '--fs-h3', '--fs-h2', '--fs-h1', '--lh-body', '--lh-h', '--lh-h1', '--measure',
  '--tap-min', '--btn-h', '--btn-px', '--btn-h-sm', '--btn-px-sm', '--btn-gap', '--wrap', '--wrap-narrow', '--section-y', '--block-gap', '--stack-gap'];

test('tokens.css defines the spec tokens', () => {
  for (const t of want) assert.match(tokens, new RegExp(`${t}:`), t);
  assert.match(tokens, /--tap-min:\s*44px/);
  assert.match(tokens, /--btn-h:\s*48px/);
  assert.match(tokens, /--btn-h-sm:\s*44px/);
  assert.match(tokens, /--measure:\s*65ch/);
});

test('both layouts import tokens.css', () => {
  for (const l of ['src/layouts/Base.astro', 'src/layouts/Portal.astro']) assert.match(read(l), /styles\/tokens\.css/, l);
});

// clamp(min, a + b vw, max) evaluated at a viewport width
const at = (name, vw) => {
  const m = tokens.match(new RegExp(`${name}:\\s*clamp\\(([\\d.]+)px,\\s*([\\d.]+)px\\s*\\+\\s*([\\d.]+)vw,\\s*([\\d.]+)px\\)`));
  assert.ok(m, name);
  const [, lo, a, b, hi] = m.map(Number);
  return Math.min(hi, Math.max(lo, a + (b * vw) / 100));
};
test('type targets at 390 and 1440 (within 1px)', () => {
  const targets = { '--fs-body': [16, 18], '--fs-lead': [18, 22], '--fs-h3': [20, 26], '--fs-h2': [28, 44], '--fs-h1': [36, 72] };
  for (const [n, [s, l]] of Object.entries(targets)) {
    assert.ok(Math.abs(at(n, 390) - s) <= 1, `${n}@390=${at(n, 390)}`);
    assert.ok(Math.abs(at(n, 1440) - l) <= 1, `${n}@1440=${at(n, 1440)}`);
  }
});

test('shared css has no ad-hoc px for type, spacing or button sizes', () => {
  const bad = [];
  for (const [f, src] of shared) {
    const css = src.replaceAll(/\/\*[\s\S]*?\*\//g, '').replace(/:root\s*{[^}]*}/, '');
    for (const m of css.matchAll(/(^|[;{\s])(font-size|min-height|min-width|padding[a-z-]*|margin[a-z-]*|gap)\s*:\s*([^;}]+)/g)) {
      const v = m[3].replaceAll(/var\([^)]*\)|env\([^)]*\)/g, '');
      const px = [...v.matchAll(/(-?\d*\.?\d+)px/g)].map((x) => Number(x[1]));
      // logo image heights are not spacing, so height is left out; allow hairlines and the 2px progress bar; everything else must be a token
      if (px.some((n) => n > 2)) bad.push(`${f} ${m[2]}: ${m[3].trim()}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('no tappable below 44px in shared css', () => {
  const all = shared.map(([, s]) => s).join('\n');
  assert.match(all, /\.btn[^{]*{[^}]*min-height:\s*var\(--btn-h\)/);
  assert.match(all, /\.btn-sm[^{]*{[^}]*min-height:\s*var\(--btn-h-sm\)/);
  assert.match(tokens, /--btn-h-sm:\s*44px/);
  for (const m of all.matchAll(/min-height:\s*(\d+)px/g)) assert.ok(Number(m[1]) >= 44, m[0]);
});
