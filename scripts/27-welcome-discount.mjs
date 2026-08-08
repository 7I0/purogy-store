// Welcome code revealed by the email-signup popup.
//   node scripts/27-welcome-discount.mjs
//
// Order-level 10% off, revealed instantly in the popup rather than emailed, so
// the visitor can use it in the session that earned it.
//
// combinesWith.orderDiscounts is false on purpose: BUY2SAVE5 is the other
// order-level code, and letting the two stack would hand out 10% + $5 on a
// catalogue that is already down to Holior parity. Product discounts stay
// combinable because the free-gift discount (scripts/12) is a product discount
// and must keep zeroing the gift lines.
import { gql } from './lib/shopify.mjs';

const CODE = 'WELCOME10';
const TITLE = CODE;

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

const DELETE = `
  mutation Del($id: ID!) {
    discountCodeDelete(id: $id) { deletedCodeDiscountId userErrors { message } }
  }
`;

const CREATE = `
  mutation Create($discount: DiscountCodeBasicInput!) {
    discountCodeBasicCreate(basicCodeDiscount: $discount) {
      codeDiscountNode { id }
      userErrors { field message }
    }
  }
`;

const existing = await gql(EXISTING);
for (const node of existing.codeDiscountNodes.nodes) {
  if (node.codeDiscount?.title === TITLE) {
    await gql(DELETE, { id: node.id });
    console.log('removed previous', node.id);
  }
}

const created = await gql(CREATE, {
  discount: {
    title: TITLE,
    code: CODE,
    startsAt: new Date().toISOString(),
    appliesOncePerCustomer: true,
    customerSelection: { all: true },
    combinesWith: { orderDiscounts: false, productDiscounts: true, shippingDiscounts: true },
    customerGets: {
      value: { percentage: 0.1 },
      items: { all: true },
    },
  },
});

const errs = created.discountCodeBasicCreate.userErrors;
if (errs.length) {
  console.error('userErrors', errs);
  process.exit(1);
}
console.log('created', CODE, created.discountCodeBasicCreate.codeDiscountNode.id);
