// Automatic discount that takes whatever free gifts are in the cart to $0.
//   node scripts/12-gift-discount.mjs
//
// Eligibility is decided in the theme (assets/purogy-gift-cart.js adds and
// removes the gift lines by pack count), so this discount only has to zero out
// whatever gift lines are present on a qualifying order.
//
// Deliberately NOT a Buy-X-Get-Y discount. BXGY only accepts a quantity-based
// effect ("Only discountOnQuantity permitted with bxgy discounts"), and a
// quantity of 2 silently did nothing on a Buy-2 order that earns one gift —
// the jar came through at full $20. Raising the cap by repeated application
// does not work either, because each application consumes another unit of the
// "buys" product and the tiers are single line items.
//
// So: a flat 100% off the two gift products, with no minimum requirement. A
// minimum subtotal looked like the obvious guard against someone helping
// themselves to a free jar, but Shopify measures a product discount's minimum
// against the discounted items only — never the $70 order — so it silently
// blocked every gift. The guard lives in the theme instead: purogy-gift-cart.js
// strips gift lines from any cart that is not carrying enough packs, so a jar
// added on its own is removed before checkout.
import { gql } from './lib/shopify.mjs';

const GIFT_VARIANTS = [
  'gid://shopify/ProductVariant/47001654984758', // Bamboo-Lid Storage Jar $20
  'gid://shopify/ProductVariant/47001655017526', // 14-Day Cleanse Guide $10
];
const TITLE = 'Free gifts with Purogy packs';

const EXISTING = `
  query { automaticDiscountNodes(first: 50) { nodes { id automaticDiscount {
    __typename
    ... on DiscountAutomaticBxgy { title }
    ... on DiscountAutomaticBasic { title }
  } } } }
`;

const DELETE = `
  mutation Del($id: ID!) {
    discountAutomaticDelete(id: $id) { deletedAutomaticDiscountId userErrors { message } }
  }
`;

const CREATE = `
  mutation Create($discount: DiscountAutomaticBasicInput!) {
    discountAutomaticBasicCreate(automaticBasicDiscount: $discount) {
      automaticDiscountNode { id }
      userErrors { field message }
    }
  }
`;

const existing = await gql(EXISTING);
for (const node of existing.automaticDiscountNodes.nodes) {
  if (node.automaticDiscount?.title === TITLE) {
    await gql(DELETE, { id: node.id });
    console.log('removed previous', node.id);
  }
}

const created = await gql(CREATE, {
  discount: {
    title: TITLE,
    startsAt: new Date().toISOString(),
    combinesWith: { orderDiscounts: true, shippingDiscounts: true, productDiscounts: true },
    customerGets: {
      value: { percentage: 1.0 },
      items: { products: { productVariantsToAdd: GIFT_VARIANTS } },
    },
  },
});

const errs = created.discountAutomaticBasicCreate.userErrors;
if (errs.length) {
  console.error('userErrors', errs);
  process.exit(1);
}
console.log('created', TITLE, created.discountAutomaticBasicCreate.automaticDiscountNode.id);
