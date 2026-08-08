/**
 * Replays a real past order at the CAPI worker with a valid Shopify signature.
 *
 * This exercises the whole chain the way Shopify will — HMAC verification,
 * order-shape parsing, PII hashing, the Meta round trip — without waiting for
 * someone to place an order. Point META_TEST_EVENT_CODE at a Test Events code
 * first so the replay never reaches ad optimisation.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getToken } from './lib/shopify.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

for (const line of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
}

const SHOP = process.env.SHOPIFY_MYSHOPIFY_DOMAIN;
const SECRET = process.env.SHOPIFY_CLIENT_SECRET;
const VERSION = process.env.SHOPIFY_API_VERSION || '2026-01';
const WORKER = 'https://purogy-meta-capi.purogy.workers.dev';

const token = await getToken();
const orders = await fetch(
  `https://${SHOP}/admin/api/${VERSION}/orders.json?status=any&limit=1`,
  { headers: { 'X-Shopify-Access-Token': token } }
).then((r) => r.json());

const order = orders.orders?.[0];
if (!order) {
  console.error('no orders to replay');
  process.exit(1);
}

console.log('replaying order', order.name, order.id, order.total_price, order.currency);
console.log('  email present:', Boolean(order.email || order.contact_email));
console.log('  shipping addr:', Boolean(order.shipping_address));
console.log('  client details:', Boolean(order.client_details?.browser_ip));
console.log('  _fbp attribute:', Boolean((order.note_attributes || []).find((a) => a.name === '_fbp')));

const raw = JSON.stringify(order);
const hmac = crypto.createHmac('sha256', SECRET).update(raw, 'utf8').digest('base64');

const res = await fetch(WORKER, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-Shopify-Hmac-Sha256': hmac,
    'X-Shopify-Topic': 'orders/paid',
    'X-Shopify-Shop-Domain': SHOP,
  },
  body: raw,
});

console.log('\nworker response:', res.status, await res.text());

// Same body, deliberately wrong signature: the worker must reject it.
const bad = await fetch(WORKER, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-Shopify-Hmac-Sha256': 'bogus' },
  body: raw,
});
console.log('bad-signature response:', bad.status, await bad.text(), '(expect 401)');
