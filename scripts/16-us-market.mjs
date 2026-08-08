// Open the store to the United States.
//
// The store had a single Canada-only market, so US shoppers got an empty
// shipping-rate response and a checkout country list with one entry. The
// "US Cross-border" delivery zone already existed with rates in it; nothing
// could reach it because no active market contained the US.
//
// Both countries live in one market on purpose: one market means one currency
// and no Markets price overrides to keep in sync.

import { gql } from './lib/shopify.mjs';

const MARKET_ID = 'gid://shopify/Market/38852132918';

const UPDATE = `
  mutation AddUS($id: ID!, $input: MarketUpdateInput!) {
    marketUpdate(id: $id, input: $input) {
      market {
        id name handle status
        regions(first: 20) { nodes { name ... on MarketRegionCountry { code } } }
      }
      userErrors { field message }
    }
  }
`;

const data = await gql(UPDATE, {
  id: MARKET_ID,
  input: {
    name: 'North America',
    conditions: {
      conditionsToAdd: {
        regionsCondition: { regions: [{ countryCode: 'US' }] },
      },
    },
  },
});

const { market, userErrors } = data.marketUpdate;
if (userErrors.length) {
  console.error('userErrors:', JSON.stringify(userErrors, null, 2));
  process.exit(1);
}
console.log('market:', market.name, '|', market.status);
console.log('regions:', market.regions.nodes.map((r) => r.code || r.name).join(', '));
