// BUY2SAVE5: one $5 off the order  ->  $5 per pair of cleanse packs.
//
// The obvious shape for "per pair" is Buy-X-Get-Y — buy 1, get 1 at $5 off,
// repeated. It is not available here. Shopify rejects the subscription flags on
// a Bxgy outright:
//
//   customerGets.appliesOnSubscription
//   "This field is not supported by bxgy discounts." (INVALID)
//
// Every cleanse tier sells on a selling plan, so a Bxgy would attach to nothing
// in a real Purogy cart. The remaining subscription-capable shape is the basic
// amount discount it already is, moved from a flat total to a per-unit amount:
//
//   appliesOnEachItem: false, $5.00  ->  appliesOnEachItem: true, $2.50
//   minimumRequirement: quantity >= 2 (kept)
//
// What that pays out, per unit of parasite-cleanse-complex in the cart:
//
//   1 unit   nothing        (the minimum still blocks it)
//   2 units  $5.00          one pair, exactly as the code's name promises
//   3 units  $7.50          a pair plus a half-pair
//   4 units  $10.00         two pairs
//
// Even quantities are exactly per-pair. Odd quantities pay $2.50 more than a
// strict per-pair reading would. Only a discount Function can express "per
// completed pair" precisely while still applying to subscriptions, and that is
// an app extension rather than a script.
//
// combinesWith is left alone. WELCOME10 is 10% off AllDiscountItems, which makes
// it a product discount, and it allows productDiscounts; combination needs both
// sides to agree, so this code keeping productDiscounts false is what holds the
// pair apart. Flipping it re-opens 2 x Buy One landing at 49.48.
//
// Usage:
//   node scripts/38-buy2save5-per-pair.mjs           # report current state only
//   node scripts/38-buy2save5-per-pair.mjs --apply   # switch to per-unit $2.50
import { gql } from './lib/shopify.mjs';

const CODE = 'BUY2SAVE5';
const PER_UNIT = '2.50';

const apply = process.argv.includes('--apply');

const READ = `
  query ($code: String!) {
    codeDiscountNodeByCode(code: $code) {
      id
      codeDiscount {
        __typename
        ... on DiscountCodeBasic {
          title status
          combinesWith { orderDiscounts productDiscounts shippingDiscounts }
          customerGets {
            appliesOnOneTimePurchase appliesOnSubscription
            value { ... on DiscountAmount { amount { amount currencyCode } appliesOnEachItem } }
            items { ... on DiscountProducts { products(first: 5) { nodes { handle } } } }
          }
          minimumRequirement { ... on DiscountMinimumQuantity { greaterThanOrEqualToQuantity } }
        }
      }
    }
  }`;

const UPDATE = `
  mutation ($id: ID!, $input: DiscountCodeBasicInput!) {
    discountCodeBasicUpdate(id: $id, basicCodeDiscount: $input) {
      codeDiscountNode { id }
      userErrors { field message code }
    }
  }`;

const before = await gql(READ, { code: CODE });
if (!before.codeDiscountNodeByCode) {
  console.error(`${CODE} not found.`);
  process.exit(1);
}

console.log(`current ${CODE}:`);
console.log(JSON.stringify(before.codeDiscountNodeByCode.codeDiscount, null, 2));

if (!apply) {
  console.log(`\nreport only. --apply to switch to $${PER_UNIT} per unit (minimum 2 kept).`);
  process.exit(0);
}

// Only the value is sent. Everything else — the product scope, the quantity
// minimum, the combines flags, the subscription flags — is deliberately omitted
// so the update cannot clobber settings this change has no opinion about.
const res = await gql(UPDATE, {
  id: before.codeDiscountNodeByCode.id,
  input: {
    customerGets: {
      value: {
        discountAmount: {
          amount: PER_UNIT,
          appliesOnEachItem: true,
        },
      },
    },
  },
});

if (res.discountCodeBasicUpdate.userErrors.length) {
  console.error('\nupdate failed:');
  console.error(JSON.stringify(res.discountCodeBasicUpdate.userErrors, null, 2));
  process.exit(1);
}

const after = await gql(READ, { code: CODE });
console.log(`\nnew ${CODE}:`);
console.log(JSON.stringify(after.codeDiscountNodeByCode.codeDiscount, null, 2));

const gets = after.codeDiscountNodeByCode.codeDiscount.customerGets;
if (!gets.appliesOnSubscription) {
  console.error(
    '\nWARNING: appliesOnSubscription is now false. Every cleanse tier sells on a\n' +
      'selling plan, so the code will attach to nothing. Re-run scripts/32-fix-welcome10-subscription.mjs\n' +
      'pattern against this code before relying on it.'
  );
  process.exit(1);
}
console.log('\nsubscription flag intact.');
