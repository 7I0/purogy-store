// Create the two free-gift products so they exist as real line items at
// checkout, priced at their advertised value. An automatic Buy-X-Get-Y
// discount (scripts/12-gift-discount.mjs) takes them to $0, which is what
// makes the checkout read "$20.00" with a matching discount line rather than
// a bare "Free" — the value has to be on the product for the saving to show.
//
//   node scripts/11-gift-products.mjs
import { gql } from './lib/shopify.mjs';

const GIFTS = [
  {
    handle: 'purogy-bamboo-storage-jar',
    title: 'Bamboo-Lid Storage Jar',
    price: '20.00',
    image: 'purogy-gift-jar.png',
    type: 'Accessory',
    body: '<p>Airtight glass jar with a bamboo lid, sized for a full month of softgels. Included free with 2+ packs.</p>',
    requiresShipping: true,
  },
  {
    handle: 'purogy-14-day-cleanse-guide',
    title: '14-Day Parasite Cleanse Guide (E-Book)',
    price: '10.00',
    image: 'purogy-gift-ebook.png',
    type: 'Digital',
    body: '<p>Day-by-day digital guide covering what to expect through the cleanse, delivered by email. Included free with 3+ packs.</p>',
    requiresShipping: false,
  },
];

const FIND = `
  query Find($handle: String!) {
    productByHandle(handle: $handle) { id handle variants(first: 1) { nodes { id } } }
  }
`;

const CREATE = `
  mutation Create($product: ProductCreateInput!) {
    productCreate(product: $product) {
      product { id handle title variants(first: 1) { nodes { id } } }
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
    publishablePublish(id: $id, input: $input) {
      userErrors { field message }
    }
  }
`;

const pubs = await gql(PUBLICATIONS);
const onlineStore = pubs.publications.nodes.find((p) => /online store/i.test(p.name));

const results = [];

for (const gift of GIFTS) {
  const existing = await gql(FIND, { handle: gift.handle });
  let productId = existing.productByHandle?.id;
  let variantId = existing.productByHandle?.variants.nodes[0]?.id;

  if (!productId) {
    const created = await gql(CREATE, {
      product: {
        handle: gift.handle,
        title: gift.title,
        descriptionHtml: gift.body,
        productType: gift.type,
        vendor: 'Purogy',
        status: 'ACTIVE',
        tags: ['free-gift'],
      },
    });
    const errs = created.productCreate.userErrors;
    if (errs.length) {
      console.error(gift.handle, errs);
      continue;
    }
    productId = created.productCreate.product.id;
    variantId = created.productCreate.product.variants.nodes[0].id;
    console.log('created', gift.handle, productId);
  } else {
    console.log('exists ', gift.handle, productId);
  }

  const upd = await gql(VARIANT_UPDATE, {
    productId,
    variants: [
      {
        id: variantId,
        price: gift.price,
        inventoryPolicy: 'CONTINUE',
        inventoryItem: { tracked: false, requiresShipping: gift.requiresShipping },
      },
    ],
  });
  if (upd.productVariantsBulkUpdate.userErrors.length) {
    console.error(gift.handle, upd.productVariantsBulkUpdate.userErrors);
  }

  if (onlineStore) {
    await gql(PUBLISH, { id: productId, input: [{ publicationId: onlineStore.id }] });
  }

  results.push({ handle: gift.handle, productId, variantId, price: gift.price });
}

console.log('\n--- wire these into the theme ---');
for (const r of results) {
  console.log(`${r.handle.padEnd(32)} variant=${r.variantId.split('/').pop()}  $${r.price}`);
}
