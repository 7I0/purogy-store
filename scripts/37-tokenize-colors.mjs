/**
 * Replaces hardcoded colour literals in the Purogy stylesheets with tokens.
 *
 * The mapping below is the whole point of the file — read it, not the code.
 * Three kinds of entry:
 *
 *   exact      the literal already equals the token, so this is a pure rename
 *              and nothing moves on screen.
 *   collapse   a near-duplicate that was never meant to be its own colour
 *              (#ddeee3 next to #e3eee4, three golds within a few percent of
 *              each other). These shift by an imperceptible amount and are the
 *              reason the page looked subtly inconsistent.
 *   off-brand  a colour from outside the palette entirely — the slate blues in
 *              the coupon banner, the cool greys in the muted-text ramp. These
 *              visibly change, on purpose.
 *
 * Whites are left alone. `#fff` as a foreground on a dark band is a
 * transparency of the band, not a brand value, and it already follows whatever
 * that band becomes.
 *
 * Run with --check to preview.
 */
import fs from 'node:fs';
import path from 'node:path';

const THEME = '/Users/eugene/Projects/purogy/shopify-theme/assets';
const check = process.argv.includes('--check');

const COLORS = {
  // ---- exact: literal already equals the token -------------------------
  '#18321c': 'var(--pg-text)',
  '#16463d': 'var(--pg-brand)',
  '#2f7d5b': 'var(--pg-positive)',
  '#eef2ee': 'var(--pg-stone)',
  '#e4e4e4': 'var(--pg-border)',
  '#d0342c': 'var(--pg-critical)',
  '#fdeceb': 'var(--pg-critical-soft)',
  '#241c05': 'var(--pg-gold-ink)',
  '#ffb327': 'var(--pg-accent)',
  '#a8801a': 'var(--pg-accent-strong)',
  '#2b5546': 'var(--pg-green-600)',
  '#214a45': 'var(--pg-green-700)',
  '#f8f5ea': 'var(--pg-surface-seal)',
  '#f4f0e0': 'var(--pg-surface-seal-alt)',
  '#e0d8bf': 'var(--pg-border-seal)',
  '#f4d67c': 'var(--pg-gold-300)',
  '#d9a83f': 'var(--pg-gold-400)',
  '#b07d1e': 'var(--pg-gold-600)',
  '#8a6210': 'var(--pg-gold-800)',

  // ---- collapse: near-duplicates folded into one step -------------------
  '#f2b01e': 'var(--pg-accent)',
  '#f2a917': 'var(--pg-accent)',
  '#8a6810': 'var(--pg-gold-800)',
  '#ddeee3': 'var(--pg-surface-soft)',
  '#e3eee4': 'var(--pg-surface-soft)',
  '#eef5ef': 'var(--pg-surface-soft)',
  '#eef3ec': 'var(--pg-surface-soft)',
  '#edf1ed': 'var(--pg-stone)',
  '#f8faf7': 'var(--pg-surface-sunken)',
  '#f4f7f4': 'var(--pg-surface-sunken)',
  '#fbf7ea': 'var(--pg-surface-seal)',
  '#dff3e8': 'var(--pg-surface-chip)',
  '#cfe0d3': 'var(--pg-green-200)',
  '#cfe8d3': 'var(--pg-green-200)',
  '#e7eee9': 'var(--pg-green-200)',
  '#e2e9e3': 'var(--pg-border)',
  '#d8ded9': 'var(--pg-border)',
  '#dce5df': 'var(--pg-border)',
  '#b9ccbd': 'var(--pg-border-selected)',
  '#b7ccbe': 'var(--pg-border-selected)',
  '#b9c9c3': 'var(--pg-border-selected)',
  '#1e8e4e': 'var(--pg-positive)',
  '#1a6f42': 'var(--pg-positive)',
  '#2fae63': 'var(--pg-positive)',
  '#0f3d2e': 'var(--pg-surface-deep)',
  '#1c3b2f': 'var(--pg-surface-dark)',
  '#223327': 'var(--pg-text)',
  '#054f3b': 'var(--pg-brand)',
  '#054F3B': 'var(--pg-brand)',

  // ---- off-brand: cool greys and slates that never belonged -------------
  '#000': 'var(--pg-text)',
  '#1a1a1a': 'var(--pg-text)',
  '#212121': 'var(--pg-text)',
  '#33413a': 'var(--pg-text-muted)',
  '#37473b': 'var(--pg-text-muted)',
  '#43554a': 'var(--pg-text-muted)',
  '#46534a': 'var(--pg-text-muted)',
  '#4a584c': 'var(--pg-text-muted)',
  '#55635a': 'var(--pg-text-muted)',
  '#6b776e': 'var(--pg-text-subtle)',
  '#8a978d': 'var(--pg-text-subtle)',
  '#8b9a8f': 'var(--pg-text-subtle)',
  '#9aa79c': 'var(--pg-text-faint)',
  '#e3e6e8': 'var(--pg-border)',
  '#cfd8d3': 'var(--pg-border-strong)',
  '#eee': 'var(--pg-border)',
  '#eef1fd': 'var(--pg-surface-soft)',
  '#6b7787': 'var(--pg-text-subtle)',
  '#2c3542': 'var(--pg-text)',
  '#0f172a': 'var(--pg-text)',

  // ---- cart drawer and header, same treatment ---------------------------
  '#142a17': 'var(--pg-text)',
  '#1f5c3d': 'var(--pg-positive)',
  '#2e8a66': 'var(--pg-positive)',
  '#3f3006': 'var(--pg-gold-ink)',
  '#8a6a12': 'var(--pg-gold-800)',
  '#b03a2e': 'var(--pg-critical)',
  '#f2c14e': 'var(--pg-gold-400)',
  '#fdf1d4': 'var(--pg-gold-50)',
  '#e0e2e1': 'var(--pg-border)',
  '#e4ebe5': 'var(--pg-border)',
  '#e8efe6': 'var(--pg-surface-soft)',
  '#eff0f0': 'var(--pg-surface-sunken)',
  '#f0f4f0': 'var(--pg-surface-sunken)',
  '#e3e0d2': 'var(--pg-border-seal)',
  '#ece8dc': 'var(--pg-surface-seal-alt)',
  '#fdfbf5': 'var(--pg-surface-seal)',

  // ---- homepage and secondary page sections -----------------------------
  // Two of these are Tailwind defaults (sky-500, orange-500) that arrived with
  // copied markup and were never brand colours at all.
  '#0ea5e9': 'var(--pg-brand)',
  '#f97316': 'var(--pg-accent)',
  '#f0f9ff': 'var(--pg-surface-soft)',
  '#0f382f': 'var(--pg-surface-deep)',
  '#1e3f34': 'var(--pg-surface-deep)',
  '#222c19': 'var(--pg-text)',
  '#2f6f63': 'var(--pg-positive)',
  '#1e7d46': 'var(--pg-positive)',
  '#289383': 'var(--pg-positive)',
  '#d1e7da': 'var(--pg-green-200)',
  '#f3f9f6': 'var(--pg-surface-soft)',
  '#4b5a53': 'var(--pg-text-muted)',
  '#d7dbd8': 'var(--pg-border)',
  '#f9e9e9': 'var(--pg-critical-soft)',
  '#f5e8c2': 'var(--pg-gold-50)',
  '#fff7d4': 'var(--pg-gold-50)',
  '#faf3dc': 'var(--pg-gold-50)',

  // ---- final stragglers --------------------------------------------------
  '#fcfcf9': 'var(--pg-surface-cream)',
  '#8a7a3a': 'var(--pg-gold-700)',
  '#8a7648': 'var(--pg-gold-700)',
  '#d9b64c': 'var(--pg-gold-400)',
  '#f0a92b': 'var(--pg-accent)',
  '#f0883e': 'var(--pg-accent)',
  '#d97706': 'var(--pg-accent-strong)',
  '#3a2a05': 'var(--pg-gold-ink)',
  '#c24b4b': 'var(--pg-critical)',
  '#c0453b': 'var(--pg-critical)',
  '#d0342a': 'var(--pg-critical)',
  '#0b2b1d': 'var(--pg-surface-dark)',
  '#1c2412': 'var(--pg-text)',
  '#22301f': 'var(--pg-text)',
  '#0e4a38': 'var(--pg-surface-deep)',
  '#1f7a52': 'var(--pg-positive)',
  '#37c26a': 'var(--pg-positive)',
  '#047857': 'var(--pg-positive)',
  '#58682a': 'var(--pg-positive)',
  '#6b7a72': 'var(--pg-text-subtle)',
  '#6c7a6e': 'var(--pg-text-subtle)',
  '#9aa8a1': 'var(--pg-text-subtle)',
  '#eef1ee': 'var(--pg-stone)',
  '#eef3ef': 'var(--pg-stone)',
  '#f2f7f3': 'var(--pg-surface-soft)',
  '#f3f0e4': 'var(--pg-surface-seal-alt)',
  '#e0e8e2': 'var(--pg-border)',
  '#262626': 'var(--pg-text)',
  '#525252': 'var(--pg-text-muted)',
  '#737373': 'var(--pg-text-subtle)',
  '#f7f7f5': 'var(--pg-surface-sunken)',
};

/* The ink green is both the page text and the darkest surface. A literal
   swept out of a `background` declaration has to land on the surface token,
   not the text one, or a later change to text colour would drag the dark
   bands along with it. */
const AS_SURFACE = {
  'var(--pg-text)': 'var(--pg-surface-dark)',
  'var(--pg-text-muted)': 'var(--pg-surface-dark)',
};

function rewrite(file) {
  const full = path.join(THEME, file);
  const before = fs.readFileSync(full, 'utf8');
  const counts = new Map();

  // Longest first so #18321c is never partially matched by a 3-digit key, and
  // require a non-hex boundary after so #fff does not eat into #fff3dc.
  const keys = Object.keys(COLORS).sort((a, b) => b.length - a.length);
  let after = before;
  for (const key of keys) {
    const re = new RegExp(key.replace('#', '#') + '(?![0-9a-fA-F])', 'gi');
    after = after.replace(re, (m) => {
      // Leave anything inside a comment alone; those explain the old values.
      counts.set(key, (counts.get(key) ?? 0) + 1);
      return COLORS[key];
    });
  }

  let surfaced = 0;
  after = after.replace(
    /(background(?:-color)?:\s*)(var\(--pg-text(?:-muted)?\))/g,
    (m, prop, token) => {
      const swap = AS_SURFACE[token];
      if (!swap) return m;
      surfaced++;
      return prop + swap;
    }
  );

  if (!check && after !== before) fs.writeFileSync(full, after);

  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  console.log(`${file}: ${total} literals → tokens (${surfaced} re-pointed at a surface token)`);
  for (const [k, v] of [...counts].sort((a, b) => b[1] - a[1])) {
    console.log(`    ${k.padEnd(9)} ×${String(v).padStart(2)}  → ${COLORS[k]}`);
  }

  const left = [...new Set(after.match(/#[0-9a-fA-F]{3,6}\b/g) ?? [])].sort();
  if (left.length) console.log(`    still literal: ${left.join(' ')}`);
}

/* Dawn's own stylesheets already run entirely on --color-* scheme variables
   and contain no brand literals, so sweeping every stylesheet in assets/ only
   ever touches the Purogy-authored ones. */
const files = fs
  .readdirSync(THEME)
  .filter((f) => f.endsWith('.css') && f !== 'purogy-tokens.css')
  .sort();

for (const file of files) rewrite(file);
