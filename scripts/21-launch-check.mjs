// One command that answers "is this store safe to point paid traffic at".
//
// Every check here corresponds to something that was actually broken at some
// point during setup, so this is a regression net rather than a generic audit.
//
//   node scripts/21-launch-check.mjs

import { gql } from './lib/shopify.mjs';

const results = [];
function check(label, ok, detail) {
  results.push({ label, ok, detail });
  console.log((ok ? '  PASS  ' : '  FAIL  ') + label + (detail ? ' — ' + detail : ''));
}

const EXPECTED_PRICES = { 'Buy One': '39.99', 'Buy 2 Get 1 Free Gift': '79.98', 'Buy 3 Get 2 Free Gifts': '119.97' };

console.log('\nCURRENCY & MARKET');
const shop = await gql(`{
  shop { currencyCode }
  markets(first: 10) { nodes { name enabled primary
    currencySettings { baseCurrency { currencyCode manualRate } roundingEnabled }
    regions(first: 30) { nodes { ... on MarketRegionCountry { code } } } } }
}`);

const storeCurrency = shop.shop.currencyCode;
check('store currency is USD', storeCurrency === 'USD', 'currently ' + storeCurrency);

const primary = shop.markets.nodes.find((m) => m.primary);
const regions = primary ? primary.regions.nodes.map((r) => r.code).filter(Boolean) : [];
check('primary market includes US', regions.includes('US'), 'regions: ' + (regions.join(', ') || 'none'));
check('primary market enabled', !!primary && primary.enabled);

const base = primary && primary.currencySettings && primary.currencySettings.baseCurrency;
check('market presents USD', !!base && base.currencyCode === 'USD', base ? base.currencyCode : 'unset');
// Once the store itself is USD this rate stops mattering; it only has to be
// absent or 1 so nothing silently rescales the catalogue a second time.
check(
  'no price rescaling in effect',
  storeCurrency === 'USD' || (base && Number(base.manualRate) === 1),
  base ? 'manualRate ' + base.manualRate : ''
);

console.log('\nPRICING (what a shopper is actually charged)');
const live = await fetch('https://purogy.co/products/parasite-cleanse-complex.json?ts=' + Date.now())
  .then((r) => r.json())
  .catch(() => null);

if (!live) check('storefront price feed reachable', false, 'fetch blocked');
else
  for (const v of live.product.variants) {
    const want = EXPECTED_PRICES[v.title];
    if (!want) continue;
    check('"' + v.title + '" is $' + want, v.price === want, 'live $' + v.price);
  }

console.log('\nSHIPPING');
const ship = await gql(`{
  deliveryProfiles(first: 5) { nodes { profileLocationGroups { locationGroupZones(first: 20) { nodes {
    zone { name countries { code { countryCode } } }
    methodDefinitions(first: 10) { nodes { name active
      rateProvider { ... on DeliveryRateDefinition { price { amount } } }
      methodConditions { field } } } } } } } }
}`);

let usFree = null;
for (const p of ship.deliveryProfiles.nodes)
  for (const g of p.profileLocationGroups)
    for (const z of g.locationGroupZones.nodes) {
      if (!z.zone.countries.some((c) => c.code.countryCode === 'US')) continue;
      for (const m of z.methodDefinitions.nodes) {
        const amount = m.rateProvider && m.rateProvider.price ? Number(m.rateProvider.price.amount) : null;
        // The product page promises free shipping on every tier, so the free
        // rate has to be unconditional rather than gated on an order minimum.
        if (m.active && amount === 0 && m.methodConditions.length === 0) usFree = m.name;
      }
    }
check('US has unconditional free shipping', !!usFree, usFree || 'no $0 rate without conditions');

console.log('\nDISCOUNTS');
const disc = await gql(`{
  discountNodes(first: 50) { nodes { discount { __typename
    ... on DiscountAutomaticBasic { title status customerGets { value { ... on DiscountPercentage { percentage } } } }
    ... on DiscountCodeBasic { title status } } } }
}`);
const giftDiscount = disc.discountNodes.nodes
  .map((n) => n.discount)
  .find((d) => d && d.title && /free gifts/i.test(d.title));
check('gift discount active', !!giftDiscount && giftDiscount.status === 'ACTIVE', giftDiscount ? giftDiscount.status : 'missing');

console.log('\nTRACKING');
const html = await fetch('https://purogy.co/products/parasite-cleanse-complex?ts=' + Date.now())
  .then((r) => r.text())
  .catch(() => '');

check('Meta pixel base code present', html.includes("fbq('init', '1021155890693241')"));
check('ViewContent fires on product pages', html.includes("fbq('track', 'ViewContent'"));
check('AddToCart hook present', html.includes("fbq('track', 'AddToCart'"));
check('click ids captured for CAPI', html.includes('purogy:fbids'));

// The sandbox iframe is injected at runtime, so look at the config Shopify
// serializes into the page rather than the rendered DOM.
const customPixels = [...html.matchAll(/"type":"CUSTOM"[^}]*?"name":"([^"]+)"/g)].map((m) => m[1]);
check('Meta custom pixel connected', customPixels.includes('Meta Pixel'), customPixels.join(', ') || 'none');
check('GA4 custom pixel connected', customPixels.some((n) => /ga4|google/i.test(n)), customPixels.join(', ') || 'none');

console.log('\nCOPY CONSISTENCY');
const thirty = (html.match(/30[\s-]?Day Money[\s-]?Back|30[\s-]?day money[\s-]?back/gi) || []).length;
check('no stale 30-day guarantee claims', thirty === 0, thirty ? thirty + ' found' : '');

const failed = results.filter((r) => !r.ok);
console.log('\n' + (failed.length ? failed.length + ' CHECK(S) FAILED' : 'ALL ' + results.length + ' CHECKS PASSED'));
process.exit(failed.length ? 1 : 0);
