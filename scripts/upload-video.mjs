// Upload an mp4 into Shopify Files and poll until it finishes transcoding.
// usage: node scripts/upload-video.mjs <file.mp4>
import fs from 'node:fs';
import path from 'node:path';
import { gql } from './lib/shopify.mjs';

const file = process.argv[2];
if (!file) {
  console.error('usage: node scripts/upload-video.mjs <file.mp4>');
  process.exit(1);
}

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
      files { id fileStatus alt }
      userErrors { field message }
    }
  }
`;

const POLL = `
  query poll($id: ID!) {
    node(id: $id) {
      ... on Video {
        id
        fileStatus
        fileErrors { code details }
        sources { url format mimeType width height }
        preview { image { url } }
      }
    }
  }
`;

const staged = await gql(STAGE, {
  input: [{
    filename: path.basename(file),
    mimeType: 'video/mp4',
    resource: 'VIDEO',
    httpMethod: 'POST',
    fileSize: String(fs.statSync(file).size),
  }],
});
if (staged.stagedUploadsCreate.userErrors.length) {
  throw new Error(JSON.stringify(staged.stagedUploadsCreate.userErrors));
}

const target = staged.stagedUploadsCreate.stagedTargets[0];
const form = new FormData();
for (const p of target.parameters) form.append(p.name, p.value);
form.append('file', new Blob([fs.readFileSync(file)]), path.basename(file));
const res = await fetch(target.url, { method: 'POST', body: form });
if (!res.ok) throw new Error(`upload failed: ${res.status} ${await res.text()}`);
console.log('staged', path.basename(file));

const created = await gql(CREATE, {
  files: [{
    originalSource: target.resourceUrl,
    contentType: 'VIDEO',
    alt: path.basename(file, path.extname(file)).replace(/-/g, ' '),
  }],
});
if (created.fileCreate.userErrors.length) {
  throw new Error(JSON.stringify(created.fileCreate.userErrors));
}
const id = created.fileCreate.files[0].id;
console.log('created', id, created.fileCreate.files[0].fileStatus);

// transcoding is async, so wait for a playable source before reporting back
for (let i = 0; i < 60; i += 1) {
  await new Promise((r) => setTimeout(r, 5000));
  const { node } = await gql(POLL, { id });
  process.stdout.write(`  ${node.fileStatus}\n`);
  if (node.fileStatus === 'READY') {
    console.log(JSON.stringify({ id: node.id, sources: node.sources, poster: node.preview?.image?.url }, null, 2));
    process.exit(0);
  }
  if (node.fileStatus === 'FAILED') {
    throw new Error(JSON.stringify(node.fileErrors));
  }
}
throw new Error('timed out waiting for transcode');
