// Phase 1a — creates the Cleaners collection and 2 launch SKUs.
// Re-running this script is safe: it checks for existing handles first.
//
// Usage: node scripts/01-products.mjs

import { gql } from './lib/shopify.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const SHARED_COPY = {
  vendor: 'Purogy',
  tags: ['cleaner', 'eco', 'septic-safe', 'tabs', 'made-in-canada'],
  body_intro: `<p><strong>One tablet. One cycle. Five years of grime gone.</strong></p>
<p>Purogy tabs use active oxygen + biodegradable cleansers to dissolve the gunk, mildew, and detergent crust trapped behind your drum — without the harsh chlorine that wrecks rubber seals.</p>
<ul>
  <li>Works in HE front-load &amp; top-load machines</li>
  <li>Septic-safe, greywater-safe, fragrance-free</li>
  <li>Pre-measured tablets — no spills, no mess</li>
  <li>Ships from Canada</li>
</ul>`,
};

const PRODUCTS = [
  {
    handle: 'purogy-washer-tabs',
    title: 'Purogy Washing Machine Cleaning Tabs',
    productType: 'Washing Machine Cleaner',
    descriptionHtml:
      SHARED_COPY.body_intro +
      '<h3>Why your washer needs this</h3>' +
      '<p>Every cycle leaves a film of detergent, fabric softener, body oils, and minerals on the inside of your drum. After a year you can smell it. After two, it transfers to your clothes. Bleach kills mold but never touches the buildup. Purogy does both, in one cycle.</p>',
    seoTitle: 'Purogy Washing Machine Cleaning Tabs (24 pack) | Canada',
    seoDescription:
      'Eco-friendly washing machine cleaning tablets. Active oxygen formula dissolves grime, mildew, detergent buildup. Septic-safe. Ships from Canada. 90-day guarantee.',
    price: '29.99',
    sku: 'PUROGY-WASH-24',
    image: 'theme/assets/purogy-washer-tabs.png',
  },
  {
    handle: 'purogy-dishwasher-tabs',
    title: 'Purogy Dishwasher Cleaning Tabs',
    productType: 'Dishwasher Cleaner',
    descriptionHtml:
      SHARED_COPY.body_intro.replace('your drum', 'your dishwasher') +
      '<h3>Why your dishwasher needs this</h3>' +
      '<p>Hard water + leftover food + low-temp eco-cycles = invisible buildup in your spray arms and filter. Glasses come out cloudy. Plastics smell off. One Purogy cycle clears it.</p>',
    seoTitle: 'Purogy Dishwasher Cleaning Tabs (24 pack) | Canada',
    seoDescription:
      'Dishwasher cleaning tablets that clear grease, limescale, and odor. Septic-safe, fragrance-free. Ships from Canada. 90-day money-back guarantee.',
    price: '29.99',
    sku: 'PUROGY-DISH-24',
    image: 'theme/assets/purogy-dishwasher-tabs.png',
  },
];

async function findProductByHandle(handle) {
  const data = await gql(
    `query ($handle: String!) {
      productByHandle(handle: $handle) { id title handle }
    }`,
    { handle }
  );
  return data.productByHandle;
}

async function findCollectionByHandle(handle) {
  const data = await gql(
    `query ($handle: String!) {
      collectionByHandle(handle: $handle) { id title handle }
    }`,
    { handle }
  );
  return data.collectionByHandle;
}

async function createCollection() {
  const existing = await findCollectionByHandle('cleaners');
  if (existing) {
    console.log(`✓ Collection 'cleaners' already exists (${existing.id})`);
    return existing;
  }
  const data = await gql(
    `mutation ($input: CollectionInput!) {
      collectionCreate(input: $input) {
        collection { id title handle }
        userErrors { field message }
      }
    }`,
    {
      input: {
        title: 'Cleaners',
        handle: 'cleaners',
        descriptionHtml: '<p>Purogy cleaning tabs for the appliances that work hardest in your home.</p>',
      },
    }
  );
  const col = data.collectionCreate.collection;
  console.log(`+ Created collection 'cleaners' (${col.id})`);
  return col;
}

async function createProduct(p) {
  const existing = await findProductByHandle(p.handle);
  if (existing) {
    console.log(`✓ Product '${p.handle}' already exists (${existing.id})`);
    return existing;
  }

  const data = await gql(
    `mutation ($product: ProductCreateInput!) {
      productCreate(product: $product) {
        product { id title handle variants(first:1) { nodes { id sku } } }
        userErrors { field message }
      }
    }`,
    {
      product: {
        title: p.title,
        handle: p.handle,
        descriptionHtml: p.descriptionHtml,
        productType: p.productType,
        vendor: SHARED_COPY.vendor,
        tags: SHARED_COPY.tags,
        status: 'ACTIVE',
        seo: { title: p.seoTitle, description: p.seoDescription },
      },
    }
  );
  const product = data.productCreate.product;
  console.log(`+ Created product '${p.handle}' (${product.id})`);

  // Set variant price + SKU
  const variantId = product.variants.nodes[0]?.id;
  if (variantId) {
    await gql(
      `mutation ($variants: [ProductVariantsBulkInput!]!, $productId: ID!) {
        productVariantsBulkUpdate(variants: $variants, productId: $productId) {
          productVariants { id sku price }
          userErrors { field message }
        }
      }`,
      {
        productId: product.id,
        variants: [{ id: variantId, price: p.price, inventoryItem: { sku: p.sku, tracked: true } }],
      }
    );
    console.log(`  · Set price $${p.price} + SKU ${p.sku}`);
  }

  // Upload product image
  const imgPath = path.join(ROOT, p.image);
  if (fs.existsSync(imgPath)) {
    await uploadImage(product.id, imgPath, p.title);
    console.log(`  · Uploaded image ${path.basename(imgPath)}`);
  }

  return product;
}

async function uploadImage(productId, filePath, altText) {
  // Step 1: stage upload
  const filename = path.basename(filePath);
  const stat = fs.statSync(filePath);
  const buffer = fs.readFileSync(filePath);

  const staged = await gql(
    `mutation ($input: [StagedUploadInput!]!) {
      stagedUploadsCreate(input: $input) {
        stagedTargets { url resourceUrl parameters { name value } }
        userErrors { field message }
      }
    }`,
    {
      input: [
        {
          filename,
          mimeType: 'image/png',
          resource: 'IMAGE',
          httpMethod: 'POST',
          fileSize: String(stat.size),
        },
      ],
    }
  );
  const target = staged.stagedUploadsCreate.stagedTargets[0];

  // Step 2: upload to GCS
  const fd = new FormData();
  for (const p of target.parameters) fd.append(p.name, p.value);
  fd.append('file', new Blob([buffer], { type: 'image/png' }), filename);
  const up = await fetch(target.url, { method: 'POST', body: fd });
  if (!up.ok && up.status !== 201 && up.status !== 204) {
    throw new Error(`Image upload failed: ${up.status} ${await up.text()}`);
  }

  // Step 3: attach to product
  await gql(
    `mutation ($productId: ID!, $media: [CreateMediaInput!]!) {
      productCreateMedia(productId: $productId, media: $media) {
        media { ... on MediaImage { id } }
        mediaUserErrors { field message }
      }
    }`,
    {
      productId,
      media: [{ originalSource: target.resourceUrl, mediaContentType: 'IMAGE', alt: altText }],
    }
  );
}

async function addToCollection(productIds, collectionId) {
  // Get current members and only add missing ones (collectionAddProducts errors on duplicates)
  const cur = await gql(
    `query ($id: ID!) {
      collection(id: $id) { products(first: 250) { nodes { id } } }
    }`,
    { id: collectionId }
  );
  const present = new Set((cur.collection?.products?.nodes || []).map((n) => n.id));
  const missing = productIds.filter((id) => !present.has(id));
  if (missing.length === 0) {
    console.log(`✓ All ${productIds.length} products already in collection`);
    return;
  }
  await gql(
    `mutation ($id: ID!, $productIds: [ID!]!) {
      collectionAddProducts(id: $id, productIds: $productIds) {
        collection { id }
        userErrors { field message }
      }
    }`,
    { id: collectionId, productIds: missing }
  );
  console.log(`+ Added ${missing.length} product(s) to collection`);
}

async function main() {
  console.log('Phase 1a — catalog setup\n');
  const collection = await createCollection();
  const productIds = [];
  for (const p of PRODUCTS) {
    const prod = await createProduct(p);
    productIds.push(prod.id);
  }
  await addToCollection(productIds, collection.id);
  console.log('\nDone. Verify in admin: Products → All products.');
}

main().catch((err) => {
  console.error('\nFailed:', err.message);
  process.exit(1);
});
