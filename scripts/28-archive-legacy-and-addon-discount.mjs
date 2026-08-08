// Two jobs, both about what the store looks like after the pivot to supplements.
//   node scripts/28-archive-legacy-and-addon-discount.mjs
//
// 1. Archive the cleaning-tab products left over from the previous store. They
//    are still ACTIVE, and purogy-dishwasher-tabs is priced at $0.00 — an order
//    for it costs us fulfilment and gets us nothing.
//
// 2. Create ADDON30, the code the thank-you page reconvert links to. Scoped to
//    D3 + K2 and the detox tea only: the code will end up on coupon sites
//    eventually, and it must never be usable against the cleanse itself.
import { gql } from './lib/shopify.mjs';

const LEGACY = ['purogy-washer-tabs', 'purogy-dishwasher-tabs'];

const ADDON_VARIANTS = [
  'gid://shopify/ProductVariant/46982397624374', // Vitamin D3 + K2
  'gid://shopify/ProductVariant/46979025207350', // Bloat-Relief Detox Tea
];
const CODE = 'ADDON30';

const BY_HANDLE = `query ($handle: String!) { productByHandle(handle: $handle) { id status } }`;
const ARCHIVE = `
  mutation ($input: ProductInput!) {
    productUpdate(input: $input) { product { handle status } userErrors { field message } }
  }
`;

for (const handle of LEGACY) {
  const found = await gql(BY_HANDLE, { handle });
  const product = found.productByHandle;
  if (!product) {
    console.log('missing', handle);
    continue;
  }
  if (product.status === 'ARCHIVED') {
    console.log('already archived', handle);
    continue;
  }
  const result = await gql(ARCHIVE, { input: { id: product.id, status: 'ARCHIVED' } });
  const errs = result.productUpdate.userErrors;
  if (errs.length) console.error(handle, errs);
  else console.log('archived', handle);
}

const EXISTING = `
  query {
    codeDiscountNodes(first: 100) {
      nodes {
        id
        codeDiscount {
          __typename
          ... on DiscountCodeBasic { title }
          ... on DiscountCodeFreeShipping { title }
          ... on DiscountCodeBxgy { title }
        }
      }
    }
  }
`;
const DELETE = `mutation ($id: ID!) { discountCodeDelete(id: $id) { userErrors { message } } }`;
const CREATE = `
  mutation ($discount: DiscountCodeBasicInput!) {
    discountCodeBasicCreate(basicCodeDiscount: $discount) {
      codeDiscountNode { id }
      userErrors { field message }
    }
  }
`;

const existing = await gql(EXISTING);
for (const node of existing.codeDiscountNodes.nodes) {
  if (node.codeDiscount?.title === CODE) {
    await gql(DELETE, { id: node.id });
    console.log('removed previous', CODE);
  }
}

const created = await gql(CREATE, {
  discount: {
    title: CODE,
    code: CODE,
    startsAt: new Date().toISOString(),
    appliesOncePerCustomer: true,
    customerSelection: { all: true },
    combinesWith: { orderDiscounts: true, productDiscounts: true, shippingDiscounts: true },
    customerGets: {
      value: { percentage: 0.3 },
      items: { products: { productVariantsToAdd: ADDON_VARIANTS } },
    },
  },
});

const discountErrs = created.discountCodeBasicCreate.userErrors;
if (discountErrs.length) {
  console.error('userErrors', discountErrs);
  process.exit(1);
}
console.log('created', CODE, created.discountCodeBasicCreate.codeDiscountNode.id);
