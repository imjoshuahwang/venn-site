import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (f) => readFileSync(new URL(f, root), 'utf8');

test('account pill shrinks to a 44px circle inside a deck so it never covers a heading', () => {
  const src = read('src/layouts/Portal.astro');
  assert.match(src, /body:has\(\.deck\) \.topbar \.who/);
  assert.match(src, /data-initial=/);
  assert.match(read('src/components/portal/slides/Slide.astro'), /padding: calc\(env\(safe-area-inset-top\) \+ var\(--sp-64\)\)/);
});

test('Continue sticks to the bottom of the slide above the safe area', () => {
  const src = read('src/components/portal/slides/Slide.astro');
  assert.match(src, /\[data-next\][^}]*position: sticky/);
  assert.match(src, /\[data-next\][^}]*bottom: max\(var\(--sp-16\), env\(safe-area-inset-bottom\)\)/);
});

test('sticky ghost Continue is opaque so scrolled content never shows through', () => {
  assert.match(read('src/components/portal/slides/Slide.astro'), /\[data-next\]\.btn-ghost[^}]*background: var\(--white\)/);
});

test('ideas slide no longer asks to pick unselectable cards', () => {
  assert.ok(!/Pick the ones/.test(read('src/components/portal/GoalsSlide.astro')));
});

test('share buttons are full width, wide version is a ghost button, card image is centered', () => {
  const slide = read('src/components/portal/slides/Slide.astro');
  assert.match(slide, /\[data-share\] \.share-row[^}]*flex-direction: column/);
  assert.match(slide, /\[data-share\] \.share-row \.btn[^}]*width: 100%/);
  assert.match(slide, /\[data-share\] \.linklike[^}]*border-radius: var\(--r-pill\)/);
  assert.match(slide, /\[data-share\] > img[^}]*margin-inline: auto/);
  assert.match(read('src/components/portal/SharePill.astro'), /\.share \.pill[^}]*width: 100%/);
});

test('demo toggles are at least 44px tall', () => {
  const src = read('src/demo/demo.astro');
  assert.match(src, /label\{[^}]*min-height:44px/);
  assert.match(src, /input\[type=checkbox\],input\[type=radio\]\{[^}]*width:24px/);
});
