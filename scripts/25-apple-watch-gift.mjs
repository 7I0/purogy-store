// Create the Apple Watch giveaway entry as a real $0 product so it rides in
// the cart and checkout like the other gifts, with its own image and line.
//   node scripts/25-apple-watch-gift.mjs
//
// Unlike the jar and guide it carries no retail price — a sweepstakes entry
// with a dollar value invites legal trouble, so the line reads "Free" with no
// struck-out value and the gift discount never needs to touch it.
import fs from 'node:fs';
import path from 'node:path';
import { gql } from './lib/shopify.mjs';

const THEME_ASSETS = '/Users/eugene/Projects/purogy/shopify-theme/assets';
const HANDLE = 'purogy-apple-watch-entry';
const IMAGE = 'purogy-gift-apple-watch.png';

const FIND = `
  query Find($handle: String!) {
    productByHandle(handle: $handle) {
      id handle
      variants(first: 1) { nodes { id } }
      media(first: 1) { nodes { id } }
    }
  }
`;

const CREATE = `
  mutation Create($product: ProductCreateInput!) {
    productCreate(product: $product) {
      product { id handle variants(first: 1) { nodes { id } } }
      userErrors { field message }
    }
  }
`;

const VARIANT_UPDATE = `
  mutation Variant($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
    productVariantsBulkUpdate(productId: $productId, variants: $variants) {
      productVariants { id price }
      userErrors { field message }
    }
  }
`;

const PUBLICATIONS = `{ publications(first: 10) { nodes { id name } } }`;

const PUBLISH = `
  mutation Publish($id: ID!, $input: [PublicationInput!]!) {
    publishablePublish(id: $id, input: $input) { userErrors { field message } }
  }
`;

const STAGE = `
  mutation stage($input: [StagedUploadInput!]!) {
    stagedUploadsCreate(input: $input) {
      stagedTargets { url resourceUrl parameters { name value } }
      userErrors { field message }
    }
  }
`;

const ATTACH = `
  mutation attach($productId: ID!, $media: [CreateMediaInput!]!) {
    productCreateMedia(productId: $productId, media: $media) {
      media { ... on MediaImage { id } }
      mediaUserErrors { field message }
    }
  }
`;

const existing = await gql(FIND, { handle: HANDLE });
let productId = existing.productByHandle?.id;
let variantId = existing.productByHandle?.variants.nodes[0]?.id;
let hasMedia = (existing.productByHandle?.media.nodes.length ?? 0) > 0;

if (!productId) {
  const created = await gql(CREATE, {
    product: {
      handle: HANDLE,
      title: 'Apple Watch Giveaway Entry',
      descriptionHtml:
        '<p>One automatic entry into the Purogy Apple Watch giveaway, included free with every order. No purchase necessary to enter; see the giveaway terms for the free entry route, eligibility and draw dates.</p>',
      productType: 'Giveaway',
      vendor: 'Purogy',
      status: 'ACTIVE',
      tags: ['free-gift'],
    },
  });
  const errs = created.productCreate.userErrors;
  if (errs.length) {
    console.error(errs);
    process.exit(1);
  }
  productId = created.productCreate.product.id;
  variantId = created.productCreate.product.variants.nodes[0].id;
  console.log('created', HANDLE, productId);
} else {
  console.log('exists ', HANDLE, productId);
}

const upd = await gql(VARIANT_UPDATE, {
  productId,
  variants: [
    {
      id: variantId,
      price: '0.00',
      inventoryPolicy: 'CONTINUE',
      inventoryItem: { tracked: false, requiresShipping: false },
    },
  ],
});
if (upd.productVariantsBulkUpdate.userErrors.length) {
  console.error(upd.productVariantsBulkUpdate.userErrors);
  process.exit(1);
}

const pubs = await gql(PUBLICATIONS);
const onlineStore = pubs.publications.nodes.find((p) => /online store/i.test(p.name));
if (onlineStore) {
  await gql(PUBLISH, { id: productId, input: [{ publicationId: onlineStore.id }] });
}

if (!hasMedia) {
  const filePath = path.join(THEME_ASSETS, IMAGE);
  const staged = await gql(STAGE, {
    input: [
      {
        filename: IMAGE,
        mimeType: 'image/png',
        resource: 'IMAGE',
        httpMethod: 'POST',
        fileSize: String(fs.statSync(filePath).size),
      },
    ],
  });
  const target = staged.stagedUploadsCreate.stagedTargets[0];
  const form = new FormData();
  for (const p of target.parameters) form.append(p.name, p.value);
  form.append('file', new Blob([fs.readFileSync(filePath)]), IMAGE);
  const res = await fetch(target.url, { method: 'POST', body: form });
  if (!res.ok) throw new Error(`upload failed: ${res.status}`);

  const attached = await gql(ATTACH, {
    productId,
    media: [
      {
        originalSource: target.resourceUrl,
        alt: 'Apple Watch giveaway entry',
        mediaContentType: 'IMAGE',
      },
    ],
  });
  if (attached.productCreateMedia.mediaUserErrors.length) {
    console.error(attached.productCreateMedia.mediaUserErrors);
  } else {
    console.log('image attached');
  }
}

console.log('variant:', variantId.split('/').pop());
