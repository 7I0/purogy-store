// Manage the Parasite Cleanse Complex PDP gallery.
//
//   node scripts/09-gallery.mjs backup                 -> snapshot live media to tmp/gallery-backup
//   node scripts/09-gallery.mjs push <dir>             -> upload dir/NN-*.png, order them, drop the old set
//   node scripts/09-gallery.mjs restore                -> re-upload the snapshot and drop whatever is live
//
// Old media is only deleted once the replacements report READY, otherwise the
// product goes imageless everywhere it is merchandised for a few seconds.
import fs from 'node:fs';
import path from 'node:path';
import { gql } from './lib/shopify.mjs';

const HANDLE = 'parasite-cleanse-complex';
const BACKUP_DIR = '/Users/eugene/Projects/purogy/tmp/gallery-backup';

const PRODUCT = `
  query Product($handle: String!) {
    productByHandle(handle: $handle) {
      id
      title
      media(first: 50) {
        nodes {
          id
          mediaContentType
          ... on MediaImage { alt image { url width height } }
        }
      }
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

const REORDER = `
  mutation Reorder($id: ID!, $moves: [MoveInput!]!) {
    productReorderMedia(id: $id, moves: $moves) {
      job { id done }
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

const STATUS = `query M($id: ID!) { node(id: $id) { ... on MediaImage { status image { url } } } }`;

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };

async function product() {
  const { productByHandle } = await gql(PRODUCT, { handle: HANDLE });
  if (!productByHandle) throw new Error(`no product for handle ${HANDLE}`);
  return productByHandle;
}

async function upload(file) {
  const name = path.basename(file);
  const staged = await gql(STAGE, {
    input: [{
      filename: name,
      mimeType: MIME[path.extname(name).toLowerCase()] || 'image/png',
      resource: 'IMAGE',
      httpMethod: 'POST',
      fileSize: String(fs.statSync(file).size),
    }],
  });
  const target = staged.stagedUploadsCreate.stagedTargets[0];
  const form = new FormData();
  for (const p of target.parameters) form.append(p.name, p.value);
  form.append('file', new Blob([fs.readFileSync(file)]), name);
  const res = await fetch(target.url, { method: 'POST', body: form });
  if (!res.ok) throw new Error(`upload failed for ${name}: ${res.status} ${await res.text()}`);
  return target.resourceUrl;
}

async function waitReady(ids) {
  for (const id of ids) {
    for (let i = 0; i < 40; i += 1) {
      const { node } = await gql(STATUS, { id });
      if (node?.status === 'READY') break;
      if (node?.status === 'FAILED') throw new Error(`media ${id} failed to process`);
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
}

// alt text keyed off the NN- prefix of each build artefact
const ALT = {
  '01': 'Purogy Parasite Cleanse Complex pouch, 18-in-1 herbal blend, 6,600mg per serving',
  '02': 'Signs your body is asking for a parasite cleanse - bloating, fatigue, brain fog',
  '03': 'Customer holding the Purogy Parasite Cleanse Complex pouch, rated 4.7 stars',
  '04': 'Three small Purogy softgels a day with breakfast, no bitter taste or dropper',
  '05': 'The 30 day parasite cleanse cycle, week by week: target, release, eggs, gut repair',
  '06': 'Customer holding the pouch - 92% said bloating and stomach discomfort improved',
  '07': 'Inside every softgel: wormwood, black walnut hull, clove, pumpkin seed, garlic, oregano',
  '08': 'What comes in your order - three 30 day pouches plus a free bamboo storage jar and travel pill case',
  '09': 'Purogy Parasite Cleanse Complex supplement facts and directions',
  '10': '90 day money back guarantee - order, try the full cycle, one email for a full refund',
};

async function push(dir) {
  const files = fs.readdirSync(dir).filter((f) => /^\d\d-.*\.(png|jpe?g|webp)$/i.test(f)).sort();
  if (!files.length) throw new Error(`no NN-*.png files in ${dir}`);
  const p = await product();
  const oldIds = p.media.nodes.map((n) => n.id);
  console.log(`${p.title}: ${oldIds.length} live, uploading ${files.length}`);

  const sources = [];
  for (const f of files) {
    sources.push({ file: f, url: await upload(path.join(dir, f)) });
    console.log(`  staged ${f}`);
  }

  const created = await gql(CREATE_MEDIA, {
    productId: p.id,
    media: sources.map((s) => ({
      originalSource: s.url,
      mediaContentType: 'IMAGE',
      alt: ALT[s.file.slice(0, 2)] || 'Purogy Parasite Cleanse Complex',
    })),
  });
  const newIds = created.productCreateMedia.media.map((m) => m.id);
  console.log(`  created ${newIds.length} media`);

  await waitReady(newIds);
  console.log('  all ready');

  await gql(DELETE_MEDIA, { productId: p.id, mediaIds: oldIds });
  console.log(`  removed ${oldIds.length} old media`);

  await gql(REORDER, {
    id: p.id,
    moves: newIds.map((id, i) => ({ id, newPosition: String(i) })),
  });
  console.log('  reordered');
}

const [mode, arg] = process.argv.slice(2);

if (mode === 'backup') {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const p = await product();
  fs.writeFileSync(path.join(BACKUP_DIR, 'media.json'), JSON.stringify(p, null, 2));
  for (const [i, m] of p.media.nodes.entries()) {
    if (!m.image) continue;
    const name = m.image.url.split('/').pop().split('?')[0];
    const buf = Buffer.from(await (await fetch(m.image.url)).arrayBuffer());
    fs.writeFileSync(path.join(BACKUP_DIR, `${String(i + 1).padStart(2, '0')}-${name}`), buf);
    console.log(`saved ${name} (${m.image.width}x${m.image.height})`);
  }
  console.log(`\n${p.id} ${p.title} -> ${BACKUP_DIR}`);
} else if (mode === 'push') {
  await push(arg);
} else if (mode === 'restore') {
  await push(BACKUP_DIR);
} else {
  console.error('usage: node scripts/09-gallery.mjs backup | push <dir> | restore');
  process.exit(1);
}
