/**
 * Points Shopify's ORDERS_PAID webhook at the Meta CAPI worker.
 *
 * ORDERS_PAID rather than ORDERS_CREATE: a created-but-unpaid order can still
 * fail payment, and Meta has no retraction for a Purchase already sent. Paid is
 * the first moment the sale is real.
 *
 * The worker verifies X-Shopify-Hmac-Sha256 against the app's client secret,
 * which is the key Shopify signs with for webhooks an app registers itself.
 */
import { gql } from './lib/shopify.mjs';

const ENDPOINT = 'https://purogy-meta-capi.purogy.workers.dev';
const TOPIC = 'ORDERS_PAID';

const EXISTING = `
  query {
    webhookSubscriptions(first: 50) {
      nodes {
        id
        topic
        endpoint { ... on WebhookHttpEndpoint { callbackUrl } }
      }
    }
  }`;

const CREATE = `
  mutation Create($topic: WebhookSubscriptionTopic!, $sub: WebhookSubscriptionInput!) {
    webhookSubscriptionCreate(topic: $topic, webhookSubscription: $sub) {
      webhookSubscription {
        id
        topic
        apiVersion { handle }
        endpoint { ... on WebhookHttpEndpoint { callbackUrl } }
      }
      userErrors { field message }
    }
  }`;

const current = (await gql(EXISTING)).webhookSubscriptions.nodes;
console.log('existing webhooks:');
for (const w of current) console.log(' ', w.topic, w.endpoint?.callbackUrl || '');

const already = current.find(
  (w) => w.topic === TOPIC && w.endpoint?.callbackUrl === ENDPOINT
);
if (already) {
  console.log('\nalready registered:', already.id);
  process.exit(0);
}

const res = await gql(CREATE, {
  topic: TOPIC,
  sub: { callbackUrl: ENDPOINT, format: 'JSON' },
});

const errors = res.webhookSubscriptionCreate.userErrors || [];
if (errors.length) {
  console.error(JSON.stringify(errors, null, 2));
  process.exit(1);
}

console.log('\ncreated:');
console.log(JSON.stringify(res.webhookSubscriptionCreate.webhookSubscription, null, 2));
