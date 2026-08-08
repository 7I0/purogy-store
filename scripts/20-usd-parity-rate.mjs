// Make the USD market quote prices at face value instead of converting them.
//
// The store currency is still CAD, so Shopify was multiplying every price by
// the live FX rate: 39.99 became $29.00 and the whole catalogue sat ~27% under
// the Holior-parity pricing it was built from. A manual rate of 1 tells the
// market to present the stored number as-is, which is what "change the store
// currency" would have done.
//
// Rounding is switched off as well, or Shopify snaps the converted figure to a
// whole dollar and the .99 anchors disappear.
//
// This is a stopgap. The clean end state is changing the store currency itself
// to USD (Settings -> General, store owner only), after which the manual rate
// is a no-op and can stay.

import { gql } from './lib/shopify.mjs';

const MARKET_ID = 'gid://shopify/Market/38852132918';

const MUTATION = `
  mutation Parity($id: ID!, $input: MarketUpdateInput!) {
    marketUpdate(id: $id, input: $input) {
      market {
        name
        currencySettings {
          baseCurrency { currencyCode manualRate rateUpdatedAt }
          localCurrencies
          roundingEnabled
        }
      }
      userErrors { field message }
    }
  }
`;

const data = await gql(MUTATION, {
  id: MARKET_ID,
  input: {
    currencySettings: {
      baseCurrency: 'USD',
      baseCurrencyManualRate: 1.0,
      roundingEnabled: false,
    },
  },
});

const { market, userErrors } = data.marketUpdate;
if (userErrors.length) {
  console.error('userErrors:', JSON.stringify(userErrors, null, 2));
  process.exit(1);
}
console.log(market.name, JSON.stringify(market.currencySettings, null, 2));
