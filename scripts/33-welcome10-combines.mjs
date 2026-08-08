/**
 * Lets WELCOME10 sit alongside the cart's BUY2SAVE5 chip.
 *
 * `combinesWith.orderDiscounts: false` was the Shopify default rather than a
 * decision, and it had a real consequence: BUY2SAVE5 is an order-level code, so
 * a shopper who tapped the cart chip and then entered their welcome code was
 * told "WELCOME10 couldn't be used with your existing discounts." The chip is
 * offered before checkout and the code is entered at checkout, so there is no
 * ordering of those two steps that avoids the collision — hiding the chip only
 * fixes half the flows.
 *
 * The exposure is bounded and known: BUY2SAVE5 ($5, min qty 2) is the only
 * order-level discount on the store. Everything else is product-level (the
 * free-gift automatic discount, ADDON30) and already combined. So the worst
 * case is $5 more off a first order that then refills at full price.
 *
 * Product and shipping combination were already on and stay on.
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
    combinesWith: { orderDiscounts: true, productDiscounts: true, shippingDiscounts: true },
  },
});

const errors = res.discountCodeBasicUpdate.userErrors || [];
if (errors.length) {
  console.error(JSON.stringify(errors, null, 2));
  process.exit(1);
}

console.log(JSON.stringify(res.discountCodeBasicUpdate.codeDiscountNode.codeDiscount, null, 2));
