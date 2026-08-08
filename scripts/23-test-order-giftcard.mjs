// Mint a gift card so the funnel can be tested with a real, non-zero order.
//
// Why a gift card and not Bogus Gateway or Shopify Payments test mode: both of
// those live in the admin settings pane, which renders in an out-of-process
// frame that browser automation here cannot reach. A gift card is API-creatable
// and settles the whole order balance, so checkout never asks for a card. The
// order total stays at its real amount, which is the point — a 100%-off code
// would complete too, but would send Purchase with value 0 and prove nothing
// about value mapping.
//
// Usage: node scripts/23-test-order-giftcard.mjs [amount]
// The printed code is single-use in practice; disable it after the test with
// scripts/24-test-order-cleanup.mjs.

import { gql } from './lib/shopify.mjs';

const amount = process.argv[2] || '200.00';

const MUTATION = `
  mutation MintTestCard($input: GiftCardCreateInput!) {
    giftCardCreate(input: $input) {
      giftCard { id maskedCode balance { amount currencyCode } note }
      giftCardCode
      userErrors { field message }
    }
  }
`;

const data = await gql(MUTATION, {
  input: {
    initialValue: amount,
    note: 'Meta pixel funnel test — disable after use',
  },
});

const { giftCard, giftCardCode } = data.giftCardCreate;

console.log('gift card id:', giftCard.id);
console.log('balance:', giftCard.balance.amount, giftCard.balance.currencyCode);
console.log('code:', giftCardCode);
