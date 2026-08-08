/**
 * Makes WELCOME10 actually redeemable.
 *
 * The code was created with `appliesOnSubscription: false`, which is the
 * Shopify default and is wrong for this store: the bundle picker attaches the
 * 30-day selling plan to every add-to-cart, so every line a customer can buy is
 * a subscription line. That left the code with nothing it was allowed to touch
 * except the two $0 gift lines, and checkout rejected it outright with
 * "WELCOME10 couldn't be used with your existing discounts." The popup was
 * promising a discount that could never be redeemed.
 *
 * `recurringCycleLimit: 1` keeps it a welcome offer rather than a permanent
 * price cut — without it the 10% would come off every recurring shipment for
 * the life of the subscription.
 */
import { gql } from './lib/shopify.mjs';

const ID = 'gid://shopify/DiscountCodeNode/1184633323574';

const UPDATE = `
  mutation Update($id: ID!, $discount: DiscountCodeBasicInput!) {
    discountCodeBasicUpdate(id: $id, basicCodeDiscount: $discount) {
      codeDiscountNode {
        codeDiscount {
          ... on DiscountCodeBasic {
            title
            status
            recurringCycleLimit
            customerGets { appliesOnOneTimePurchase appliesOnSubscription }
            combinesWith { orderDiscounts productDiscounts shippingDiscounts }
          }
        }
      }
      userErrors { field message }
    }
  }`;

const res = await gql(UPDATE, {
  id: ID,
  discount: {
    customerGets: {
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: true,
    },
    recurringCycleLimit: 1,
  },
});

const errors = res.discountCodeBasicUpdate.userErrors || [];
if (errors.length) {
  console.error(JSON.stringify(errors, null, 2));
  process.exit(1);
}

console.log(JSON.stringify(res.discountCodeBasicUpdate.codeDiscountNode.codeDiscount, null, 2));
