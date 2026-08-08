// Upload local images into Shopify Files (so image_picker settings can reference them).
// usage: node scripts/upload-files.mjs <file> [<file> ...]
import fs from 'node:fs';
import path from 'node:path';
import { gql } from './lib/shopify.mjs';

const files = process.argv.slice(2);
if (!files.length) {
  console.error('usage: node scripts/upload-files.mjs <file> [<file> ...]');
  process.exit(1);
}

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };

const STAGE = `
  mutation stage($input: [StagedUploadInput!]!) {
    stagedUploadsCreate(input: $input) {
      stagedTargets { url resourceUrl parameters { name value } }
      userErrors { field message }
    }
  }
`;

const CREATE = `
  mutation create($files: [FileCreateInput!]!) {
    fileCreate(files: $files) {
      files { id fileStatus alt ... on MediaImage { image { url width height } } }
      userErrors { field message }
    }
  }
`;

const input = files.map((f) => {
  const ext = path.extname(f).toLowerCase();
  return {
    filename: path.basename(f),
    mimeType: MIME[ext] || 'application/octet-stream',
    resource: 'FILE',
    httpMethod: 'POST',
    fileSize: String(fs.statSync(f).size),
  };
});

const staged = await gql(STAGE, { input });
const targets = staged.stagedUploadsCreate.stagedTargets;

for (const [i, target] of targets.entries()) {
  const form = new FormData();
  for (const p of target.parameters) form.append(p.name, p.value);
  form.append('file', new Blob([fs.readFileSync(files[i])]), path.basename(files[i]));
  const res = await fetch(target.url, { method: 'POST', body: form });
  if (!res.ok) throw new Error(`Upload failed for ${files[i]}: ${res.status} ${await res.text()}`);
  console.log('staged', path.basename(files[i]));
}

const created = await gql(CREATE, {
  files: targets.map((t, i) => ({
    originalSource: t.resourceUrl,
    contentType: 'IMAGE',
    alt: path.basename(files[i], path.extname(files[i])).replace(/-/g, ' '),
  })),
});
console.log(JSON.stringify(created.fileCreate.files, null, 2));
