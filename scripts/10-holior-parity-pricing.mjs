// Re-price the parasite cleanse tiers to Holior parity.
//   node scripts/10-holior-parity-pricing.mjs
//
// Holior sells 1 / 3 / 5 bags with a flat $59.99 per-bag compare-at, so the
// compare column is just bags x 59.99. Our store keeps the always-on 30-day
// Subscribe & Save (15%), which is what the bundle cards actually display, so
// the advertised percentages come off the subscription price, not list.
import { gql } from './lib/shopify.mjs';

const PRODUCT_ID = 'gid://shopify/Product/9036654477366';

const TIERS = [
  { id: 'gid://shopify/ProductVariant/46967883923510', title: 'Buy One', bags: 1, price: '39.99' },
  { id: 'gid://shopify/ProductVariant/46967883956278', title: 'Buy 2 Get 1 Free Gift', bags: 3, price: '79.98' },
  { id: 'gid://shopify/ProductVariant/46967883989046', title: 'Buy 3 Get 2 Free Gifts', bags: 5, price: '119.97' },
];

const PER_BAG_COMPARE = 59.99;
const SUB_RATE = 0.15;

const MUTATION = `
  mutation Reprice($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
    productVariantsBulkUpdate(productId: $productId, variants: $variants) {
      productVariants { id title price compareAtPrice }
      userErrors { field message }
    }
  }
`;

const variants = TIERS.map((t) => ({
  id: t.id,
  price: t.price,
  compareAtPrice: (t.bags * PER_BAG_COMPARE).toFixed(2),
}));

const data = await gql(MUTATION, { productId: PRODUCT_ID, variants });
const errors = data.productVariantsBulkUpdate.userErrors;
if (errors.length) {
  console.error('userErrors', errors);
  process.exit(1);
}

console.log('tier                              list     compare   sub(-15%)  off');
for (const v of data.productVariantsBulkUpdate.productVariants) {
  const price = Number(v.price);
  const compare = Number(v.compareAtPrice);
  const sub = price * (1 - SUB_RATE);
  const off = Math.round(((compare - sub) / compare) * 100);
  console.log(
    `${v.title.padEnd(32)} $${price.toFixed(2).padEnd(8)} $${compare.toFixed(2).padEnd(9)} $${sub
      .toFixed(2)
      .padEnd(9)} ${off}%`
  );
}
