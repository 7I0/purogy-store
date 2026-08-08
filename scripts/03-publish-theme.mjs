// Phase 6 prerequisite — pushes ./theme/ to the store as an unpublished
// (draft) theme named "Purogy 1.0". You preview it in admin and click
// "Publish" when ready.
//
// Requires `shopify theme push` which uses browser OAuth (separate from
// Admin API client credentials). First run will open a browser tab.
//
// Usage: node scripts/03-publish-theme.mjs

import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const STORE = process.env.SHOPIFY_MYSHOPIFY_DOMAIN || '1xf71m-6q.myshopify.com';

const args = [
  'shopify', 'theme', 'push',
  '--store', STORE,
  '--path', path.join(ROOT, 'theme'),
  '--unpublished',
  '--theme', 'Purogy 1.0',
  '--allow-live',
];

console.log(`Running: npx ${args.join(' ')}\n`);
const child = spawn('npx', ['--no', ...args], { stdio: 'inherit', cwd: ROOT });
child.on('exit', (code) => process.exit(code || 0));
