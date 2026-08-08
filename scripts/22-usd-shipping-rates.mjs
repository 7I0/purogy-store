// Re-denominate the US shipping rates in USD.
//
// Changing the store currency relabels product prices but NOT delivery rate
// definitions — those keep an explicit currency of their own. So after the
// switch the US zone still held "34.90 CAD" and Shopify quoted it to shoppers
// at the live FX rate: $24.77. Express was silently discounted ~29% and would
// move again every time the rate moved.
//
// The price is set to 24.90 rather than 34.90 on purpose. 24.90 is what
// shoppers are being quoted today, so this removes the FX exposure without
// quietly raising a price mid-launch. Raise it deliberately if you want to.
//
// Only the US zone is touched. The Domestic (CA) and International zones are
// unreachable right now because the sole market region is US, so rewriting them
// would be churn — but they are still CAD and will need this same treatment if
// Canada is ever sold to again.

import { gql } from './lib/shopify.mjs';

const PROFILE_ID = 'gid://shopify/DeliveryProfile/105642491958';
const LOCATION_GROUP_ID = 'gid://shopify/DeliveryLocationGroup/103324778550';
const US_ZONE_ID = 'gid://shopify/DeliveryZone/383538757686';

const EXPRESS_ID = 'gid://shopify/DeliveryMethodDefinition/779438358582';
const FREE_ID = 'gid://shopify/DeliveryMethodDefinition/820328529974';

const MUTATION = `
  mutation UsdRates($id: ID!, $profile: DeliveryProfileInput!) {
    deliveryProfileUpdate(id: $id, profile: $profile) {
      profile {
        profileLocationGroups {
          locationGroupZones(first: 20) {
            nodes {
              zone { name }
              methodDefinitions(first: 10) {
                nodes {
                  name active
                  rateProvider { ... on DeliveryRateDefinition { price { amount currencyCode } } }
                }
              }
            }
          }
        }
      }
      userErrors { field message }
    }
  }
`;

const data = await gql(MUTATION, {
  id: PROFILE_ID,
  profile: {
    locationGroupsToUpdate: [
      {
        id: LOCATION_GROUP_ID,
        zonesToUpdate: [
          {
            id: US_ZONE_ID,
            methodDefinitionsToUpdate: [
              {
                id: EXPRESS_ID,
                name: 'Express International',
                active: true,
                rateDefinition: { price: { amount: 24.9, currencyCode: 'USD' } },
              },
              {
                // Zero converts to zero, so this one was never mispriced. It is
                // rewritten anyway so the zone isn't left holding two currencies.
                id: FREE_ID,
                name: 'Free Shipping',
                active: true,
                rateDefinition: { price: { amount: 0, currencyCode: 'USD' } },
              },
            ],
          },
        ],
      },
    ],
  },
});

const { profile, userErrors } = data.deliveryProfileUpdate;
if (userErrors.length) {
  console.error('userErrors:', JSON.stringify(userErrors, null, 2));
  process.exit(1);
}

for (const g of profile.profileLocationGroups)
  for (const z of g.locationGroupZones.nodes) {
    if (z.zone.name !== 'US Cross-border') continue;
    console.log('ZONE ' + z.zone.name);
    for (const m of z.methodDefinitions.nodes) {
      const p = m.rateProvider?.price;
      console.log('  ' + (m.active ? 'ACTIVE  ' : 'disabled') + ' ' + m.name + ' = ' + (p ? p.amount + ' ' + p.currencyCode : '?'));
    }
  }
