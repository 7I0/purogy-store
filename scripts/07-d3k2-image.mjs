// Replace the D3 + K2 product shot with a version whose backdrop is pure white.
// The bundle tiles blend product images with mix-blend-mode: multiply, and the
// old cream backdrop showed up as a pale rectangle on the tinted cards.
//   node scripts/07-d3k2-image.mjs <local-png>
import fs from 'node:fs';
import path from 'node:path';
import { gql } from './lib/shopify.mjs';

const file = process.argv[2];
if (!file) {
  console.error('usage: node scripts/07-d3k2-image.mjs <local-png>');
  process.exit(1);
}

const PRODUCT_QUERY = `
  query Product($handle: String!) {
    productByHandle(handle: $handle) {
      id
      media(first: 10) { nodes { id ... on MediaImage { image { url } } } }
    }
  }
`;

const STAGE = `
  mutation Stage($input: [StagedUploadInput!]!) {
    stagedUploadsCreate(input: $input) {
      stagedTargets { url resourceUrl parameters { name value } }
      userErrors { field message }
    }
  }
`;

const CREATE_MEDIA = `
  mutation CreateMedia($productId: ID!, $media: [CreateMediaInput!]!) {
    productCreateMedia(productId: $productId, media: $media) {
      media { id status ... on MediaImage { image { url } } }
      mediaUserErrors { field message }
    }
  }
`;

const DELETE_MEDIA = `
  mutation DeleteMedia($productId: ID!, $mediaIds: [ID!]!) {
    productDeleteMedia(productId: $productId, mediaIds: $mediaIds) {
      deletedMediaIds
      mediaUserErrors { field message }
    }
  }
`;

const { productByHandle: product } = await gql(PRODUCT_QUERY, { handle: 'vitamin-d3-k2-softgels' });
const oldMediaIds = product.media.nodes.map((n) => n.id);

const staged = await gql(STAGE, {
  input: [
    {
      filename: path.basename(file),
      mimeType: 'image/png',
      resource: 'IMAGE',
      httpMethod: 'POST',
      fileSize: String(fs.statSync(file).size),
    },
  ],
});
const target = staged.stagedUploadsCreate.stagedTargets[0];
const form = new FormData();
for (const p of target.parameters) form.append(p.name, p.value);
form.append('file', new Blob([fs.readFileSync(file)]), path.basename(file));
const res = await fetch(target.url, { method: 'POST', body: form });
if (!res.ok) throw new Error(`upload failed: ${res.status} ${await res.text()}`);

const created = await gql(CREATE_MEDIA, {
  productId: product.id,
  media: [
    {
      originalSource: target.resourceUrl,
      mediaContentType: 'IMAGE',
      alt: 'Purogy Vitamin D3 + K2 Softgels bottle',
    },
  ],
});
if (created.productCreateMedia.mediaUserErrors.length) {
  console.error(JSON.stringify(created.productCreateMedia.mediaUserErrors, null, 1));
  process.exit(1);
}
console.log('uploaded', JSON.stringify(created.productCreateMedia.media));

// the new media has to finish processing before the old one can go, otherwise
// the product is briefly imageless everywhere it is merchandised
const newId = created.productCreateMedia.media[0].id;
const STATUS = `query M($id: ID!) { node(id: $id) { ... on MediaImage { status image { url } } } }`;
for (let i = 0; i < 20; i += 1) {
  const { node } = await gql(STATUS, { id: newId });
  if (node.status === 'READY') {
    console.log('ready', node.image.url);
    break;
  }
  await new Promise((r) => setTimeout(r, 1500));
}

const removed = await gql(DELETE_MEDIA, { productId: product.id, mediaIds: oldMediaIds });
console.log('removed', JSON.stringify(removed.productDeleteMedia.deletedMediaIds));
