// Tiny wrapper around the Shopify Admin GraphQL API.
// Reads creds from .env, exchanges client_credentials for an offline token,
// caches it in memory for the process lifetime.

import 'node:process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');

function loadEnv() {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return;
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  for (const line of lines) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
loadEnv();

const SHOP = process.env.SHOPIFY_MYSHOPIFY_DOMAIN;
const CLIENT_ID = process.env.SHOPIFY_CLIENT_ID;
const CLIENT_SECRET = process.env.SHOPIFY_CLIENT_SECRET;
const VERSION = process.env.SHOPIFY_API_VERSION || '2026-01';

if (!SHOP || !CLIENT_ID || !CLIENT_SECRET) {
  console.error('Missing SHOPIFY_MYSHOPIFY_DOMAIN / SHOPIFY_CLIENT_ID / SHOPIFY_CLIENT_SECRET in .env');
  process.exit(1);
}

let cachedToken = null;
let cachedExpiry = 0;

export async function getToken() {
  if (cachedToken && Date.now() < cachedExpiry - 60_000) return cachedToken;
  const body = new URLSearchParams({
    client_id: CLIENT_ID,
    client_secret: CLIENT_SECRET,
    grant_type: 'client_credentials',
  });
  const res = await fetch(`https://${SHOP}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const text = await res.text();
  if (!res.ok) {
    if (text.includes('app_not_installed')) {
      throw new Error(
        'Shopify says app_not_installed. Install your Dev Dashboard app on the store first:\n' +
          '  Dev Dashboard -> your app -> Home -> Install app -> select purogy.co'
      );
    }
    throw new Error(`Token exchange failed (${res.status}): ${text.slice(0, 200)}`);
  }
  const data = JSON.parse(text);
  cachedToken = data.access_token;
  cachedExpiry = Date.now() + (data.expires_in || 86400) * 1000;
  return cachedToken;
}

export async function gql(query, variables = {}) {
  const token = await getToken();
  const res = await fetch(`https://${SHOP}/admin/api/${VERSION}/graphql.json`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': token,
    },
    body: JSON.stringify({ query, variables }),
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { throw new Error(`Non-JSON response: ${text.slice(0, 200)}`); }
  if (data.errors) {
    throw new Error(`GraphQL errors: ${JSON.stringify(data.errors)}`);
  }
  if (data.data) {
    const userErrors = collectUserErrors(data.data);
    if (userErrors.length) {
      throw new Error(`User errors: ${JSON.stringify(userErrors, null, 2)}`);
    }
  }
  return data.data;
}

function collectUserErrors(obj) {
  const out = [];
  if (!obj || typeof obj !== 'object') return out;
  for (const [k, v] of Object.entries(obj)) {
    if (k === 'userErrors' && Array.isArray(v) && v.length) out.push(...v);
    else if (v && typeof v === 'object') out.push(...collectUserErrors(v));
  }
  return out;
}

export const SHOP_DOMAIN = SHOP;
export const API_VERSION = VERSION;
