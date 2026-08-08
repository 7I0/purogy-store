// Push theme files to a live theme through the Admin API.
//   node scripts/deploy-theme.mjs assets/purogy-landing.css snippets/purogy-benefits.liquid
// Paths are relative to the local theme folder (THEME_DIR below).
import fs from 'node:fs';
import path from 'node:path';
import { gql } from './lib/shopify.mjs';

const THEME_DIR = '/Users/eugene/Projects/purogy/shopify-theme';
const THEME_ID = process.env.PUROGY_THEME_ID || 'gid://shopify/OnlineStoreTheme/154781646902';

const files = process.argv.slice(2);
if (!files.length) {
  console.error('usage: node scripts/deploy-theme.mjs <theme-relative-path> [...]');
  process.exit(1);
}

const MUTATION = `
  mutation Upsert($themeId: ID!, $files: [OnlineStoreThemeFilesUpsertFileInput!]!) {
    themeFilesUpsert(themeId: $themeId, files: $files) {
      upsertedThemeFiles { filename }
      userErrors { filename code message }
    }
  }
`;

// images and fonts have to go up base64-encoded; reading them as utf8 replaces
// every byte that isn't valid UTF-8 and the asset lands corrupt
const BINARY = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.woff', '.woff2', '.ttf', '.otf', '.eot', '.mp4', '.pdf']);

const payload = files.map((rel) => {
  const abs = path.join(THEME_DIR, rel);
  const binary = BINARY.has(path.extname(rel).toLowerCase());
  return {
    filename: rel,
    body: binary
      ? { type: 'BASE64', value: fs.readFileSync(abs).toString('base64') }
      : { type: 'TEXT', value: fs.readFileSync(abs, 'utf8') },
  };
});

// batch so a big push doesn't hit the mutation's file limit
for (let i = 0; i < payload.length; i += 10) {
  const batch = payload.slice(i, i + 10);
  const data = await gql(MUTATION, { themeId: THEME_ID, files: batch });
  for (const f of data.themeFilesUpsert.upsertedThemeFiles) console.log('pushed', f.filename);
}
