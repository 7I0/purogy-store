// Exercise the free-gift discount against the live cart with a throwaway
// session, so we know the checkout maths hold before trusting the storefront JS.
//   node scripts/15-verify-gift-discount.mjs
const SHOP = 'https://purogy.co';

const BUY_ONE = 46967883923510;
const BUY_2 = 46967883956278;
const BUY_3 = 46967883989046;
const JAR = 47001654984758;
const GUIDE = 47001655017526;

const NAMES = {
  [BUY_ONE]: 'Buy One',
  [BUY_2]: 'Buy 2 tier',
  [BUY_3]: 'Buy 3 tier',
  [JAR]: 'Jar',
  [GUIDE]: 'Guide',
};

let cookie = '';

async function call(path, options = {}) {
  const res = await fetch(SHOP + path, {
    ...options,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 purogy-qa',
      ...(cookie ? { Cookie: cookie } : {}),
      ...(options.headers || {}),
    },
    redirect: 'manual',
  });
  const set = res.headers.getSetCookie?.() || [];
  for (const c of set) {
    const pair = c.split(';')[0];
    const name = pair.split('=')[0];
    const rest = cookie
      .split('; ')
      .filter((x) => x && x.split('=')[0] !== name)
      .join('; ');
    cookie = rest ? rest + '; ' + pair : pair;
  }
  const text = await res.text();
  try {
    return { status: res.status, body: JSON.parse(text) };
  } catch {
    return { status: res.status, body: null, raw: text.slice(0, 120) };
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Clearing by variant id leaves anything Shopify split onto its own line (a
// selling plan, say) behind, which quietly poisoned later scenarios.
async function reset() {
  await call('/cart/clear.js', { method: 'POST', body: '{}' });
  await sleep(700);
}

async function addItems(items) {
  await call('/cart/add.js', { method: 'POST', body: JSON.stringify({ items }) });
  await sleep(700);
}

async function report(label) {
  const { body } = await call('/cart.js');
  if (!body) return console.log(`${label}: could not read cart`);
  const lines = body.items.map((i) => {
    const name = NAMES[i.variant_id] || i.title;
    const free = i.line_price === 0 && i.original_line_price > 0;
    return `${name} x${i.quantity} $${(i.line_price / 100).toFixed(2)}` +
      (free ? ` (was $${(i.original_line_price / 100).toFixed(2)} — FREE)` : '');
  });
  console.log(`${label}\n    ${lines.join('\n    ')}\n    total $${(body.total_price / 100).toFixed(2)}\n`);
}

// Gifts are chosen by packs *paid for*, matching the tier names and the
// storefront rule in assets/purogy-gift-cart.js.
const PAID_PACKS = { [BUY_ONE]: 1, [BUY_2]: 2, [BUY_3]: 3 };

function expectedGifts(items) {
  const packs = items.reduce((n, i) => n + (PAID_PACKS[i.id] || 0) * i.quantity, 0);
  const gifts = [];
  if (packs >= 2) gifts.push({ id: JAR, quantity: 1 });
  if (packs >= 3) gifts.push({ id: GUIDE, quantity: 1 });
  return { packs, gifts };
}

const SCENARIOS = [
  { label: 'A. one single pack', items: [{ id: BUY_ONE, quantity: 1 }] },
  { label: 'B. two loose single packs', items: [{ id: BUY_ONE, quantity: 2 }] },
  { label: 'C. three loose single packs', items: [{ id: BUY_ONE, quantity: 3 }] },
  { label: 'D. Buy 2 tier', items: [{ id: BUY_2, quantity: 1 }] },
  { label: 'E. Buy 3 tier', items: [{ id: BUY_3, quantity: 1 }] },
  { label: 'F. Buy 2 tier + an extra single pack', items: [{ id: BUY_2, quantity: 1 }, { id: BUY_ONE, quantity: 1 }] },
];

for (const s of SCENARIOS) {
  await reset();
  const { packs, gifts } = expectedGifts(s.items);
  await addItems(s.items.concat(gifts));
  await report(`${s.label}  [${packs} paid packs -> ${gifts.length} gift(s)]`);
}

await reset();
console.log('cart reset');
