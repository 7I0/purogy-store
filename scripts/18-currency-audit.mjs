// Everything on the store whose meaning changes when the store currency does.
//
// Shopify relabels amounts instead of converting them, so 39.99 CAD becomes
// 39.99 USD. That is the intent for product prices (they were copied from a
// USD competitor) but it silently repriced shipping, gift values and every
// fixed-amount discount too. Run before and after the switch.

import { gql } from './lib/shopify.mjs';

const shop = await gql(`{ shop { currencyCode currencyFormats { moneyFormat moneyWithCurrencyFormat } } }`);
console.log('STORE CURRENCY: ' + shop.shop.currencyCode);
console.log('  display format: ' + shop.shop.currencyFormats.moneyFormat);
console.log('  with-currency:  ' + shop.shop.currencyFormats.moneyWithCurrencyFormat);
console.log();

const prods = await gql(`{
  products(first: 30) { nodes { title handle status
    variants(first: 20) { nodes { title price compareAtPrice } } } }
}`);
console.log('PRODUCT PRICES');
for (const p of prods.products.nodes) {
  console.log('  ' + p.title + ' [' + p.status + ']');
  for (const v of p.variants.nodes)
    console.log('    - ' + v.title + ': ' + v.price + (v.compareAtPrice ? ' (was ' + v.compareAtPrice + ')' : ''));
}
console.log();

const disc = await gql(`{
  discountNodes(first: 50) { nodes { id
    discount {
      __typename
      ... on DiscountCodeBasic { title status codes(first:3){nodes{code}} customerGets { value { __typename
        ... on DiscountAmount { amount { amount currencyCode } } ... on DiscountPercentage { percentage } } } }
      ... on DiscountAutomaticBasic { title status customerGets { value { __typename
        ... on DiscountAmount { amount { amount currencyCode } } ... on DiscountPercentage { percentage } } } }
      ... on DiscountCodeFreeShipping { title status codes(first:3){nodes{code}} }
      ... on DiscountAutomaticFreeShipping { title status }
    } } }
}`);
console.log('DISCOUNTS  (fixed-amount ones get repriced by the switch)');
for (const n of disc.discountNodes.nodes) {
  const d = n.discount;
  if (!d || !d.title) continue;
  const v = d.customerGets?.value;
  let val = '';
  if (v?.__typename === 'DiscountAmount') val = ' -> FIXED ' + v.amount.amount + ' ' + v.amount.currencyCode + '  <-- REVIEW';
  else if (v?.__typename === 'DiscountPercentage') val = ' -> ' + v.percentage * 100 + '% (safe)';
  const codes = d.codes?.nodes?.map((c) => c.code).join(',');
  console.log('  [' + d.status + '] ' + d.title + (codes ? ' (' + codes + ')' : '') + val);
}
console.log();

const ship = await gql(`{
  deliveryProfiles(first: 5) { nodes { profileLocationGroups { locationGroupZones(first: 20) { nodes {
    zone { name }
    methodDefinitions(first: 10) { nodes { name active
      rateProvider { ... on DeliveryRateDefinition { price { amount currencyCode } } }
      methodConditions { field operator conditionCriteria { __typename ... on MoneyV2 { amount } } } } } } } } } }
}`);
console.log('SHIPPING RATES + FREE-SHIPPING THRESHOLDS');
for (const p of ship.deliveryProfiles.nodes)
  for (const g of p.profileLocationGroups)
    for (const z of g.locationGroupZones.nodes) {
      console.log('  ZONE ' + z.zone.name);
      for (const m of z.methodDefinitions.nodes) {
        const price = m.rateProvider?.price;
        const thresholds = m.methodConditions
          .filter((c) => c.conditionCriteria?.__typename === 'MoneyV2')
          .map((c) => c.field + ' ' + c.operator + ' ' + c.conditionCriteria.amount);
        console.log('    ' + (m.active ? 'ACTIVE  ' : 'disabled') + ' ' + m.name +
          ' = ' + (price ? price.amount + ' ' + price.currencyCode : 'carrier-calculated') +
          (thresholds.length ? '  [' + thresholds.join('; ') + ']' : ''));
      }
    }
