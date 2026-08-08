// Make US standard shipping free, because the product page already promises it.
//
// The bundle module lists "Free Shipping" as a gift on every tier (min-rank 1)
// with a $8 value badge, but the US zone only zeroed shipping above $100, so a
// Buy One customer was quoted $7.90 at checkout. Cheaper to eat the rate than
// to break the offer at the last step.
//
// The old "Standard International" is a weight-tiered rate table rather than a
// single rate. It can't be toggled inactive through this API version, so it is
// deleted outright and replaced with a flat $0. Express stays as a paid upgrade.

import { gql } from './lib/shopify.mjs';

const PROFILE_ID = 'gid://shopify/DeliveryProfile/105642491958';
const LOCATION_GROUP_ID = 'gid://shopify/DeliveryLocationGroup/103324778550';
const US_ZONE_ID = 'gid://shopify/DeliveryZone/383538757686';
const PAID_STANDARD_ID = 'gid://shopify/DeliveryMethodDefinition/779438325814';

const MUTATION = `
  mutation FreeUS($id: ID!, $profile: DeliveryProfileInput!) {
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
            methodDefinitionsToCreate: [
              {
                name: 'Free Shipping',
                description: '3 to 5 business days',
                active: true,
                rateDefinition: { price: { amount: 0, currencyCode: 'CAD' } },
              },
            ],
          },
        ],
      },
    ],
    methodDefinitionsToDelete: [PAID_STANDARD_ID],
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
    for (const m of z.methodDefinitions.nodes)
      console.log('  ' + (m.active ? 'ACTIVE  ' : 'disabled') + ' ' + m.name + ' = ' + (m.rateProvider?.price?.amount ?? '?'));
  }
