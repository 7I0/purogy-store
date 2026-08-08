// Rework the oregano bundle ladder: tiers are named for the bottles that ship
// (1 / 3 / 5, matching the 30- / 90- / 150-day refill cadence) and the reward
// for stocking up is a free upsell product instead of "get N free" bottles.
// Renames the option values and resets compare-at to the new bundle contents.
//   node scripts/06-bundle-gifts.mjs
import { gql } from './lib/shopify.mjs';

const PRODUCT_ID = 'gid://shopify/Product/9036654477366';
const OPTION_ID = 'gid://shopify/ProductOption/11446405660726';

const BOTTLE_MSRP = 39.99;
const GIFT_D3K2 = 24.99;
const GIFT_TEA = 24.99;

const optionValues = [
  { id: 'gid://shopify/ProductOptionValue/6461941645366', name: '3 Bottles' },
  { id: 'gid://shopify/ProductOptionValue/6461941678134', name: '5 Bottles' },
];

const variants = [
  { id: 'gid://shopify/ProductVariant/46967883923510', compareAtPrice: BOTTLE_MSRP.toFixed(2) },
  {
    id: 'gid://shopify/ProductVariant/46967883956278',
    compareAtPrice: (BOTTLE_MSRP * 3 + GIFT_D3K2).toFixed(2),
  },
  {
    id: 'gid://shopify/ProductVariant/46967883989046',
    compareAtPrice: (BOTTLE_MSRP * 5 + GIFT_D3K2 + GIFT_TEA).toFixed(2),
  },
];

const OPTION_UPDATE = `
  mutation OptionUpdate($productId: ID!, $option: OptionUpdateInput!, $values: [OptionValueUpdateInput!]) {
    productOptionUpdate(productId: $productId, option: $option, optionValuesToUpdate: $values) {
      product { options { name optionValues { name } } }
      userErrors { field message }
    }
  }
`;

const VARIANTS_UPDATE = `
  mutation VariantsUpdate($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
    productVariantsBulkUpdate(productId: $productId, variants: $variants) {
      productVariants { title price compareAtPrice }
      userErrors { field message }
    }
  }
`;

function check(label, payload) {
  const errors = payload?.userErrors ?? [];
  if (errors.length) {
    console.error(label, 'failed:', JSON.stringify(errors, null, 1));
    process.exit(1);
  }
}

const opt = await gql(OPTION_UPDATE, {
  productId: PRODUCT_ID,
  option: { id: OPTION_ID },
  values: optionValues,
});
check('productOptionUpdate', opt.productOptionUpdate);
console.log('options ->', JSON.stringify(opt.productOptionUpdate.product.options[0].optionValues));

const vars = await gql(VARIANTS_UPDATE, { productId: PRODUCT_ID, variants });
check('productVariantsBulkUpdate', vars.productVariantsBulkUpdate);
for (const v of vars.productVariantsBulkUpdate.productVariants) {
  console.log(`variant ${v.title}: ${v.price} (compare ${v.compareAtPrice})`);
}
