// Point Shopify's orders/create webhook at the Meta CAPI worker.
//
//   node scripts/19-capi-webhook.mjs https://purogy-meta-capi.<subdomain>.workers.dev
//
// Re-running with a new URL replaces the existing subscription rather than
// stacking a second one, so every deploy doesn't double-fire Purchase.

import { gql } from './lib/shopify.mjs';

const endpoint = process.argv[2];
if (!endpoint || !/^https:\/\//.test(endpoint)) {
  console.error('usage: node scripts/19-capi-webhook.mjs <https worker url>');
  process.exit(1);
}

const EXISTING = `
  query {
    webhookSubscriptions(first: 50) {
      nodes {
        id
        topic
        endpoint { ... on WebhookHttpEndpoint { callbackUrl } }
      }
    }
  }
`;

const CREATE = `
  mutation Create($topic: WebhookSubscriptionTopic!, $sub: WebhookSubscriptionInput!) {
    webhookSubscriptionCreate(topic: $topic, webhookSubscription: $sub) {
      webhookSubscription { id topic endpoint { ... on WebhookHttpEndpoint { callbackUrl } } }
      userErrors { field message }
    }
  }
`;

const DELETE = `
  mutation Delete($id: ID!) {
    webhookSubscriptionDelete(id: $id) {
      deletedWebhookSubscriptionId
      userErrors { field message }
    }
  }
`;

const current = await gql(EXISTING);
for (const w of current.webhookSubscriptions.nodes) {
  if (w.topic !== 'ORDERS_CREATE') continue;
  console.log('removing existing ORDERS_CREATE ->', w.endpoint.callbackUrl);
  const del = await gql(DELETE, { id: w.id });
  if (del.webhookSubscriptionDelete.userErrors.length)
    console.error(JSON.stringify(del.webhookSubscriptionDelete.userErrors));
}

const created = await gql(CREATE, {
  topic: 'ORDERS_CREATE',
  sub: {
    callbackUrl: endpoint,
    format: 'JSON',
    // Everything the worker reads. Trimming the payload keeps the shopper's
    // data out of a request that doesn't need it.
    includeFields: [
      'id',
      'created_at',
      'currency',
      'total_price',
      'email',
      'contact_email',
      'phone',
      'line_items',
      'customer',
      'shipping_address',
      'billing_address',
      'note_attributes',
      'client_details',
      'order_status_url',
      'landing_site_ref',
    ],
  },
});

const { webhookSubscription, userErrors } = created.webhookSubscriptionCreate;
if (userErrors.length) {
  console.error('userErrors:', JSON.stringify(userErrors, null, 2));
  process.exit(1);
}
console.log('registered', webhookSubscription.topic, '->', webhookSubscription.endpoint.callbackUrl);
