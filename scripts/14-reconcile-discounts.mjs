// Make the discount stack consistent with Holior-parity bundle pricing.
//   node scripts/14-reconcile-discounts.mjs
//
// The old "Buy 2 save $5" / "Buy 3 save $15" automatic discounts were the
// quantity-break mechanism before the tiers became real variants. Now that the
// saving is baked into the variant price (up to 66% off compare-at) they
// double-discount, and — worse — Shopify only applies one automatic product
// discount per order, so they were also blocking the free-gift discount.
// Deactivate them and let the gift discount own that slot.
//
// BUY2SAVE5 stays: it is a genuine extra $5 the shopper opts into from the
// cart drawer. Both it and the gift discount get combinesWith.productDiscounts
// so they can apply together instead of cancelling each other out.
import { gql } from './lib/shopify.mjs';

const LEGACY_AUTOMATIC = [
  'gid://shopify/DiscountAutomaticNode/1163011948598', // Buy 2 Purogy, save $5
  'gid://shopify/DiscountAutomaticNode/1163011981366', // Buy 3 Purogy, save $15
];
const GIFT_DISCOUNT = 'gid://shopify/DiscountAutomaticNode/1184550518838';
const CODE_DISCOUNT = 'gid://shopify/DiscountCodeNode/1182961041462'; // BUY2SAVE5

const COMBINES = { orderDiscounts: true, shippingDiscounts: true, productDiscounts: true };

const DEACTIVATE = `
  mutation Deactivate($id: ID!) {
    discountAutomaticDeactivate(id: $id) {
      automaticDiscountNode { id }
      userErrors { field message }
    }
  }
`;

const UPDATE_BXGY = `
  mutation UpdateBxgy($id: ID!, $discount: DiscountAutomaticBxgyInput!) {
    discountAutomaticBxgyUpdate(id: $id, automaticBxgyDiscount: $discount) {
      automaticDiscountNode { id }
      userErrors { field message }
    }
  }
`;

const UPDATE_CODE = `
  mutation UpdateCode($id: ID!, $discount: DiscountCodeBasicInput!) {
    discountCodeBasicUpdate(id: $id, basicCodeDiscount: $discount) {
      codeDiscountNode { id }
      userErrors { field message }
    }
  }
`;

for (const id of LEGACY_AUTOMATIC) {
  const res = await gql(DEACTIVATE, { id });
  const errs = res.discountAutomaticDeactivate.userErrors;
  console.log(errs.length ? `deactivate FAILED ${id}` : `deactivated ${id}`, errs.length ? errs : '');
}

const bxgy = await gql(UPDATE_BXGY, { id: GIFT_DISCOUNT, discount: { combinesWith: COMBINES } });
console.log('gift discount combinesWith ->', bxgy.discountAutomaticBxgyUpdate.userErrors.length
  ? bxgy.discountAutomaticBxgyUpdate.userErrors
  : 'product+order+shipping');

const code = await gql(UPDATE_CODE, { id: CODE_DISCOUNT, discount: { combinesWith: COMBINES } });
console.log('BUY2SAVE5 combinesWith ->', code.discountCodeBasicUpdate.userErrors.length
  ? code.discountCodeBasicUpdate.userErrors
  : 'product+order+shipping');

const audit = await gql(`{
  automaticDiscountNodes(first: 25) { nodes { id automaticDiscount {
    __typename
    ... on DiscountAutomaticBxgy { title status }
    ... on DiscountAutomaticBasic { title status }
  } } }
  codeDiscountNodes(first: 25) { nodes { codeDiscount {
    ... on DiscountCodeBasic { title status }
  } } }
}`);
console.log('\n--- final state ---');
for (const n of audit.automaticDiscountNodes.nodes) {
  const d = n.automaticDiscount;
  if (d?.title) console.log(`auto  ${d.status.padEnd(10)} ${d.title}`);
}
for (const n of audit.codeDiscountNodes.nodes) {
  const d = n.codeDiscount;
  if (d?.title) console.log(`code  ${d.status.padEnd(10)} ${d.title}`);
}
