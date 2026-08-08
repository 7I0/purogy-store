// Attach the gift tile artwork to the gift products so the cart drawer and
// checkout show a picture instead of a placeholder.
//   node scripts/13-gift-product-images.mjs
import fs from 'node:fs';
import path from 'node:path';
import { gql } from './lib/shopify.mjs';

const THEME_ASSETS = '/Users/eugene/Projects/purogy/shopify-theme/assets';

const GIFTS = [
  {
    productId: 'gid://shopify/Product/9061292736566',
    file: 'purogy-gift-jar.png',
    alt: 'Bamboo-lid storage jar',
  },
  {
    productId: 'gid://shopify/Product/9061292769334',
    file: 'purogy-gift-ebook.png',
    alt: '14-Day Parasite Cleanse Guide e-book',
  },
];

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
      media { ... on MediaImage { id image { url } } }
      mediaUserErrors { field message }
    }
  }
`;

const staged = await gql(STAGE, {
  input: GIFTS.map((g) => ({
    filename: g.file,
    mimeType: 'image/png',
    resource: 'IMAGE',
    httpMethod: 'POST',
    fileSize: String(fs.statSync(path.join(THEME_ASSETS, g.file)).size),
  })),
});

const targets = staged.stagedUploadsCreate.stagedTargets;

for (const [i, target] of targets.entries()) {
  const gift = GIFTS[i];
  const form = new FormData();
  for (const p of target.parameters) form.append(p.name, p.value);
  form.append('file', new Blob([fs.readFileSync(path.join(THEME_ASSETS, gift.file))]), gift.file);
  const res = await fetch(target.url, { method: 'POST', body: form });
  if (!res.ok) throw new Error(`upload failed ${gift.file}: ${res.status}`);

  const attached = await gql(ATTACH, {
    productId: gift.productId,
    media: [{ originalSource: target.resourceUrl, alt: gift.alt, mediaContentType: 'IMAGE' }],
  });
  const errs = attached.productCreateMedia.mediaUserErrors;
  if (errs.length) console.error(gift.file, errs);
  else console.log('attached', gift.file, '->', gift.productId);
}
