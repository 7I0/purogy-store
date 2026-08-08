// Creates the Vitamin D3 + K2 Softgels companion product (upsell partner to the
// Oil of Oregano Soft Gels) and publishes it to the Online Store.
import { gql } from './lib/shopify.mjs';

const IMAGE_URL =
  'https://cdn.shopify.com/s/files/1/0753/6816/9526/files/purogy-d3k2-bottle.png?v=1784949276';

const descriptionHtml = `
<p><strong>Vitamin D3 + K2 Softgels</strong> are the daily pair most people are missing. D3 is the vitamin your immune system runs on, and K2 (as MK-7) is what tells the calcium D3 absorbs where to go — into your bones, not your arteries. Taken together, they do what neither does alone.</p>
<ul>
  <li><strong>5,000 IU vitamin D3</strong> (as cholecalciferol) for immune and bone support</li>
  <li><strong>100mcg vitamin K2</strong> as MK-7, the long-lasting form</li>
  <li><strong>Extra-virgin olive oil base</strong> — both vitamins are fat-soluble, so they need fat to absorb</li>
  <li><strong>One small softgel a day</strong>, tasteless, 60 per bottle</li>
  <li>Third-party tested, non-GMO, made in a U.S. GMP-certified facility</li>
</ul>
<p>Pairs naturally with Purogy&trade; Oil of Oregano Soft Gels: the oregano and black seed work on your gut and everyday defenses, while D3 + K2 covers the baseline most people are short on — especially through winter.</p>
<p>Two softgels of oregano and one of D3 + K2 with the same glass of water, once a day. That's the routine.</p>
`.trim();

const SET = `
  mutation set($input: ProductSetInput!) {
    productSet(synchronous: true, input: $input) {
      product {
        id
        handle
        title
        status
        variants(first: 3) { nodes { id title price compareAtPrice } }
        media(first: 3) { nodes { ... on MediaImage { id } } }
      }
      userErrors { field message }
    }
  }
`;

const input = {
  title: 'Vitamin D3 + K2 Softgels',
  handle: 'vitamin-d3-k2-softgels',
  descriptionHtml,
  productType: 'Vitamin Supplement',
  vendor: 'Purogy',
  tags: ['purogy', 'softgels', 'vitamin-d3', 'vitamin-k2', 'immune-support', 'bone-health'],
  status: 'ACTIVE',
  seo: {
    title: 'Vitamin D3 + K2 Softgels — 5,000 IU D3 with MK-7 | Purogy',
    description:
      'Purogy Vitamin D3 + K2 softgels: 5,000 IU D3 with 100mcg MK-7 in an olive oil base for real absorption. One tasteless softgel a day. Third-party tested. 30-day guarantee.',
  },
  files: [{ originalSource: IMAGE_URL, contentType: 'IMAGE', alt: 'Purogy Vitamin D3 + K2 Softgels bottle' }],
  productOptions: [{ name: 'Title', values: [{ name: 'Default Title' }] }],
  variants: [
    {
      optionValues: [{ optionName: 'Title', name: 'Default Title' }],
      price: '24.99',
      compareAtPrice: '34.99',
      inventoryItem: { tracked: false, sku: 'PUROGY-D3K2-60' },
    },
  ],
};

const res = await gql(SET, { input });
const product = res.productSet.product;
console.log(JSON.stringify(product, null, 2));

// publish to every channel the store sells on (Online Store included)
const pubs = await gql(`{ publications(first: 20) { nodes { id name } } }`);
const publish = await gql(
  `mutation pub($id: ID!, $input: [PublicationInput!]!) {
     publishablePublish(id: $id, input: $input) {
       publishable { availablePublicationsCount { count } }
       userErrors { field message }
     }
   }`,
  { id: product.id, input: pubs.publications.nodes.map((p) => ({ publicationId: p.id })) }
);
console.log('published to', pubs.publications.nodes.map((p) => p.name).join(', '));
console.log(JSON.stringify(publish.publishablePublish.publishable, null, 2));
