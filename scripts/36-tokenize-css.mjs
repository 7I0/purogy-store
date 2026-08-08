/**
 * Rewrites literal font sizes and corner radii in the Purogy stylesheets to
 * the shared tokens in assets/purogy-tokens.css.
 *
 * Done as a script rather than by hand because the substitutions are purely
 * mechanical and there are a few hundred of them — but the mapping below is
 * the reviewable part, and every value that is not in it is deliberately left
 * alone. Glyph sizes (the +/- in the FAQ toggle, the tick and cross in the
 * comparison table) are sized to their character rather than to the type
 * scale, so forcing them onto it would misalign them.
 *
 * Near-duplicates collapse: 15/15.5 and 14/14.5 were the same intent typed
 * twice, 19 rounds to 20 and 17 to 18. Radii collapse 12/14/15 to one step,
 * which is imperceptible at these corner sizes.
 *
 * Run with --check to see what would change without writing.
 */
import fs from 'node:fs';
import path from 'node:path';

const THEME = '/Users/eugene/Projects/purogy/shopify-theme/assets';
const check = process.argv.includes('--check');

const FONT_SIZE = {
  '9px': 'var(--pg-text-3xs)',
  '9.5px': 'var(--pg-text-3xs)',
  '10px': 'var(--pg-text-3xs)',
  '10.5px': 'var(--pg-text-3xs)',
  '11px': 'var(--pg-text-2xs)',
  '11.5px': 'var(--pg-text-2xs)',
  '12px': 'var(--pg-text-xs)',
  '12.5px': 'var(--pg-text-xs)',
  '13px': 'var(--pg-text-sm)',
  '13.5px': 'var(--pg-text-sm)',
  '14px': 'var(--pg-text-md)',
  '14.5px': 'var(--pg-text-md)',
  '15px': 'var(--pg-text-base)',
  '15.5px': 'var(--pg-text-base)',
  '16px': 'var(--pg-text-lg)',
  '17px': 'var(--pg-text-xl)',
  '18px': 'var(--pg-text-xl)',
  '19px': 'var(--pg-text-2xl)',
  '20px': 'var(--pg-text-2xl)',
  'clamp(38px, 5vw, 54px)': 'var(--pg-display)',
  'clamp(30px, 4vw, 42px)': 'var(--pg-title-lg)',
  'clamp(28px, 4vw, 42px)': 'var(--pg-title-lg)',
  'clamp(26px, 3.6vw, 40px)': 'var(--pg-title-lg)',
  'clamp(26px, 3.6vw, 36px)': 'var(--pg-title-md)',
  'clamp(24px, 3.4vw, 36px)': 'var(--pg-title-md)',
  'clamp(26px, 2.6vw, 32px)': 'var(--pg-title-md)',
  'clamp(28px, 3.8vw, 40px)': 'var(--pg-title-lg)',
  'clamp(24px, 3.2vw, 34px)': 'var(--pg-title-md)',
  'clamp(24px, 3vw, 34px)': 'var(--pg-title-md)',
  'clamp(24px, 2.2vw, 27px)': 'var(--pg-title-sm)',
  '20px !important': 'var(--pg-text-2xl) !important',
};

const RADIUS = {
  '5px': 'var(--pg-radius-xs)',
  '6px': 'var(--pg-radius-xs)',
  '8px': 'var(--pg-radius-sm)',
  '10px': 'var(--pg-radius-md)',
  '11px': 'var(--pg-radius-md)',
  '12px': 'var(--pg-radius-lg)',
  '13px': 'var(--pg-radius-lg)',
  '14px': 'var(--pg-radius-lg)',
  '15px': 'var(--pg-radius-lg)',
  '20px': 'var(--pg-radius-xl)',
  '999px': 'var(--pg-radius-pill)',
};

/** Sizes deliberately excluded — see the header note about glyphs. */
const GLYPH_SIZES = new Set(['21px', '22px', '28px']);

function rewrite(file) {
  const full = path.join(THEME, file);
  const before = fs.readFileSync(full, 'utf8');
  const hits = { font: 0, radius: 0, skipped: [] };

  let after = before.replace(/font-size:\s*([^;]+);/g, (m, raw) => {
    const value = raw.trim();
    if (value.startsWith('var(')) return m;
    if (GLYPH_SIZES.has(value)) {
      hits.skipped.push(value);
      return m;
    }
    const token = FONT_SIZE[value];
    if (!token) {
      hits.skipped.push(value);
      return m;
    }
    hits.font++;
    return `font-size: ${token};`;
  });

  // Single-value radii only. Shorthand like `12px 0 0 0` shapes a table corner
  // and is left to the component.
  after = after.replace(/border-radius:\s*([^;]+);/g, (m, raw) => {
    const value = raw.trim();
    if (value.startsWith('var(') || value.includes(' ') || value === '50%') return m;
    const token = RADIUS[value];
    if (!token) {
      hits.skipped.push(`radius ${value}`);
      return m;
    }
    hits.radius++;
    return `border-radius: ${token};`;
  });

  if (!check && after !== before) fs.writeFileSync(full, after);

  const skipped = [...new Set(hits.skipped)].sort();
  console.log(
    `${file}\n  font-size → token: ${hits.font}\n  radius → token: ${hits.radius}` +
      (skipped.length ? `\n  left alone: ${skipped.join(', ')}` : '')
  );
}

for (const file of ['purogy-holior.css', 'purogy-landing.css', 'section-sticky-atc.css', 'section-spec-facts.css']) {
  rewrite(file);
}
